/**
 * Electron shell for Pomo. The web app is unchanged: this process spawns the
 * Next standalone server (PGlite data under userData) and opens the existing
 * app in a normal window plus `/mini-timer` in a frameless always-on-top
 * window that the page requests via the preload bridge.
 *
 * Dev:  pnpm dev  (terminal 1)
 *       pnpm desktop:dev  (terminal 2, attaches to http://localhost:3000)
 * Prod: pnpm desktop:build  (standalone server bundled as a resource)
 */
const {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray,
} = require("electron");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

/**
 * All app-owned data (extracted server bundle, PGlite database, Chromium
 * caches, AI models) lives under this directory — never the Electron
 * default on C:. Resolution: explicit env override, else beside the exe
 * in the packaged app (D:\PomoApp\.data\electron-userdata for this
 * install, preserved across in-place upgrades), else the repo's .data
 * folder when running unpackaged from the checkout.
 */
function resolveUserDataDir() {
  if (process.env.POMO_USER_DATA_DIR) {
    return path.resolve(process.env.POMO_USER_DATA_DIR);
  }
  if (app.isPackaged) {
    return path.join(path.dirname(process.execPath), ".data", "electron-userdata");
  }
  return path.join(__dirname, "..", ".data", "electron-userdata");
}

app.setPath("userData", resolveUserDataDir());

const preloadPath = path.join(__dirname, "preload.cjs");
const devServerArg = process.argv.find((arg) => arg.startsWith("--dev-server="));
const devServerUrl = devServerArg
  ? devServerArg.slice("--dev-server=".length).replace(/\/$/, "")
  : null;

let serverChild = null;
let mainWindow = null;
let miniWindow = null;
let tray = null;
let serverBaseUrl = null;
let quitting = false;
let saveTimer = null;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function waitForServer(baseUrl, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(baseUrl, (res) => {
        res.resume();
        resolve();
      });
      req.once("error", () => {
        if (Date.now() > deadline) {
          reject(new Error(`Timed out waiting for the Pomo server at ${baseUrl}`));
        } else {
          setTimeout(attempt, 400);
        }
      });
    };
    attempt();
  });
}

function bundledZipPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "server.zip")
    : path.join(__dirname, "..", "desktop-build", "server.zip");
}

/**
 * Electron-builder will not copy node_modules as a resource, so the server
 * ships as server.zip. Extract it under userData on first launch (or when
 * the bundle changes) and run it from there. The stamp is a content hash of
 * the zip — version+size alone can collide between different builds.
 */
async function zipStamp(zipPath) {
  const hash = crypto.createHash("sha256");
  await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(zipPath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", resolve);
    stream.on("error", reject);
  });
  return `${app.getVersion()}-${hash.digest("hex").slice(0, 16)}`;
}

async function ensureServerExtracted() {
  const zipPath = bundledZipPath();
  const bundleDir = path.join(app.getPath("userData"), "server-bundle");
  const stampFile = path.join(bundleDir, ".pomo-bundle-stamp");
  const stamp = await zipStamp(zipPath);

  let current = null;
  try {
    current = fs.readFileSync(stampFile, "utf8").trim();
  } catch {
    current = null;
  }
  if (current === stamp && fs.existsSync(path.join(bundleDir, "server.js"))) {
    return bundleDir;
  }

  const AdmZip = require("adm-zip");
  fs.rmSync(bundleDir, { recursive: true, force: true });
  fs.mkdirSync(bundleDir, { recursive: true });
  new AdmZip(zipPath).extractAllTo(bundleDir, true);
  fs.writeFileSync(stampFile, stamp);
  return bundleDir;
}

async function startServer() {
  if (devServerUrl) {
    return devServerUrl;
  }

  const port = await getFreePort();
  const standaloneDir = path.join(__dirname, "..", ".next", "standalone");
  const serverDir =
    !app.isPackaged && fs.existsSync(path.join(standaloneDir, "server.js"))
      ? standaloneDir
      : await ensureServerExtracted();
  const serverEntry = path.join(serverDir, "server.js");
  if (!fs.existsSync(serverEntry)) {
    throw new Error(
      `Standalone server not found at ${serverEntry}. Run \`pnpm build\` and \`node desktop/prepare-standalone.cjs\` first.`,
    );
  }

  const tmpDir = path.join(app.getPath("userData"), "tmp");
  fs.mkdirSync(tmpDir, { recursive: true });

  serverChild = spawn(process.execPath, [serverEntry], {
    cwd: serverDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      POMO_DATA_DIR: path.join(app.getPath("userData"), "data"),
      TEMP: tmpDir,
      TMP: tmpDir,
    },
    stdio: "inherit",
    windowsHide: true,
  });
  serverChild.on("exit", (code) => {
    if (code !== null && code !== 0 && !quitting) {
      dialog.showErrorBox("Pomo server stopped", `The local server exited with code ${code}.`);
      app.quit();
    }
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForServer(baseUrl);
  return baseUrl;
}

function miniBoundsFile() {
  return path.join(app.getPath("userData"), "mini-window.json");
}

function readMiniPosition() {
  try {
    const saved = JSON.parse(fs.readFileSync(miniBoundsFile(), "utf8"));
    if (Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
      return { x: Math.round(saved.x), y: Math.round(saved.y) };
    }
  } catch {
    // First run or unreadable file: place the window near the top-right.
  }
  const { workAreaSize } = require("electron").screen.getPrimaryDisplay();
  return { x: Math.max(0, workAreaSize.width - 376), y: 16 };
}

function saveMiniPosition() {
  if (!miniWindow) {
    return;
  }
  const { x, y } = miniWindow.getBounds();
  try {
    fs.writeFileSync(miniBoundsFile(), JSON.stringify({ x, y }));
  } catch {
    // Position memory is a nicety; never block hiding on it.
  }
}

function scheduleSaveMiniPosition() {
  if (saveTimer) {
    clearTimeout(saveTimer);
  }
  saveTimer = setTimeout(saveMiniPosition, 250);
}

function windowPreferences(isMini) {
  return {
    preload: preloadPath,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    additionalArguments: [`--pomo-mini=${isMini ? "true" : "false"}`],
  };
}

function createMainWindow(baseUrl) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "Pomo",
    autoHideMenuBar: true,
    webPreferences: windowPreferences(false),
  });
  mainWindow.loadURL(baseUrl);
  // Closing the main window does not quit: Pomo keeps running in the tray
  // (mini timer + local server stay up) until Quit is chosen there.
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

/** Show the main window, recreating it if it was closed to the tray. */
function showMainWindow() {
  if (!serverBaseUrl) {
    return;
  }
  if (!mainWindow) {
    createMainWindow(serverBaseUrl);
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function trayIconPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "tray-icon.ico")
    : path.join(__dirname, "..", "assets", "pomo.ico");
}

function buildTrayMenu() {
  const miniVisible = Boolean(miniWindow && !miniWindow.isDestroyed() && miniWindow.isVisible());
  return Menu.buildFromTemplate([
    { label: "Show Pomo", click: () => showMainWindow() },
    {
      label: miniVisible ? "Hide mini timer" : "Show mini timer",
      click: () => {
        if (!miniWindow || miniWindow.isDestroyed()) {
          return;
        }
        if (miniWindow.isVisible()) {
          hideMini();
        } else {
          showMini();
        }
      },
    },
    { type: "separator" },
    { label: "Quit Pomo", click: () => app.quit() },
  ]);
}

function hideMini() {
  if (!miniWindow || miniWindow.isDestroyed()) {
    return;
  }
  miniWindow.hide();
  refreshTrayMenu();
}

function refreshTrayMenu() {
  if (tray) {
    tray.setContextMenu(buildTrayMenu());
  }
}

function createTray() {
  // The tray icon is a Windows/Linux affordance; the .ico asset is not a
  // usable macOS menu-bar image, and macOS keeps apps alive in the Dock.
  if (process.platform === "darwin") {
    return;
  }
  const icon = nativeImage.createFromPath(trayIconPath());
  if (icon.isEmpty()) {
    return;
  }
  tray = new Tray(icon.resize({ width: 16, height: 16, quality: "best" }));
  tray.setToolTip("Pomo");
  tray.on("click", () => showMainWindow());
  refreshTrayMenu();
}

function createMiniWindow(baseUrl) {
  const position = readMiniPosition();
  miniWindow = new BrowserWindow({
    width: 360,
    height: 210,
    x: position.x,
    y: position.y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    title: "Pomo mini timer",
    webPreferences: windowPreferences(true),
  });
  miniWindow.setAlwaysOnTop(true, "floating");
  if (process.platform === "darwin") {
    miniWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }
  miniWindow.loadURL(`${baseUrl}/mini-timer`);
  // Closing the mini window just hides it; it reappears on the next start.
  miniWindow.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      hideMini();
    }
  });
  miniWindow.on("move", scheduleSaveMiniPosition);
  miniWindow.on("closed", () => {
    miniWindow = null;
  });
}

function showMini() {
  if (!miniWindow) {
    return;
  }
  miniWindow.setAlwaysOnTop(true, "floating");
  miniWindow.showInactive();
  refreshTrayMenu();
}

const MINI_WINDOW_SIZES = {
  compact: { width: 300, height: 150 },
  standard: { width: 360, height: 210 },
  large: { width: 440, height: 260 },
};

let clickThroughEnabled = false;

function applyMiniSize(size) {
  const preset = MINI_WINDOW_SIZES[size];
  if (!miniWindow || !preset) {
    return;
  }
  const bounds = miniWindow.getBounds();
  const { workArea } = screen.getDisplayMatching(bounds);
  const x = Math.min(Math.max(bounds.x, workArea.x), workArea.x + workArea.width - preset.width);
  const y = Math.min(Math.max(bounds.y, workArea.y), workArea.y + workArea.height - preset.height);
  miniWindow.setBounds({ x, y, width: preset.width, height: preset.height });
  scheduleSaveMiniPosition();
}

function applyClickThrough(enabled) {
  clickThroughEnabled = Boolean(enabled);
  miniWindow?.setIgnoreMouseEvents(clickThroughEnabled, { forwardMove: true });
}

ipcMain.on("pomo:show-mini", showMini);
ipcMain.on("pomo:hide-mini", () => hideMini());
ipcMain.on("pomo:set-mini-size", (_event, size) => applyMiniSize(size));
ipcMain.on("pomo:set-click-through", (_event, enabled) => applyClickThrough(enabled));
ipcMain.on("pomo:focus-main", () => showMainWindow());

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => showMainWindow());

  app.whenReady().then(async () => {
    try {
      serverBaseUrl = await startServer();
      createMainWindow(serverBaseUrl);
      createMiniWindow(serverBaseUrl);
      createTray();
      // Escape hatch for click-through: works even when the mini window
      // ignores the mouse and neither window has focus. Renderers persist
      // the new value back to settings.
      globalShortcut.register("CommandOrControl+Alt+M", () => {
        const next = !clickThroughEnabled;
        applyClickThrough(next);
        for (const win of [mainWindow, miniWindow]) {
          win?.webContents.send("pomo:click-through-changed", next);
        }
      });
    } catch (error) {
      dialog.showErrorBox(
        "Pomo could not start",
        error instanceof Error ? error.message : String(error),
      );
      app.quit();
    }
  });

  app.on("before-quit", () => {
    quitting = true;
    if (tray) {
      tray.destroy();
      tray = null;
    }
    globalShortcut.unregisterAll();
    saveMiniPosition();
    if (serverChild && !serverChild.killed) {
      serverChild.kill();
    }
  });

  // Normally unreachable while the mini window exists (hidden in the tray);
  // kept as a safety net if both windows are ever destroyed.
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
