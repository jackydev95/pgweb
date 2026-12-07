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
  ai: {
    getConfig: () => ipcRenderer.invoke('ai:get-config'),
    saveConfig: (config) => ipcRenderer.invoke('ai:save-config', config),
    testConnection: (config) => ipcRenderer.invoke('ai:test-connection', config),
    chat: (payload) => ipcRenderer.invoke('ai:chat', payload),
    completeSql: (payload) => ipcRenderer.invoke('ai:complete-sql', payload),
  },
});
