'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { Menu, app, dialog, shell } = require('electron');

function ensureAndOpenDir(dirPath) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    shell.openPath(dirPath);
  } catch (err) {
    dialog.showErrorBox('Unable to open folder', err.message);
  }
}

function buildAppMenu({ createWindow, getBackendLogs, restartBackend }) {
  const isMac = process.platform === 'darwin';
  const pgwebConfigDir = path.join(os.homedir(), '.pgweb');

  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Window',
          accelerator: 'CmdOrCtrl+N',
          click: () => createWindow(),
        },
        { type: 'separator' },
        {
          label: 'Open Bookmarks Folder',
          click: () => ensureAndOpenDir(path.join(pgwebConfigDir, 'bookmarks')),
        },
        {
          label: 'Open Local Queries Folder',
          click: () => ensureAndOpenDir(path.join(pgwebConfigDir, 'queries')),
        },
        { type: 'separator' },
        {
          label: 'Restart Backend Server',
          click: () => restartBackend(),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        ...(isMac
          ? [
              { role: 'pasteAndMatchStyle' },
              { role: 'delete' },
              { role: 'selectAll' },
            ]
          : [{ role: 'delete' }, { type: 'separator' }, { role: 'selectAll' }]),
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac
          ? [
              { type: 'separator' },
              { role: 'front' },
              { type: 'separator' },
              { role: 'window' },
            ]
          : [{ role: 'close' }]),
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'View Backend Logs',
          click: () => {
            const logs = getBackendLogs() || 'No backend logs captured yet.';
            dialog.showMessageBox({
              type: 'info',
              title: 'Database Management AI — Backend Logs',
              message: 'Recent Local PostgreSQL Engine Output',
              detail: logs.slice(-4000),
              buttons: ['OK'],
            });
          },
        },
        { type: 'separator' },
        {
          label: 'Database Management AI on GitHub',
          click: () => shell.openExternal('https://github.com/jackydev95/pgweb'),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

module.exports = { buildAppMenu };
