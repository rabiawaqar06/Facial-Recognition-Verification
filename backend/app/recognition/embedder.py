"""
Face embedding step - the "expensive" half of the pipeline.

This module is only ever called from the SLOW periodic loop (POST /verify,
default every 2.5s - see config.RECOGNITION_INTERVAL_S) and once during
registration. It is intentionally never called from the fast /detect path.
"""

import cv2
import numpy as np

from app.detection.face_detector import (
    DetectedFace,
    get_active_backend,
    get_face_recognition_module,
)


def get_embedding(frame_bgr: np.ndarray, face: DetectedFace) -> np.ndarray | None:
    """
    Compute a face embedding for an already-detected face.

    insightface path: FaceAnalysis.get() (called during detection) already
    ran the ArcFace recognition head as part of its forward pass, so we just
    reuse the precomputed 512-d `normed_embedding` stashed on the raw Face
    object - no second model call needed here.

    face_recognition fallback: runs the dlib ResNet embedding model on the
    known face location to get a 128-d encoding.
    """
    backend = get_active_backend()

    if backend == "insightface":
        if face.raw is None or not hasattr(face.raw, "normed_embedding"):
            return None
        return np.asarray(face.raw.normed_embedding, dtype=np.float32)

    face_recognition = get_face_recognition_module()
    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    x1, y1, x2, y2 = face.bbox
    known_location = [(y1, x2, y2, x1)]  # face_recognition order: (top, right, bottom, left)
    encodings = face_recognition.face_encodings(rgb, known_face_locations=known_location)
    if not encodings:
        return None
    return np.asarray(encodings[0], dtype=np.float32)
