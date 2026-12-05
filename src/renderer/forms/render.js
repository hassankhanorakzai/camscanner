// Renders filled A4 pages. Each paper is a recreated form (layouts.js) filled from the record.
// Shared by the desktop app and the phone app.
import { TEMPLATES } from './templates.js';

export function renderPage(key, record) {
  const page = document.createElement('div');
  page.className = 'page';
  page.dataset.paper = key;
  const body = document.createElement('div');
  body.innerHTML = TEMPLATES[key].html(record);
  page.append(body);
  return page;
}

/** Shrink values and labels that do not fit their line (call after the page is in the document). */
export function fitText(root) {
  for (const e of root.querySelectorAll('.fx .v, .fx .lu, .fx .le, .fx .line, .fx .tbl td')) {
    if (e.scrollWidth <= e.clientWidth + 1) continue;
    let size = parseFloat(getComputedStyle(e).fontSize);
    let guard = 0;
    while (e.scrollWidth > e.clientWidth + 1 && size > 6 && guard++ < 40) { size -= 0.5; e.style.fontSize = `${size}px`; }
  }
}

export async function renderPages(container, record, papers) {
  container.innerHTML = '';
  const pages = papers.filter((p) => TEMPLATES[p]).map((p) => renderPage(p, record));
  pages.forEach((p) => container.append(p));
  await document.fonts?.load('16px JNN', 'اردو').catch(() => {});
  await document.fonts?.ready;
  await Promise.all([...container.querySelectorAll('img')].map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
  fitText(container);
  return pages;
}
