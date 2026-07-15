# Backend (FastAPI)

Local-only FastAPI service. No external/paid APIs - all face detection and
recognition runs on-device.

## Face engine

Primary: **insightface** (`buffalo_l` model pack) - SCRFD for detection,
ArcFace for recognition/embedding, both from the same package, running on
CPU via onnxruntime. On first startup insightface downloads the model pack
(~300MB) to `~/.insightface/models/buffalo_l` and caches it there for every
run after.

Fallback: if `insightface`/`onnxruntime` fail to import or initialize on
this machine, the app automatically falls back to **face_recognition**
(dlib HOG detector + a dlib ResNet embedding model). Whichever backend is
actually active is logged at startup and exposed at `GET /health` (and
recorded per-user in the database, since embeddings from the two backends
are not comparable to each other).

## Two-speed design (why /detect and /verify are separate)

- `POST /detect` runs detection only. Cheap. Meant to be polled often
  (default every 250ms) to drive a smoothly tracking bounding box.
- `POST /verify` runs detection **and** the embedding model **and** cosine
  similarity matching. This is the expensive path, so it's only meant to be
  called on a slower timer (default every 2.5s).

Both intervals are frontend config values (`frontend/src/config.js`), not
hardcoded into the loop logic, so they can be tuned without touching model
code. See `app/config.py` for the equivalent backend-side constants
(`DETECTION_INTERVAL_MS`, `RECOGNITION_INTERVAL_S`, `SIMILARITY_THRESHOLD`,
`MIN_CONFIDENCE`, `MAX_FRAME_DIM`).

## Frame resolution

Frames are downscaled so their longest edge is `MAX_FRAME_DIM = 480px`
before any model runs (`app/detection/utils.py:resize_for_inference`). A
typical webcam frame is 1280x720 or more; scaling to 480 on the long edge
cuts pixel count - and therefore inference cost - by more than 4x, and at
normal "arm's length from a laptop" webcam distance a face still occupies
enough of a 480px frame for both SCRFD and ArcFace to work reliably. The
frontend also pre-scales captured frames to the same 480px cap before
sending them over localhost, so payloads stay small even at a 250ms polling
rate.

## Setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## Run standalone

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Then open http://127.0.0.1:8000/docs to try the endpoints directly (Swagger
UI). `GET /health` tells you which face engine loaded.

## Endpoints

| Method | Path        | Purpose                                                        |
|--------|-------------|-----------------------------------------------------------------|
| GET    | `/health`   | Reports which face engine is active                             |
| POST   | `/detect`   | Fast: detection only, returns box(es) + none/multiple/ok state   |
| POST   | `/register` | Stores a name + face embedding                                   |
| POST   | `/verify`   | Slow: detection + embedding + cosine similarity vs. a named user  |
| GET    | `/users`    | Lists registered users (debugging)                                |

`/detect` and `/verify` both accept `{"image": "<base64 JPEG or data URL>"}`;
`/register` and `/verify` additionally take `"name"`.

## Tests

```bash
pytest
```

`tests/` covers the pure-logic pieces (cosine similarity/threshold, frame
resize/bbox math) that don't need a webcam or a loaded model. It does not
run the actual face models end-to-end - that's exercised manually via
`/docs` or the full app.

## What's intentionally NOT here

Per the current project scope, this backend does **not** implement ID card
verification or liveness/anti-spoofing detection. Both are flagged as
future phases and were deliberately left out of this pass.
