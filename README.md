# Identity Widget

A small, floating desktop widget for continuous face identity verification -
built as a proctoring aid that sits on screen during an online test. It is
**not** a browser tab: it's a real frameless, always-on-top, rounded Electron
window, backed by a local FastAPI service that runs face detection and
recognition entirely on-device with open-source models (no paid APIs).

Flow: open the widget -> type your name + capture your face once -> it
automatically switches into continuous monitoring, tracking your face live
and periodically re-confirming it's still you.

This pass deliberately does **not** include ID card verification or
liveness/anti-spoofing detection - both are flagged as future phases.

---

## What you need before starting

- **Python 3.10+** (project developed/tested on 3.12)
- **Node.js 18+** and npm (developed/tested on Node 20)
- A working webcam
- ~2GB free disk (the face model pack + Electron + node_modules add up)

You do not need any API keys - everything runs locally.

---

## 1. Install the Python backend

```bash
cd identity-widget/backend
python3 -m venv venv
source venv/bin/activate        # on Windows: venv\Scripts\activate
pip install -r requirements.txt
```

The first time the backend actually *starts*, `insightface` will download
its `buffalo_l` model pack (SCRFD detector + ArcFace recognizer, ~300MB) to
`~/.insightface/models/` and cache it there for all future runs. This needs
an internet connection once; after that everything is fully offline.

If `insightface`/`onnxruntime` can't install or load on your machine, the
backend automatically falls back to the `face_recognition` package instead.
Check the terminal log line `Face engine ready: ...` (or `GET /health`) to
see which one is active - both are already in `requirements.txt` so this
just works either way.

## 2. Install Node dependencies

From the repo root:

```bash
cd identity-widget
npm install            # root deps: electron, concurrently, wait-on, cross-env
cd frontend
npm install             # React, Vite, Tailwind
cd ..
```

## 3. Run everything with one command

From `identity-widget/`:

```bash
npm run dev
```

This starts, in parallel:
1. the FastAPI backend on `http://127.0.0.1:8000`,
2. the Vite dev server on `http://127.0.0.1:5173`,
3. Electron, which waits for both to be ready and then opens the floating
   widget window pointed at the Vite dev server.

The first backend request that hits face detection will be slow (model
warm-up); after that it's fast.

To stop everything, close the widget window (the ✕ button) or `Ctrl+C` the
terminal - `concurrently -k` kills all three processes together.

### Running a production-style build instead

```bash
npm run start
```

This builds the frontend once (`frontend/dist`) and launches Electron
against those static files instead of the Vite dev server, alongside the
backend.

---

## How the widget works

1. **Registration** - a small floating card shows a name field and your
   live camera preview. Type your name; once exactly one face is detected,
   "Capture" lights up. Clicking it crops your face, computes an embedding,
   and stores it (SQLite) tied to your name.
2. **Auto-transition** - immediately after a successful capture, the widget
   switches to monitoring mode itself. No extra click.
3. **Monitoring** - a rounded bounding box tracks your face live, with your
   name as a pill label. Every `RECOGNITION_INTERVAL_S` (default 2.5s), the
   backend re-embeds the current face and cosine-compares it to your stored
   embedding. If it drops below the similarity threshold (different person,
   or just a bad angle/lighting), a small red "Identity mismatch" toast
   appears in the corner - monitoring itself never stops or blocks.
4. Two other non-blocking amber alerts: no face in frame, or more than one
   face in frame (during either registration or monitoring).

## The performance design (read this if you're tuning things)

The whole point of the "two-speed loop" is that face **detection** is cheap
and face **recognition/embedding** is not, so they run at different rates:

- **Fast loop** - `POST /detect`, every `DETECTION_INTERVAL_MS` (default
  250ms). Detection only. Drives the live bounding box every frame-ish.
- **Slow loop** - `POST /verify`, every `RECOGNITION_INTERVAL_S` (default
  2.5s). Detection + embedding + cosine similarity. The actual identity
  re-check.

Both values live in `backend/app/config.py` (backend-side constants used for
documentation/consistency) and `frontend/src/config.js` (the values the UI
timers actually use) - change them there, not inline in the loop code.

Frames are downscaled to **480px on the longest edge** before any model
runs, on both the frontend (before encoding/sending) and backend (as a
safety net). A native webcam frame is often 1280x720+; at 480px the pixel
count - and inference cost - drops by 4x+ with no real accuracy loss at
normal webcam distance. See `backend/README.md` for more detail.

---

## Electron window: what actually works, and the one platform caveat

The widget window is created with `frame: false` and `transparent: true`
(`electron/main.js`), always-on-top at the `screen-saver` level so it stays
above fullscreen content too. The rounded corners, gradient, and drop
shadow you see are painted by the React app itself (`WidgetCard.jsx`) inside
that transparent rectangle - the OS-level window is an invisible rectangle,
and only the card inside it is visible.

**Caveat:** true window transparency depends on your desktop's compositor.
On Linux with a compositing window manager (GNOME/KDE with compositing on,
which is the default on most modern distros including the Ubuntu/GNOME
setup this was built and tested on), this renders correctly - real rounded
corners with the desktop visible around them. On a non-compositing Linux
window manager, or in some remote-desktop/VM setups without GPU
compositing, Electron may instead render the transparent area as solid
black. If you hit that, the fallback is to set `transparent: false` and
`backgroundColor` to a solid color matching the card's outer edge in
`electron/main.js` - you'll lose the true "floats over the desktop with
rounded corners" look and get a normal rectangular window with a rounded
card drawn inside it instead, but everything else behaves identically.

Dragging the widget uses CSS `-webkit-app-region: drag` on the top bar
(no IPC round-trip needed), with buttons/inputs marked `no-drag` so they
stay clickable.

---

## Project layout

```
identity-widget/
├── backend/            FastAPI + SQLite + insightface/face_recognition
├── electron/            Electron main process + preload
├── frontend/            React + Tailwind UI
└── package.json         root scripts that run all three together
```

See `backend/README.md` and `frontend/README.md` for details specific to
each piece.

## Config reference

| Setting                  | Where                              | Default | Meaning |
|---------------------------|-------------------------------------|---------|---------|
| `DETECTION_INTERVAL_MS`    | `frontend/src/config.js`, `backend/app/config.py` | 250ms | fast tracking loop tick |
| `RECOGNITION_INTERVAL_S`   | same                                | 2.5s    | slow verification loop tick |
| `SIMILARITY_THRESHOLD`     | `backend/app/config.py`             | 0.45    | cosine similarity floor for a match |
| `MIN_CONFIDENCE`           | `backend/app/config.py`             | 0.5     | minimum detector confidence to count a face |
| `MAX_FRAME_DIM`            | both                                | 480px   | long-edge size frames are downscaled to |

## Troubleshooting

- **"Camera unavailable" in the widget** - another app may be holding the
  webcam, or the OS denied camera permission to Electron. Close other apps
  using the camera and retry.
- **Backend takes a while to start the first time** - that's the
  insightface model pack downloading; watch the backend terminal for
  progress.
- **Capture button never enables** - make sure exactly one face is in frame
  and well-lit; check the amber corner alert text for why (no face vs.
  multiple faces).
- **Everything technically works but transparency looks like a black box**
  - see the Electron caveat above.
