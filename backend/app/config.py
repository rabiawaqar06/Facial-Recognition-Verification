"""
Central configuration for the identity verification backend.

Performance design (read this before touching intervals below):
    The frontend runs two loops at different speeds against this backend:

    1. FAST loop -> POST /detect, called every DETECTION_INTERVAL_MS.
       This only runs face *detection* (SCRFD), which is cheap. It returns
       bounding boxes so the UI can draw a smoothly-tracking box every frame
       without ever touching the expensive recognition model.

    2. SLOW loop -> POST /verify, called every RECOGNITION_INTERVAL_S.
       This runs face *recognition* (ArcFace embedding) + cosine similarity
       matching against the registered user. Embedding is the expensive part
       of the pipeline, so it is deliberately throttled to once every few
       seconds instead of once every frame.

    Tunable here, not hardcoded in the detector/embedder code, so the
    interval can be changed without touching model logic.
"""

# --- Two-speed loop timing ---
DETECTION_INTERVAL_MS = 250          # fast tracking loop tick (frontend timer)
RECOGNITION_INTERVAL_S = 2.5         # slow verification loop tick (frontend timer)

# --- Matching thresholds ---
SIMILARITY_THRESHOLD = 0.45          # cosine similarity below this => mismatch
MIN_CONFIDENCE = 0.5                 # minimum detector confidence to accept a face

# --- Frame pre-processing ---
# Frames are downscaled before inference. 480px on the long edge is enough
# resolution for both SCRFD detection and ArcFace recognition at typical
# webcam distance (arm's length from screen), while cutting inference cost
# roughly 4x versus a native 720p/1080p webcam frame. See README for the
# benchmark reasoning.
MAX_FRAME_DIM = 480

# --- Detection backend ---
# "insightface" (SCRFD + ArcFace) is attempted first. If insightface fails to
# import/initialize (e.g. onnxruntime wheel unavailable on this platform),
# the app transparently falls back to the `face_recognition` (dlib) package
# for both detection and embedding. Whichever is actually active is exposed
# via GET /users and logged at startup so you always know which one is live.
DET_SIZE = (320, 320)                # SCRFD input size

# --- Storage ---
DATABASE_URL = "sqlite:///./identity_widget.db"

# --- CORS ---
# Electron's renderer loads the frontend from a file:// or localhost origin;
# keep this permissive since the server only ever binds to localhost.
ALLOWED_ORIGINS = ["*"]
