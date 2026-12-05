// Renders filled A4 pages (background form + typed values). Shared by the desktop app and the phone app.
import { TEMPLATES } from './templates.js';

const PT = 25.4 / 72; // mm per point
const isUrdu = (s) => /[؀-ۿ]/.test(String(s));

function el(cls, style, text) {
  const e = document.createElement('div');
  e.className = cls;
  Object.assign(e.style, style);
  if (text != null) e.textContent = text;
  return e;
}

/** Place a single line of text with its baseline at y (mm) inside [x0, x1]. */
function textBox(text, { x0, x1, y, lang = 'en', size, align }) {
  const ur = lang === 'ur' || (lang === 'auto' && isUrdu(text));
  const pt = size || (ur ? 12 : 10.5);
  const mm = pt * PT;
  // the box is one font-size tall; the baseline sits at ~80% (Latin) / ~70% (Nastaliq) of it
  const top = y - mm * (ur ? 0.78 : 0.8);
  // Urdu starts at the right end of a line, right after its label: keep a small gap
  const right = ur && !align ? x1 - 2.5 : x1;
  const e = el(`f ${ur ? 'ur' : 'en'}`, {
    left: `${x0}mm`, width: `${right - x0}mm`, top: `${top}mm`, height: `${mm}mm`, fontSize: `${pt}pt`,
    textAlign: align || (ur ? 'right' : 'left'),
  }, text);
  return e;
}

export function renderPage(key, record) {
  const tpl = TEMPLATES[key];
  const page = el('page', {});
  page.dataset.paper = key;
  if (tpl.html) { // papers rebuilt as clean text (no background picture)
    const body = document.createElement('div');
    body.innerHTML = tpl.html(record);
    page.append(body);
    return page;
  }
  const bg = document.createElement('img');
  bg.className = 'bg';
  bg.src = new URL(tpl.bg, import.meta.url).href;
  bg.alt = '';
  page.append(bg);
  for (const f of tpl.fields) {
    if (f.t === 'text') {
      const v = String(f.v(record) ?? '').trim();
      if (v) page.append(textBox(v, f));
    } else if (f.t === 'cells') {
      const digits = String(f.v(record) || '').replace(/[^0-9A-Za-z]/g, '').split('');
      let k = 0;
      for (let i = 0; i < f.edges.length - 1 && k < digits.length; i++) {
        if (f.skip?.includes(i)) continue;
        page.append(el('f en cell', { left: `${f.edges[i]}mm`, width: `${f.edges[i + 1] - f.edges[i]}mm`, top: `${f.y0}mm`, height: `${f.y1 - f.y0}mm`, lineHeight: `${f.y1 - f.y0}mm`, fontSize: '11pt' }, digits[k++]));
      }
    } else if (f.t === 'check') {
      if (f.on(record)) page.append(el('f tick', { left: `${f.x}mm`, top: `${f.y - 0.3}mm`, width: '4.6mm', height: '4.6mm', lineHeight: '4.6mm' }, '✔'));
    } else if (f.t === 'rot') {
      const v = String(f.v(record) ?? '').trim();
      if (!v) continue;
      const len = f.y1 - f.y0;
      // a horizontal box of the strip's length, rotated -90° around its bottom-left corner
      page.append(el('f en rot', { left: `${f.x}mm`, top: `${f.y1}mm`, width: `${len}mm`, height: '4mm', fontSize: '8.5pt', lineHeight: '4mm' }, v));
    } else if (f.t === 'rows') {
      f.list(record).forEach((row, i) => {
        if (i >= f.ys.length) return;
        for (const c of f.cols) {
          const v = String(c.v(row) ?? '').trim();
          if (v) page.append(textBox(v, { ...c, y: f.ys[i], size: c.size || (c.lang === 'ur' ? 11.5 : 10) }));
        }
      });
    }
  }
  return page;
}

/** Shrink text that does not fit its line (call after the page is in the document). */
export function fitText(root) {
  for (const e of root.querySelectorAll('.f.en:not(.cell):not(.rot), .f.ur, .f.rot')) {
    let size = parseFloat(e.style.fontSize);
    let guard = 0;
    while (e.scrollWidth > e.clientWidth + 1 && size > 5 && guard++ < 30) { size -= 0.5; e.style.fontSize = `${size}pt`; }
  }
}

export async function renderPages(container, record, papers) {
  container.innerHTML = '';
  const pages = papers.filter((p) => TEMPLATES[p]).map((p) => renderPage(p, record));
  pages.forEach((p) => container.append(p));
  await document.fonts?.ready;
  await Promise.all([...container.querySelectorAll('img.bg')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
  fitText(container);
  return pages;
}
