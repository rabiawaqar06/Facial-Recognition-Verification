import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { detectFace, verifyFace } from "../api/client";
import {
  CAPTURE_MAX_DIM,
  DETECTION_ALERT_DEBOUNCE_TICKS,
  DETECTION_INTERVAL_MS,
  RECOGNITION_INTERVAL_S,
} from "../config";

/**
 * CameraFeed - webcam preview + live bounding box overlay, and the home of
 * the two-speed loop described in backend/app/config.py:
 *
 *   FAST loop  (every DETECTION_INTERVAL_MS, ~250ms): POST /detect only.
 *              Cheap - just SCRFD/HOG detection. Drives the bounding box
 *              you see tracking the face every frame, and reports
 *              none/multiple/ok face-count state up to the parent screen.
 *
 *   SLOW loop  (every RECOGNITION_INTERVAL_S, ~2.5s): POST /verify.
 *              Expensive - runs the embedding model + cosine similarity.
 *              Only active in "monitor" mode, once a name is registered.
 *              This is the actual identity re-check; it intentionally does
 *              NOT run on every frame.
 *
 * Registration mode only runs the fast loop (to gate the Capture button on
 * "exactly one face"). Monitoring mode runs both loops concurrently.
 */
const CameraFeed = forwardRef(function CameraFeed(
  { mode, registeredName, onFaceState, onVerifyResult },
  ref
) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraError, setCameraError] = useState(null);
  const [ready, setReady] = useState(false);

  // Tracks the debounce counters and latest boxes without forcing re-renders
  // on every single fast-loop tick (state churn every 250ms would be wasteful).
  const noneStreakRef = useRef(0);
  const multipleStreakRef = useRef(0);

  useImperativeHandle(ref, () => ({
    /** Grab the current video frame as a downscaled base64 JPEG (no data URL prefix stripped - caller decides). */
    captureFrameBase64: () => grabFrame(),
  }));

  function computeScaledDims(w, h, maxDim) {
    const longest = Math.max(w, h);
    if (longest <= maxDim) return { w, h, scale: 1 };
    const scale = maxDim / longest;
    return { w: Math.round(w * scale), h: Math.round(h * scale), scale };
  }

  function grabFrame() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return null;
    const { w, h } = computeScaledDims(video.videoWidth, video.videoHeight, CAPTURE_MAX_DIM);
    const canvas = captureCanvasRef.current;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.8);
  }

  // --- Camera setup ---
  useEffect(() => {
    let cancelled = false;
    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setReady(true);
      } catch (err) {
        setCameraError(err.message || "Could not access camera");
      }
    }
    start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // --- Draw helper: rounded-rect box + nameplate pill ---
  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function renderOverlay(boxes, boxColor, label) {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || video.videoWidth === 0) return;
    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    boxes.forEach(({ box }) => {
      const [x1, y1, x2, y2] = box;
      const w = x2 - x1;
      const h = y2 - y1;

      ctx.lineWidth = 3;
      ctx.strokeStyle = boxColor;
      ctx.shadowColor = boxColor;
      ctx.shadowBlur = 8;
      drawRoundedRect(ctx, x1, y1, w, h, 16);
      ctx.stroke();
      ctx.shadowBlur = 0;

      if (label) {
        ctx.font = "600 15px Inter, ui-sans-serif, sans-serif";
        const textWidth = ctx.measureText(label).width;
        const pillW = textWidth + 24;
        const pillH = 26;
        const pillX = x1 + w / 2 - pillW / 2;
        const pillY = y2 + 8;

        ctx.fillStyle = boxColor;
        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 13);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 1);
      }
    });
  }

  // --- FAST loop: detection every DETECTION_INTERVAL_MS ---
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let timer = null;

    async function tick() {
      const frame = grabFrame();
      if (!frame) {
        timer = setTimeout(tick, DETECTION_INTERVAL_MS);
        return;
      }
      try {
        const result = await detectFace(frame);
        if (cancelled) return;

        // Debounce none/multiple so a single dropped frame doesn't flash an alert.
        if (result.state === "none") {
          noneStreakRef.current += 1;
          multipleStreakRef.current = 0;
        } else if (result.state === "multiple") {
          multipleStreakRef.current += 1;
          noneStreakRef.current = 0;
        } else {
          noneStreakRef.current = 0;
          multipleStreakRef.current = 0;
        }

        // Below the debounce threshold, a transient none/multiple blip is
        // still reported as "ok" so a single dropped frame doesn't flash an
        // alert toast. The box itself (drawn from the raw result below)
        // isn't debounced - it should always reflect what's on screen now.
        const stableState =
          noneStreakRef.current >= DETECTION_ALERT_DEBOUNCE_TICKS
            ? "none"
            : multipleStreakRef.current >= DETECTION_ALERT_DEBOUNCE_TICKS
            ? "multiple"
            : "ok";

        // Apple system blue for a normal tracked face, system green while
        // registration is ready to capture, amber when there's more than one.
        const boxColor = result.state === "multiple" ? "#fbbf24" : mode === "monitor" ? "#0a84ff" : "#30d158";
        const label = mode === "monitor" && result.state === "ok" ? registeredName : null;
        renderOverlay(result.state === "ok" || result.state === "multiple" ? result.faces : [], boxColor, label);

        onFaceState?.({ state: stableState, rawState: result.state, count: result.faces.length });
      } catch {
        // Backend hiccup on a single tick - not fatal, just try again next tick.
      } finally {
        if (!cancelled) timer = setTimeout(tick, DETECTION_INTERVAL_MS);
      }
    }

    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, mode, registeredName]);

  // --- SLOW loop: identity re-verification every RECOGNITION_INTERVAL_S ---
  useEffect(() => {
    if (!ready || mode !== "monitor" || !registeredName) return;
    let cancelled = false;
    let timer = null;

    async function tick() {
      const frame = grabFrame();
      if (frame) {
        try {
          const result = await verifyFace(registeredName, frame);
          if (!cancelled) onVerifyResult?.(result);
        } catch {
          // Transient network/backend error - the next tick will retry.
        }
      }
      if (!cancelled) timer = setTimeout(tick, RECOGNITION_INTERVAL_S * 1000);
    }

    timer = setTimeout(tick, RECOGNITION_INTERVAL_S * 1000); // first check waits one full interval
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, mode, registeredName]);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-black/20">
      {cameraError ? (
        <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-white/90 text-sm">
          Camera unavailable: {cameraError}
        </div>
      ) : (
        <div className="absolute inset-0" style={{ transform: "scaleX(-1)" }}>
          <video ref={videoRef} muted playsInline className="absolute inset-0 w-full h-full object-cover" />
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
        </div>
      )}
      <canvas ref={captureCanvasRef} className="hidden" />
    </div>
  );
});

export default CameraFeed;
