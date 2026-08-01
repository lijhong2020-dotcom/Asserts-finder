const path = require("node:path");
const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  clipboard,
  globalShortcut,
  ipcMain,
  nativeImage,
  shell,
} = require("electron");

let mainWindow;
let tray;
let isQuitting = false;
let alwaysOnTop = false;

const rootDir = path.join(__dirname, "..");
const iconPath = path.join(rootDir, "assets", "telescope.svg");

function appIcon(size = 24) {
  const image = nativeImage.createFromPath(iconPath);
  return image.isEmpty() ? nativeImage.createEmpty() : image.resize({ width: size, height: size });
}

function updateTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: mainWindow?.isVisible() ? "Hide Asset Finder" : "Show Asset Finder",
        click: () => toggleWindow(),
      },
      {
        label: "Always on Top",
        type: "checkbox",
        checked: alwaysOnTop,
        click: () => setAlwaysOnTop(!alwaysOnTop),
      },
      { type: "separator" },
      {
        label: "Quit",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function showWindow() {
  if (!mainWindow) return;
  mainWindow.show();
  mainWindow.focus();
  updateTrayMenu();
}

function hideWindow() {
  if (!mainWindow) return;
  mainWindow.hide();
  updateTrayMenu();
}

function toggleWindow() {
  if (!mainWindow) return;
  if (mainWindow.isVisible()) hideWindow();
  else showWindow();
}

function setAlwaysOnTop(value) {
  alwaysOnTop = Boolean(value);
  if (mainWindow) mainWindow.setAlwaysOnTop(alwaysOnTop, "floating");
  updateTrayMenu();
  return alwaysOnTop;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 920,
    minHeight: 640,
    show: false,
    title: "Asset Finder",
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.loadFile(path.join(rootDir, "index.html"), { hash: "/icons" });
  mainWindow.once("ready-to-show", showWindow);

  mainWindow.on("close", (event) => {
    if (isQuitting) return;
    event.preventDefault();
    hideWindow();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

function createTray() {
  tray = new Tray(appIcon(18));
  tray.setToolTip("Asset Finder");
  tray.on("click", toggleWindow);
  updateTrayMenu();
}

function registerShortcuts() {
  globalShortcut.register("CommandOrControl+Alt+A", toggleWindow);
}

ipcMain.handle("clipboard:write-svg", (_event, svg) => {
  const text = String(svg || "");
  if (!text.trim()) throw new Error("No SVG content to copy.");
  clipboard.writeBuffer("image/svg+xml", Buffer.from(text, "utf8"));
  return true;
});

ipcMain.handle("clipboard:write-png", (_event, arrayBuffer) => {
  const image = nativeImage.createFromBuffer(Buffer.from(arrayBuffer));
  if (image.isEmpty()) throw new Error("No PNG content to copy.");
  clipboard.writeImage(image);
  return true;
});

ipcMain.handle("window:toggle-always-on-top", () => setAlwaysOnTop(!alwaysOnTop));

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", showWindow);

  app.whenReady().then(() => {
    createWindow();
    createTray();
    registerShortcuts();
  });

  app.on("before-quit", () => {
    isQuitting = true;
  });

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else showWindow();
  });
}
