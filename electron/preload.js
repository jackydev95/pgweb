'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pgwebDesktop', {
  platform: process.platform,
  retryStart: () => ipcRenderer.invoke('pgweb:retry-start'),
  getStatus: () => ipcRenderer.invoke('pgweb:get-status'),
  getLogs: () => ipcRenderer.invoke('pgweb:get-logs'),
  onStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('pgweb:status', listener);
    return () => ipcRenderer.removeListener('pgweb:status', listener);
  },
});
