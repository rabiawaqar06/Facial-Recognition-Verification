"""
Face detection engine with automatic backend fallback.

Primary backend: insightface (SCRFD detector + ArcFace recognition, bundled
together in the "buffalo_l" model pack via insightface.app.FaceAnalysis).
Using FaceAnalysis gives us detection AND recognition from a single forward
pass per frame, which is exactly what we want for the /verify (slow) path.

Fallback backend: face_recognition (dlib HOG detector + a dlib ResNet
embedding model), used only if insightface cannot be imported/initialized
(e.g. no prebuilt onnxruntime wheel for this platform/Python version).

Whichever backend actually loads is recorded in ACTIVE_BACKEND and logged at
startup - check the FastAPI startup log or GET /health to see which one is
live on this machine.
"""

import logging

import cv2
import numpy as np

from app.config import DET_SIZE, MIN_CONFIDENCE

logger = logging.getLogger("identity_widget.detector")

ACTIVE_BACKEND: str = ""

_insightface_app = None
_face_recognition_module = None


class DetectedFace:
    """Backend-agnostic detection result."""

    __slots__ = ("bbox", "score", "raw")

    def __init__(self, bbox, score, raw=None):
        self.bbox = bbox    # (x1, y1, x2, y2) ints in the coordinate space of the frame passed in
        self.score = score  # detector confidence, 0-1
        self.raw = raw      # backend-specific object, reused by the embedder to avoid re-detecting


def _init_insightface():
    global _insightface_app
    from insightface.app import FaceAnalysis

    fa = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
    fa.prepare(ctx_id=0, det_size=DET_SIZE)
    _insightface_app = fa


def _init_face_recognition():
    global _face_recognition_module
    import face_recognition

    _face_recognition_module = face_recognition


def _initialize_backend():
    global ACTIVE_BACKEND
    try:
        _init_insightface()
        ACTIVE_BACKEND = "insightface"
        logger.info("Face engine ready: insightface (SCRFD detector + ArcFace recognition)")
    except Exception as exc:
        logger.warning("insightface unavailable (%s). Falling back to face_recognition.", exc)
        _init_face_recognition()
        ACTIVE_BACKEND = "face_recognition"
        logger.info("Face engine ready: face_recognition (dlib HOG + ResNet embeddings)")


_initialize_backend()


def get_active_backend() -> str:
    return ACTIVE_BACKEND


def get_insightface_app():
    return _insightface_app


def get_face_recognition_module():
    return _face_recognition_module


def detect_faces(frame_bgr: np.ndarray) -> list[DetectedFace]:
    """
    Run face detection on a single BGR frame.

    This is the FAST path: call it as often as you like (the frontend hits
    /detect, which calls this, every DETECTION_INTERVAL_MS). It does not run
    the recognition/embedding model, so cost stays low.
    """
    if ACTIVE_BACKEND == "insightface":
        faces = _insightface_app.get(frame_bgr)
        results = []
        for f in faces:
            if float(f.det_score) < MIN_CONFIDENCE:
                continue
            x1, y1, x2, y2 = (int(v) for v in f.bbox)
            results.append(DetectedFace((x1, y1, x2, y2), float(f.det_score), raw=f))
        return results

    rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    boxes = _face_recognition_module.face_locations(rgb, model="hog")
    results = []
    for (top, right, bottom, left) in boxes:
        results.append(DetectedFace((left, top, right, bottom), 1.0, raw=None))
    return results
