'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

function listen(channel, cb) {
  const handler = (_e, data) => cb(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

const invoke = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('api', {
  pathForFile: (file) => webUtils.getPathForFile(file),
  getSettings: invoke('settings:get'),
  setSettings: invoke('settings:set'),
  takePending: invoke('app:takePending'),
  setWorking: invoke('app:working'),
  openSite: invoke('app:openSite'),
  updateCheck: invoke('update:check'),
  updateOpen: invoke('update:open'),
  inspect: invoke('path:inspect'),
  pickSources: invoke('dialog:source'),
  pickDest: invoke('dialog:dest'),
  scan: invoke('engine:scan'),
  clean: invoke('engine:clean'),
  zip: invoke('engine:zip'),
  zipCancel: invoke('engine:zipCancel'),
  usbPrepare: invoke('usb:prepare'),
  history: invoke('history:get'),
  historyRemove: invoke('history:remove'),
  unlock: invoke('achievement:unlock'),
  bumpStat: invoke('stats:bump'),
  saveBestGame: invoke('game:best'),
  reveal: invoke('shell:reveal'),
  share: invoke('shell:share'),
  finderStatus: invoke('finder:status'),
  finderInstall: invoke('finder:install'),
  finderUninstall: invoke('finder:uninstall'),
  s3Save: invoke('s3:save'),
  s3Test: invoke('s3:test'),
  s3Upload: invoke('s3:upload'),
  s3Cancel: invoke('s3:cancel'),
  s3Uploads: invoke('s3:uploads'),
  s3Delete: invoke('s3:delete'),
  s3Forget: invoke('s3:forget'),
  copyText: invoke('share:copy'),
  mailTo: invoke('share:mail'),
  shareText: invoke('share:text'),
  onS3Progress: (cb) => listen('s3:progress', cb),
  onUploadsChanged: (cb) => listen('s3:uploadsChanged', cb),
  onProgress: (cb) => listen('engine:progress', cb),
  onOpenPath: (cb) => listen('open-path', cb),
  onUsb: (cb) => listen('usb:show', cb),
  onShaken: (cb) => listen('monster:shaken', cb),
  onMenu: (name, cb) => listen('menu:' + name, cb),
  onFinderChanged: (cb) => listen('finder:changed', cb),
  onSettingsChanged: (cb) => listen('settings:changed', cb),
});
