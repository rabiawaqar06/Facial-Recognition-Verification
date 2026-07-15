import numpy as np
from sqlalchemy.orm import Session

from app.detection.face_detector import detect_faces, get_active_backend
from app.detection.utils import check_face_count
from app.recognition.embedder import get_embedding
from app.storage.models import User


class RegistrationError(Exception):
    """Raised for expected registration failures (bad name, no/multiple faces)."""


def register_face(db: Session, name: str, frame_bgr: np.ndarray) -> User:
    name = (name or "").strip()
    if not name:
        raise RegistrationError("Name is required")

    faces = detect_faces(frame_bgr)
    state = check_face_count(faces)
    if state == "none":
        raise RegistrationError("No face detected")
    if state == "multiple":
        raise RegistrationError("Multiple faces detected")

    embedding = get_embedding(frame_bgr, faces[0])
    if embedding is None:
        raise RegistrationError("Could not compute a face embedding, please try again")

    backend = get_active_backend()

    existing = db.query(User).filter(User.name == name).first()
    if existing is not None:
        existing.embedding = embedding.tobytes()
        existing.embedding_dim = int(embedding.shape[0])
        existing.backend = backend
        db.commit()
        db.refresh(existing)
        return existing

    user = User(
        name=name,
        embedding=embedding.tobytes(),
        embedding_dim=int(embedding.shape[0]),
        backend=backend,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
