// Mirrors backend/app/config.py - keep the two in sync if you change timing.
// See that file for the full reasoning behind the two-speed loop design.

// FAST loop: how often the UI asks the backend for a bounding box only.
export const DETECTION_INTERVAL_MS = 250;

// SLOW loop: how often the UI asks the backend to re-run the expensive
// embedding + cosine similarity check. This is the one config value that
// controls "how often do we truly re-verify identity" - deliberately much
// less frequent than the tracking loop above.
export const RECOGNITION_INTERVAL_S = 2.5;

// Long-edge size frames are downscaled to before being base64-encoded and
// sent to the backend. Matches backend MAX_FRAME_DIM - downscaling on the
// client too avoids repeatedly shipping full webcam-resolution JPEGs over
// localhost every 250ms.
export const CAPTURE_MAX_DIM = 480;

// How long a corner alert stays visible after its underlying condition
// clears, and how a still-active condition is kept alive without flicker.
export const MISMATCH_ALERT_HOLD_MS = 4000;
export const DETECTION_ALERT_DEBOUNCE_TICKS = 2; // ~2 fast-loop ticks before showing no-face/multiple-face alert
