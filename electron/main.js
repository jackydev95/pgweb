'use strict';

const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, ipcMain, screen, shell } = require('electron');
const { PgwebBackend } = require('./backend');
const { AIService } = require('./ai-service');
const { buildAppMenu } = require('./menu');

const WINDOW_STATE_FILE = 'window-state.json';
const DEFAULT_WINDOW_STATE = { width: 1280, height: 840 };

let backend = null;
let aiService = null;
let isQuitting = false;
let startupPromise = null;
let lastStatus = {
  state: 'loading',
  message: 'Launching local PostgreSQL engine...',
};
const windows = new Set();

function getWindowStatePath() {
  return path.join(app.getPath('userData'), WINDOW_STATE_FILE);
}

function isRectVisibleOnAnyDisplay(rect) {
  if (typeof rect.x !== 'number' || typeof rect.y !== 'number') {
    return false;
  }
  const displays = screen.getAllDisplays();
  return displays.some(({ workArea }) => {
    const overlapX = Math.min(rect.x + rect.width, workArea.x + workArea.width) - Math.max(rect.x, workArea.x);
    const overlapY = Math.min(rect.y + rect.height, workArea.y + workArea.height) - Math.max(rect.y, workArea.y);
    return overlapX >= 100 && overlapY >= 80;
  });
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf8');
    const parsed = JSON.parse(raw);
    if (
      typeof parsed.width === 'number' &&
      typeof parsed.height === 'number' &&
      parsed.width >= 600 &&
      parsed.height >= 450
    ) {
      const state = {
        width: parsed.width,
        height: parsed.height,
        isMaximized: Boolean(parsed.isMaximized),
      };
      if (isRectVisibleOnAnyDisplay(parsed)) {
        state.x = parsed.x;
        state.y = parsed.y;
      }
      return state;
    }
  } catch {
    // Use defaults when state file does not exist or cannot be parsed.
  }
  return { ...DEFAULT_WINDOW_STATE };
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const bounds = win.getNormalBounds();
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

function isTrustedAppFrame(frameUrl) {
  if (!frameUrl) return false;
  if (isLocalBackendUrl(frameUrl)) return true;
  try {
    const parsed = new URL(frameUrl);
    if (parsed.protocol === 'file:') {
      const loadingUrl = path.resolve(__dirname, 'loading.html');
      return path.resolve(decodeURIComponent(parsed.pathname)) === loadingUrl;
    }
  } catch {
    return false;
  }
  return false;
}

function assertTrustedSender(event) {
  const frameUrl = event && event.senderFrame ? event.senderFrame.url : '';
  if (!isTrustedAppFrame(frameUrl)) {
    throw new Error('Unauthorized IPC sender');
  }
}

function openSafeExternalUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      shell.openExternal(parsed.toString());
    }
  } catch {
    // Ignore malformed or unsupported URL schemes.
  }
}

function createWindow() {
  const state = loadWindowState();
  const win = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 960,
    minHeight: 600,
    title: 'Database Management AI',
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

  // Allow local backend popups (e.g. export downloads); open http/https externally.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isLocalBackendUrl(url)) {
      return { action: 'allow' };
    }
    openSafeExternalUrl(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (isTrustedAppFrame(url)) {
      return;
    }
    event.preventDefault();
    openSafeExternalUrl(url);
  });

  if (backend && backend.url) {
    win.loadURL(backend.url);
  } else {
    win.loadFile(path.join(__dirname, 'loading.html'));
  }

  return win;
}

async function startBackendAndLoadWindows() {
  if (startupPromise) {
    return startupPromise;
  }

  startupPromise = (async () => {
    broadcastStatus({
      state: 'loading',
      message: 'Starting local PostgreSQL engine...',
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
    } finally {
      startupPromise = null;
    }
  })();

  return startupPromise;
}

async function restartBackend() {
  if (!backend || startupPromise) return;
  for (const win of windows) {
    if (!win.isDestroyed()) {
      await win.loadFile(path.join(__dirname, 'loading.html'));
    }
  }
  await backend.stop();
  await startBackendAndLoadWindows();
}

function registerIpcHandlers() {
  ipcMain.handle('pgweb:retry-start', async (event) => {
    assertTrustedSender(event);
    await startBackendAndLoadWindows();
  });

  ipcMain.handle('pgweb:get-status', (event) => {
    assertTrustedSender(event);
    return lastStatus;
  });

  ipcMain.handle('pgweb:get-logs', (event) => {
    assertTrustedSender(event);
    return backend ? backend.getLogs() : '';
  });

  ipcMain.handle('ai:get-config', (event) => {
    assertTrustedSender(event);
    return aiService.getPublicConfig();
  });

  ipcMain.handle('ai:save-config', (event, config) => {
    assertTrustedSender(event);
    try {
      const updated = aiService.saveConfig(config || {});
      return { ok: true, config: updated };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('ai:test-connection', async (event, config) => {
    assertTrustedSender(event);
    try {
      return await aiService.testConnection(config);
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('ai:chat', async (event, payload) => {
    assertTrustedSender(event);
    try {
      const result = await aiService.chat(payload || {});
      return { ok: true, ...result };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('ai:complete-sql', async (event, payload) => {
    assertTrustedSender(event);
    try {
      const result = await aiService.completeSql(payload || {});
      return { ok: true, ...result };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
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
    aiService = new AIService(app.getPath('userData'));

    backend = new PgwebBackend({
      isPackaged: app.isPackaged,
      extraArgs: parseForwardedArgs(),
    });

    backend.on('unexpected-exit', async ({ code, signal, logs }) => {
      if (isQuitting) return;
      const payload = {
        state: 'error',
        message: `Backend stopped unexpectedly (code=${code}, signal=${signal}).`,
        logs,
      };
      lastStatus = payload;
      for (const win of windows) {
        if (win.isDestroyed()) continue;
        await win.loadFile(path.join(__dirname, 'loading.html'));
        win.webContents.send('pgweb:status', payload);
      }
    });

    registerIpcHandlers();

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

  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => {
      app.quit();
    });
  }
}
