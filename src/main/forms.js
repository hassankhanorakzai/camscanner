'use strict';
/**
 * Event forms on the PC: render filled forms (birth registration, Bayan Halfi, family composition…)
 * to page images for the library, and open a print preview that sends them to the printer.
 * The layout itself lives in src/renderer/forms (shared with the phone app).
 */
const { BrowserWindow, nativeImage } = require('electron');

const PRINT_URL = 'app://smartscan/forms/print.html';
const A4_PX = { width: 1240, height: 1754 }; // 150 dpi

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Returns one JPEG (Buffer) per paper. */
async function renderFormImages(record, papers) {
  if (!papers?.length) return [];
  const win = new BrowserWindow({
    show: false, width: A4_PX.width, height: A4_PX.height, useContentSize: true,
    webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  try {
    win.webContents.setFrameRate(10);
    await win.loadURL(`${PRINT_URL}?render=1`);
    const out = [];
    for (const paper of papers) {
      const n = await win.webContents.executeJavaScript(`window.renderForms(${JSON.stringify({ record, papers: [paper] })})`);
      if (!n) continue;
      out.push((await capturePageTiled(win)).toJPEG(88));
    }
    return out;
  } finally {
    win.destroy();
  }
}

/**
 * Windows can't be taller than the screen, so the A4 page is captured in horizontal strips
 * (shifting the page up between shots) and stitched back into one 1240 × 1754 image.
 */
async function capturePageTiled(win) {
  const [, viewH] = win.getContentSize();
  const tileH = Math.max(200, Math.min(A4_PX.height, viewH));
  const rows = [];
  for (let y = 0; y < A4_PX.height; y += tileH) {
    const h = Math.min(tileH, A4_PX.height - y);
    await win.webContents.executeJavaScript(`document.body.style.marginTop='-${y}px'`);
    await sleep(200); // let the offscreen frame paint
    let img = await win.webContents.capturePage({ x: 0, y: 0, width: A4_PX.width, height: h });
    const sz = img.getSize();
    if (sz.width !== A4_PX.width || sz.height !== h) img = img.resize({ width: A4_PX.width, height: h, quality: 'best' });
    rows.push(img.toBitmap());
  }
  await win.webContents.executeJavaScript("document.body.style.marginTop='0px'");
  return nativeImage.createFromBitmap(Buffer.concat(rows), { width: A4_PX.width, height: A4_PX.height });
}

/** Opens a preview window with the filled forms and shows the system print dialog. */
async function printForms({ record, papers, title }, parent) {
  const win = new BrowserWindow({
    width: 900, height: 1000, title: title || 'Print forms', parent: parent || undefined, autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await win.loadURL(PRINT_URL);
  const n = await win.webContents.executeJavaScript(`window.renderForms(${JSON.stringify({ record, papers, title })})`);
  if (n) {
    await sleep(300);
    win.webContents.print({ silent: false, printBackground: true, margins: { marginType: 'none' }, pageSize: 'A4' }, () => {});
  }
  return n;
}

module.exports = { renderFormImages, printForms };
