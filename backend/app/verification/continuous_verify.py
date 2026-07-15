"""
The periodic re-verification check - the "slow loop" half of the two-speed
design described in config.py.

Called on a timer from the frontend (default every RECOGNITION_INTERVAL_S =
2.5s), NOT once per rendered frame. Per call this does one detection pass +
one embedding pass + a cosine similarity comparison against the embedding
captured at registration time. Everything in between calls is handled purely
by the fast /detect endpoint, which never touches the embedding model.
"""

import numpy as np
from sqlalchemy.orm import Session

from app.config import SIMILARITY_THRESHOLD
from app.detection.face_detector import detect_faces
from app.detection.utils import check_face_count
from app.recognition.embedder import get_embedding
from app.recognition.matcher import is_match
from app.storage.models import User


class VerificationResult:
    __slots__ = ("status", "similarity", "message")

    def __init__(self, status: str, similarity: float | None = None, message: str = ""):
        self.status = status  # "match" | "mismatch" | "no_face" | "multiple_faces" | "unknown_user"
        self.similarity = similarity
        self.message = message


def verify_frame(db: Session, name: str, frame_bgr: np.ndarray) -> VerificationResult:
    user = db.query(User).filter(User.name == name).first()
    if user is None:
        return VerificationResult("unknown_user", message=f"No registered user named '{name}'")

    faces = detect_faces(frame_bgr)
    state = check_face_count(faces)
    if state == "none":
        return VerificationResult("no_face", message="No face detected")
    if state == "multiple":
        return VerificationResult("multiple_faces", message="Multiple faces detected")

    embedding = get_embedding(frame_bgr, faces[0])
    if embedding is None:
        return VerificationResult("no_face", message="Could not read face")

    reference = np.frombuffer(user.embedding, dtype=np.float32)
    matched, score = is_match(embedding, reference, SIMILARITY_THRESHOLD)
    if matched:
        return VerificationResult("match", similarity=score, message="Identity confirmed")
    return VerificationResult("mismatch", similarity=score, message="Identity mismatch")
