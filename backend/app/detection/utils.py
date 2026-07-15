"""Small helpers shared by the /detect, /register and /verify endpoints."""

import cv2
import numpy as np

from app.config import MAX_FRAME_DIM


def resize_for_inference(frame: np.ndarray) -> tuple[np.ndarray, float]:
    """
    Downscale so the longest edge is MAX_FRAME_DIM before running any model.

    This is the main lever for keeping CPU usage low: inference cost roughly
    tracks pixel count, so shrinking a 1280x720 webcam frame down to ~480px
    on the long edge cuts the work by more than 4x with no meaningful drop
    in detection/recognition accuracy at normal webcam distance.

    Returns (resized_frame, scale) where scale maps resized -> original
    coordinates as original = resized / scale.
    """
    h, w = frame.shape[:2]
    longest = max(h, w)
    if longest <= MAX_FRAME_DIM:
        return frame, 1.0
    scale = MAX_FRAME_DIM / float(longest)
    resized = cv2.resize(frame, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_AREA)
    return resized, scale


def scale_bbox(bbox, scale: float):
    """Map a bbox from resized-frame coordinates back to the original frame."""
    inv = 1.0 / scale
    x1, y1, x2, y2 = bbox
    return (int(x1 * inv), int(y1 * inv), int(x2 * inv), int(y2 * inv))


def check_face_count(faces: list) -> str:
    """Classify a detection result as "none" | "multiple" | "ok"."""
    if len(faces) == 0:
        return "none"
    if len(faces) > 1:
        return "multiple"
    return "ok"


def crop_face(frame: np.ndarray, bbox, margin: float = 0.25) -> np.ndarray:
    """Crop a face out of a frame with a small margin, clamped to frame bounds."""
    x1, y1, x2, y2 = bbox
    w, h = x2 - x1, y2 - y1
    mx, my = int(w * margin), int(h * margin)
    fh, fw = frame.shape[:2]
    x1 = max(0, x1 - mx)
    y1 = max(0, y1 - my)
    x2 = min(fw, x2 + mx)
    y2 = min(fh, y2 + my)
    return frame[y1:y2, x1:x2]
