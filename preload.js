const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('minibit', {
  setInteractive: on => ipcRenderer.send('mb:interactive', !!on),
  settings: s => ipcRenderer.send('mb:settings', s),
  backup: (json, day) => ipcRenderer.send('mb:backup', json, day),
  openBackups: () => ipcRenderer.send('mb:open-backups'),
  onCommand: fn => ipcRenderer.on('mb:command', (_e, cmd) => fn(cmd)),
  getWallpaper: () => ipcRenderer.invoke('mb:get-wallpaper'),
  onWallpaper: fn => ipcRenderer.on('mb:wallpaper', (_e, w) => fn(w))
});
