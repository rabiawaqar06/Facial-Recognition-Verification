const { app, BrowserWindow, ipcMain, screen } = require("electron");
const path = require("path");

let mainWindow = null;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

  // Sized relative to the actual display so it covers roughly a quarter of
  // the screen (half the width x half the height) on any monitor, rather
  // than a fixed pixel size that would look tiny on a large screen.
  const WINDOW_WIDTH = Math.round(screenWidth / 2);
  const WINDOW_HEIGHT = Math.round(screenHeight / 2);

  mainWindow = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    x: screenWidth - WINDOW_WIDTH - 24,
    y: 24,
    // Frameless + transparent is what makes real rounded corners + a soft
    // drop shadow possible - a normal titlebar window can't do this. The
    // window itself stays a plain rectangle; WidgetCard.jsx draws the
    // rounded, shadowed card inside it, and whatever's left of the window
    // rectangle stays fully transparent so the desktop shows through.
    frame: false,
    transparent: true,
    hasShadow: true,
    resizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    show: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // "screen-saver" level keeps the widget above fullscreen apps too, which
  // matters for an exam-proctoring overlay that must stay visible over a
  // fullscreen test page.
  mainWindow.setAlwaysOnTop(true, "screen-saver");
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  const devServerUrl = process.env.ELECTRON_START_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "frontend", "dist", "index.html"));
  }

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

ipcMain.on("widget:close", () => {
  app.quit();
});

ipcMain.on("widget:minimize", () => {
  if (mainWindow) mainWindow.minimize();
});
