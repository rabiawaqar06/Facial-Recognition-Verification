"""
FastAPI entrypoint.

Two-speed loop, in terms of HTTP endpoints:
  - POST /detect  -> FAST loop, hit every DETECTION_INTERVAL_MS by the UI.
                     Detection only. Drives the live bounding box.
  - POST /verify  -> SLOW loop, hit every RECOGNITION_INTERVAL_S by the UI.
                     Detection + embedding + cosine similarity match.
See app/config.py for the full reasoning behind this split.
"""

import base64
import logging

import cv2
import numpy as np
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.config import ALLOWED_ORIGINS
from app.detection.face_detector import detect_faces, get_active_backend
from app.detection.utils import check_face_count, resize_for_inference, scale_bbox
from app.registration.face_registration import RegistrationError, register_face
from app.storage.db import get_session, init_db
from app.storage.models import User
from app.verification.continuous_verify import verify_frame

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("identity_widget")

app = FastAPI(title="Identity Widget Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()
    logger.info("Database ready. Active face engine: %s", get_active_backend())


class FrameRequest(BaseModel):
    image: str  # base64-encoded image, optionally with a "data:image/...;base64," prefix


class RegisterRequest(FrameRequest):
    name: str


class VerifyRequest(FrameRequest):
    name: str


def decode_image(b64_str: str) -> np.ndarray:
    if b64_str.strip().startswith("data:"):
        b64_str = b64_str.split(",", 1)[1]
    try:
        raw = base64.b64decode(b64_str)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image data")
    arr = np.frombuffer(raw, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(status_code=400, detail="Could not decode image")
    return frame


@app.get("/health")
def health():
    return {"status": "ok", "backend": get_active_backend()}


@app.post("/detect")
def detect(req: FrameRequest):
    """Fast, lightweight endpoint for the live tracking box. No embedding model runs here."""
    frame = decode_image(req.image)
    small, scale = resize_for_inference(frame)
    faces = detect_faces(small)
    state = check_face_count(faces)

    boxes = [
        {"box": list(scale_bbox(f.bbox, scale)), "score": f.score}
        for f in faces
    ]

    return {
        "state": state,  # "none" | "multiple" | "ok"
        "faces": boxes,
        "frame_width": frame.shape[1],
        "frame_height": frame.shape[0],
    }


@app.post("/register")
def register(req: RegisterRequest, db: Session = Depends(get_session)):
    frame = decode_image(req.image)
    try:
        user = register_face(db, req.name, frame)
    except RegistrationError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {
        "status": "registered",
        "user": {"id": user.id, "name": user.name},
        "backend": get_active_backend(),
    }


@app.post("/verify")
def verify(req: VerifyRequest, db: Session = Depends(get_session)):
    """Periodic identity re-check. Runs detection + embedding + similarity match."""
    frame = decode_image(req.image)
    result = verify_frame(db, req.name, frame)
    if result.status == "unknown_user":
        raise HTTPException(status_code=404, detail=result.message)
    return {
        "status": result.status,
        "similarity": result.similarity,
        "message": result.message,
    }


@app.get("/users")
def list_users(db: Session = Depends(get_session)):
    users = db.query(User).all()
    return [
        {
            "id": u.id,
            "name": u.name,
            "backend": u.backend,
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in users
    ]
