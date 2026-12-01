import { h, icon, toast } from '../ui.js';
import { api, fileUrl } from '../core.js';

// CNIC printing: the A4 card-sheet tool, fed with scans straight from the library.
export default async function cnic(view, _params, query) {
  view.className = 'flush';
  const frame = h('iframe', { src: 'tools/cnic-print.html', title: 'CNIC print', style: { border: '0', width: '100%', flex: '1', display: 'block', background: '#fff' } });
  const colSel = h('select', { class: 'input', style: { width: '220px' } }, h('option', { value: '' }, 'Choose person…'));
  const docSel = h('select', { class: 'input', style: { width: '260px' }, disabled: true }, h('option', { value: '' }, 'All their scans'));
  const add = h('button', { class: 'btn primary', disabled: true }, icon('plus'), 'Put on sheet');
  const bar = h('div', { class: 'row', style: { padding: '10px 16px', borderBottom: '1px solid var(--border)', background: 'var(--panel)', flexWrap: 'wrap' } },
    h('b', {}, 'CNIC Print'), h('span', { class: 'muted small' }, 'Add scans from your library, or use Upload / Camera in the sheet below.'), h('div', { class: 'spacer' }),
    colSel, docSel, add);
  view.append(h('div', { style: { display: 'flex', flexDirection: 'column', height: '100%' } }, bar, frame));

  let ready = false;
  const readyWaiters = [];
  const onMsg = (e) => {
    if (e.source !== frame.contentWindow) return;
    if (e.data?.type === 'smartscan-cnic-ready') { ready = true; readyWaiters.splice(0).forEach((f) => f()); }
    if (e.data?.type === 'smartscan-cards-placed') toast(e.data.placed ? `${e.data.placed} card(s) placed on the sheet` : 'No empty slot left', e.data.placed ? 'success' : 'info');
  };
  window.addEventListener('message', onMsg);
  const whenReady = () => (ready ? Promise.resolve() : new Promise((r) => readyWaiters.push(r)));

  const cols = await api('collections:list', {});
  cols.forEach((c) => colSel.append(h('option', { value: c.id }, `${c.name} (${c.pageCount})`)));
  async function loadDocs() {
    docSel.innerHTML = '';
    docSel.append(h('option', { value: '' }, 'All their scans'));
    add.disabled = !colSel.value;
    docSel.disabled = !colSel.value;
    if (!colSel.value) return;
    for (const d of await api('documents:list', { collectionId: Number(colSel.value), sort: 'created' })) docSel.append(h('option', { value: d.id }, `${d.title} (${d.pageCount} p.)`));
  }
  colSel.addEventListener('change', loadDocs);

  async function send(pages) {
    if (!pages.length) { toast('No scanned pages to place', 'info'); return; }
    await whenReady();
    const images = [];
    for (const p of pages) {
      const r = await fetch(fileUrl('page', p.pageId, p.version));
      if (r.ok) images.push({ bytes: await r.arrayBuffer(), name: `${p.title}.jpg`, type: 'image/jpeg' });
    }
    frame.contentWindow.postMessage({ type: 'smartscan-cards', images }, location.origin);
  }
  async function pagesFor(colId, docId) {
    if (docId) { const d = await api('documents:get', Number(docId)); return d.pages.filter((p) => p.status === 'ok').map((p) => ({ pageId: p.id, version: p.version, title: d.title })); }
    return api('collections:pageImages', Number(colId));
  }
  add.addEventListener('click', async () => {
    add.disabled = true;
    try { await send(await pagesFor(colSel.value, docSel.value)); } catch (e) { toast(e.message, 'error'); } finally { add.disabled = false; }
  });

  // opened from a document or person ("Print CNIC")
  try {
    if (query.doc) {
      const d = await api('documents:get', Number(query.doc));
      colSel.value = String(d.collectionId); await loadDocs(); docSel.value = String(d.id);
      send(await pagesFor(d.collectionId, d.id));
    } else if (query.collection) {
      colSel.value = String(query.collection); await loadDocs();
      send(await pagesFor(query.collection));
    }
  } catch (e) { toast(e.message, 'error'); }
  return () => window.removeEventListener('message', onMsg);
}
