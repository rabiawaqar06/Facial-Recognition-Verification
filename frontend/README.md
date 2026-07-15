# Frontend (React + Tailwind, running inside Electron)

This is the renderer UI for the floating widget. It's a normal Vite + React
app; the only Electron-specific things are:

- `window.widgetAPI` (from `electron/preload.js`) for closing the window.
- `-webkit-app-region: drag` / `no-drag` inline styles used for dragging the
  frameless window (see `WidgetCard.jsx`).
- `vite.config.js` sets `base: "./"` so the built `dist/index.html` loads
  correctly from Electron's `file://` protocol.

## Structure

```
src/
├── App.jsx                    # top-level: registration vs monitoring screen switch
├── screens/
│   ├── RegistrationScreen.jsx # name input + capture
│   └── MonitoringScreen.jsx   # live box + alerts + status
├── components/
│   ├── WidgetCard.jsx         # floating card shell, drag bar, close button
│   ├── CameraFeed.jsx         # webcam + bounding box overlay + the two-speed loop
│   ├── AlertToast.jsx         # corner toast, 3 alert types
│   └── StatusDot.jsx          # title-bar status indicator
├── api/client.js              # fetch wrappers for the FastAPI backend
└── config.js                  # loop timing, mirrors backend/app/config.py
```

## Commands

```bash
npm install   # install deps
npm run dev   # start the Vite dev server on http://127.0.0.1:5173
npm run build # produce frontend/dist for production/Electron packaging
```

Normally you don't run these directly - the root `package.json` scripts
start this alongside the backend and Electron. See the root README.
