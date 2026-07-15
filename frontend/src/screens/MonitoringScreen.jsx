import { useEffect, useMemo, useState } from "react";
import CameraFeed from "../components/CameraFeed";
import AlertToast from "../components/AlertToast";
import { MISMATCH_ALERT_HOLD_MS } from "../config";

/**
 * Continuous monitoring: bounding box + nameplate track every frame via
 * CameraFeed's fast loop; identity is re-confirmed via the slow loop
 * (POST /verify) on the RECOGNITION_INTERVAL_S timer. Alerts here are purely
 * additive UI state - nothing here ever pauses the camera feed or the loops.
 */
export default function MonitoringScreen({ registeredName, onStatusChange }) {
  const [detectState, setDetectState] = useState("ok"); // "none" | "multiple" | "ok", from fast loop
  const [mismatch, setMismatch] = useState(null); // { message, expiresAt } | null, from slow loop

  // Let an active mismatch alert expire on its own after a few seconds
  // unless a fresh mismatch (handled below) keeps pushing the expiry out.
  useEffect(() => {
    if (!mismatch) return undefined;
    const id = setInterval(() => {
      if (Date.now() > mismatch.expiresAt) setMismatch(null);
    }, 400);
    return () => clearInterval(id);
  }, [mismatch]);

  function handleVerifyResult(result) {
    if (result.status === "mismatch") {
      setMismatch({
        message: result.message || "Identity mismatch",
        expiresAt: Date.now() + MISMATCH_ALERT_HOLD_MS,
      });
    } else if (result.status === "match") {
      setMismatch(null);
    }
    // "no_face" / "multiple_faces" results from /verify are already covered
    // live by the fast loop's detectState, so nothing extra to do here.
  }

  // Priority: identity mismatch (red) beats multiple-faces / no-face (amber),
  // since a confirmed mismatch is the more serious condition of the three.
  const alert = useMemo(() => {
    if (mismatch) return { type: "mismatch", message: mismatch.message };
    if (detectState === "multiple") return { type: "multiple_faces", message: "Multiple faces detected" };
    if (detectState === "none") return { type: "no_face", message: "No face detected" };
    return null;
  }, [detectState, mismatch]);

  const status = alert ? (alert.type === "mismatch" ? "error" : "warning") : "monitoring";

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  return (
    <div className="relative h-full">
      <CameraFeed
        mode="monitor"
        registeredName={registeredName}
        onFaceState={({ state }) => setDetectState(state)}
        onVerifyResult={handleVerifyResult}
      />
      <AlertToast alert={alert} />
    </div>
  );
}
