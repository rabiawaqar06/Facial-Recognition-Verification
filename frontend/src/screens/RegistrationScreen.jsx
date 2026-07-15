import { useRef, useState } from "react";
import CameraFeed from "../components/CameraFeed";
import AlertToast from "../components/AlertToast";
import { registerFace } from "../api/client";

/**
 * Step 1 of the flow: name + live preview. The Capture button is only
 * enabled once the fast detection loop (inside CameraFeed) reports exactly
 * one face. On success, App.jsx swaps this screen out for MonitoringScreen
 * automatically - no separate "start monitoring" step.
 */
export default function RegistrationScreen({ onRegistered }) {
  const cameraRef = useRef(null);
  const [name, setName] = useState("");
  const [faceState, setFaceState] = useState("none"); // "none" | "multiple" | "ok"
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const canCapture = name.trim().length > 0 && faceState === "ok" && !submitting;

  const alert =
    faceState === "none"
      ? { type: "no_face", message: "No face detected" }
      : faceState === "multiple"
      ? { type: "multiple_faces", message: "Multiple faces detected" }
      : null;

  async function handleCapture() {
    if (!canCapture) return;
    setSubmitting(true);
    setError(null);
    try {
      const frame = cameraRef.current?.captureFrameBase64();
      if (!frame) throw new Error("Could not capture frame");
      const result = await registerFace(name.trim(), frame);
      onRegistered(result.user.name);
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col h-full gap-2.5">
      <div className="relative flex-1 min-h-0">
        <CameraFeed ref={cameraRef} mode="register" onFaceState={({ state }) => setFaceState(state)} />
        <AlertToast alert={alert} />
      </div>

      <div className="shrink-0 flex items-center gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={60}
          style={{ WebkitAppRegion: "no-drag" }}
          className="flex-1 min-w-0 rounded-xl bg-white/[0.07] border border-white/10 placeholder:text-white/35 text-white text-sm px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-widget-accent/60 focus:border-widget-accent/60"
        />
        <button
          disabled={!canCapture}
          onClick={handleCapture}
          style={{ WebkitAppRegion: "no-drag" }}
          className={`shrink-0 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
            canCapture
              ? "bg-widget-accent text-white hover:bg-[#3396ff] cursor-pointer"
              : "bg-white/[0.06] text-white/30 cursor-not-allowed"
          }`}
        >
          {submitting ? "..." : "Capture"}
        </button>
      </div>
      <p className="shrink-0 text-center text-[11px] text-white/45 -mt-1">
        {error
          ? error
          : faceState === "ok"
          ? "Face detected - ready to capture"
          : faceState === "multiple"
          ? "Only one person should be in frame"
          : "Position your face in the camera"}
      </p>
    </div>
  );
}
