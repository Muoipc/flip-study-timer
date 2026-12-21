const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('widgetAPI', {
  platform: process.platform,
  getWindowState: () => ipcRenderer.invoke('window:get-state'),
  setAlwaysOnTop: (enabled) => ipcRenderer.invoke('window:set-always-on-top', enabled),
  setOpacity: (opacity) => ipcRenderer.invoke('window:set-opacity', opacity),
  snapTopRight: () => ipcRenderer.invoke('window:snap-top-right'),
  adjustCardCount: (count) => ipcRenderer.invoke('window:adjust-card-count', count),
  setPanelOpen: (isOpen, minW, minH) => ipcRenderer.invoke('window:set-panel-open', isOpen, minW, minH),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  close: () => ipcRenderer.invoke('window:close'),
  setPreventSleep: (active) => ipcRenderer.invoke('power:set-prevent-sleep', active),
  // Custom drag & 8-direction resize (eliminates Windows DWM corner artifact & hover flicker)
  dragStart: () => ipcRenderer.send('window:drag-start'),
  dragMove: () => ipcRenderer.send('window:drag-move'),
  dragEnd: () => ipcRenderer.send('window:drag-end'),
  resizeStart: (dir) => ipcRenderer.send('window:resize-start', dir),
  resizeMove: () => ipcRenderer.send('window:resize-move'),
  resizeEnd: () => ipcRenderer.send('window:resize-end'),
});
