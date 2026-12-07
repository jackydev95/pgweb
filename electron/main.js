'use strict';

const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { PgwebBackend } = require('./backend');
const { buildAppMenu } = require('./menu');

const WINDOW_STATE_FILE = 'window-state.json';

let backend = null;
let isQuitting = false;
let lastStatus = {
  state: 'loading',
  message: 'Launching local PostgreSQL browser backend...',
};
const windows = new Set();

function getWindowStatePath() {
  return path.join(app.getPath('userData'), WINDOW_STATE_FILE);
}

function loadWindowState() {
  const defaults = { width: 1280, height: 840 };
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf8');
    const parsed = JSON.parse(raw);
    if (
      typeof parsed.width === 'number' &&
      typeof parsed.height === 'number' &&
      parsed.width >= 400 &&
      parsed.height >= 300
    ) {
      return parsed;
    }
  } catch {
    // Use defaults when state file does not exist yet.
  }
  return defaults;
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const bounds = win.getBounds();
    const state = {
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      isMaximized: win.isMaximized(),
    };
    fs.writeFileSync(getWindowStatePath(), JSON.stringify(state, null, 2));
  } catch {
    // Ignore persistence errors.
  }
}

/**
 * Forward CLI arguments passed after "--" directly to the pgweb binary.
 */
function parseForwardedArgs() {
  const separatorIndex = process.argv.indexOf('--');
  if (separatorIndex === -1) {
    return [];
  }
  return process.argv.slice(separatorIndex + 1);
}

function resolveAppIcon() {
  const candidates = [
    path.join(__dirname, 'build', 'icon.png'),
    path.resolve(__dirname, '..', 'static', 'img', 'icon.png'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function broadcastStatus(payload) {
  lastStatus = payload;
  for (const win of windows) {
    if (!win.isDestroyed()) {
      win.webContents.send('pgweb:status', payload);
    }
  }
}

function isLocalBackendUrl(targetUrl) {
  if (!backend || !backend.url) return false;
  try {
    const parsedTarget = new URL(targetUrl);
    const parsedBackend = new URL(backend.url);
    return parsedTarget.origin === parsedBackend.origin;
  } catch {
    return false;
  }
}

function createWindow() {
  const state = loadWindowState();
  const win = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 800,
    minHeight: 560,
    title: 'Pgweb',
    icon: resolveAppIcon(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  windows.add(win);

  if (state.isMaximized) {
    win.maximize();
  }

  win.once('ready-to-show', () => {
    win.show();
  });

  let saveTimer = null;
  const scheduleSave = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveWindowState(win), 250);
  };
  win.on('resize', scheduleSave);
  win.on('move', scheduleSave);
  win.on('close', () => {
    clearTimeout(saveTimer);
    saveWindowState(win);
  });
  win.on('closed', () => {
    windows.delete(win);
  });

  // Open external links in the default OS browser while allowing local pgweb URLs.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocalBackendUrl(url)) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://') || isLocalBackendUrl(url)) {
      return;
    }
    event.preventDefault();
    shell.openExternal(url);
  });

  if (backend && backend.url) {
    win.loadURL(backend.url);
  } else {
    win.loadFile(path.join(__dirname, 'loading.html'));
  }

  return win;
}

async function startBackendAndLoadWindows() {
  broadcastStatus({
    state: 'loading',
    message: 'Starting local Pgweb backend...',
  });

  try {
    const url = await backend.start();
    for (const win of windows) {
      if (!win.isDestroyed()) {
        win.loadURL(url);
      }
    }
  } catch (err) {
    const errorPayload = {
      state: 'error',
      message: err.message,
      logs: backend.getLogs(),
    };
    lastStatus = errorPayload;
    for (const win of windows) {
      if (win.isDestroyed()) continue;
      if (!win.webContents.getURL().endsWith('loading.html')) {
        await win.loadFile(path.join(__dirname, 'loading.html'));
      }
      win.webContents.send('pgweb:status', errorPayload);
    }
  }
}

async function restartBackend() {
  if (!backend) return;
  for (const win of windows) {
    if (!win.isDestroyed()) {
      await win.loadFile(path.join(__dirname, 'loading.html'));
    }
  }
  await backend.stop();
  await startBackendAndLoadWindows();
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [existing] = Array.from(windows);
    if (existing) {
      if (existing.isMinimized()) existing.restore();
      existing.focus();
    } else {
      createWindow();
    }
  });

  app.whenReady().then(async () => {
    backend = new PgwebBackend({
      isPackaged: app.isPackaged,
      extraArgs: parseForwardedArgs(),
    });

    backend.on('unexpected-exit', async ({ code, signal, logs }) => {
      if (isQuitting) return;
      const payload = {
        state: 'error',
        message: `Pgweb backend stopped unexpectedly (code=${code}, signal=${signal}).`,
        logs,
      };
      lastStatus = payload;
      for (const win of windows) {
        if (win.isDestroyed()) continue;
        await win.loadFile(path.join(__dirname, 'loading.html'));
        win.webContents.send('pgweb:status', payload);
      }
    });

    ipcMain.handle('pgweb:retry-start', async () => {
      await startBackendAndLoadWindows();
    });

    ipcMain.handle('pgweb:get-status', () => {
      return lastStatus;
    });

    ipcMain.handle('pgweb:get-logs', () => {
      return backend ? backend.getLogs() : '';
    });

    buildAppMenu({
      createWindow,
      getBackendLogs: () => (backend ? backend.getLogs() : ''),
      restartBackend,
    });

    createWindow();
    await startBackendAndLoadWindows();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', async (event) => {
    if (isQuitting) return;
    isQuitting = true;
    if (backend && backend.process) {
      event.preventDefault();
      try {
        await backend.stop();
      } finally {
        app.exit(0);
      }
    }
  });
}
