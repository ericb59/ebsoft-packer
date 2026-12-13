'use strict';
/** Grignotin dans la barre des menus : menu rapide, dépôt de dossiers, animation quand il travaille. */
const path = require('path');
const { Tray, Menu, nativeImage } = require('electron');

const ICONS = path.join(__dirname, '..', 'assets', 'tray');

let tray = null;
let frames = null;
let anim = null;

function icon(name) {
  const img = nativeImage.createFromPath(path.join(ICONS, `${name}.png`));
  img.setTemplateImage(true);
  return img;
}

/**
 * ctx : { t, stats(), rankName(), history(), usbList(), onOpen(), onPick(), onReveal(p), onUsb(vol), onDrop(paths), onQuit() }
 */
async function build(ctx) {
  const t = ctx.t;
  const history = ctx.history();
  const usb = await ctx.usbList();
  const recent = history.length
    ? history.map((h) => ({ label: h.name, click: () => ctx.onReveal(h.path) }))
    : [{ label: t('trayRecentEmpty'), enabled: false }];
  const usbItems = usb.length
    ? usb.map((v) => ({ label: t('trayUsbClean', v.name), click: () => ctx.onUsb(v) }))
    : [{ label: t('trayUsbNone'), enabled: false }];
  return Menu.buildFromTemplate([
    { label: t('trayStats', ctx.stats().crumbs, ctx.rankName()), enabled: false },
    { type: 'separator' },
    { label: t('trayOpen'), click: ctx.onOpen },
    { label: t('open'), click: ctx.onPick },
    { label: t('trayRecent'), submenu: recent },
    { label: t('trayUsb'), submenu: usbItems },
    { type: 'separator' },
    { label: t('quit'), click: ctx.onQuit },
  ]);
}

function create(ctx) {
  if (tray) return tray;
  frames = [icon('trayTemplate'), icon('trayOpenTemplate')];
  tray = new Tray(frames[0]);
  tray.setToolTip(ctx.t('trayTooltip'));
  // Menu reconstruit à chaque ouverture : stats, paquets et clés toujours à jour.
  const show = async () => tray && tray.popUpContextMenu(await build(ctx));
  tray.on('click', show);
  tray.on('right-click', show);
  tray.on('drop-files', (_e, files) => ctx.onDrop(files));
  return tray;
}

function retitle(ctx) {
  if (tray) tray.setToolTip(ctx.t('trayTooltip'));
}

function setWorking(on) {
  if (!tray) return;
  clearInterval(anim);
  anim = null;
  if (on) {
    let i = 0;
    anim = setInterval(() => { if (tray) tray.setImage(frames[(i = 1 - i)]); }, 220);
  } else {
    tray.setImage(frames[0]);
  }
}

function destroy() {
  clearInterval(anim);
  anim = null;
  if (tray) tray.destroy();
  tray = null;
}

module.exports = { create, destroy, setWorking, retitle, build, exists: () => !!tray };
