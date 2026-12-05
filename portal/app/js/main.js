// SmartScan phone web app. Shares ui.js / scan/editor.js / scan/cv.js / cv-worker with the desktop app.
import { h, icon, fmt, toast, modal, confirmDialog, promptDialog, menu } from './ui.js';
import { api, auth, store } from './net.js';
import * as S from './sync.js';
import { openEditor, defaultParams } from './scan/editor.js';
import { detect, processPage, processPreview, warmup } from './scan/cv.js';
import { birthForm, addressDialog, EVENT_KINDS, urduToggle } from './forms/event-form.js';

// ---------------------------------------------------------------- "Install app" prompt (Android: real install; iPhone: instructions)
let installEvent = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installSnoozed = () => Date.now() < Number(localStorage.getItem('ss.installSnooze') || 0);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; showInstallBanner(); });
window.addEventListener('appinstalled', () => { installEvent = null; document.getElementById('installBanner')?.remove(); localStorage.setItem('ss.installSnooze', String(Date.now() + 3650 * 864e5)); });
function showInstallBanner() {
  if (isStandalone() || installSnoozed() || document.getElementById('installBanner')) return;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !installEvent;
  if (!installEvent && !ios) return;
  const close = () => { banner.remove(); localStorage.setItem('ss.installSnooze', String(Date.now() + 3 * 864e5)); };
  const banner = h('div', { class: 'install-banner', id: 'installBanner' },
    h('img', { src: 'icon-192.png', alt: '' }),
    h('div', { class: 'grow' }, h('b', {}, 'Install SmartScan'),
      h('div', { class: 'small' }, ios ? 'Tap the Share button ⬆, then “Add to Home Screen”.' : 'Opens like an app from your home screen and works offline.')),
    ios ? null : h('button', { class: 'btn primary', id: 'installBtn', onclick: async () => {
      const ev = installEvent; if (!ev) return;
      ev.prompt();
      const choice = await ev.userChoice.catch(() => null);
      installEvent = null;
      banner.remove();
      if (choice?.outcome !== 'accepted') localStorage.setItem('ss.installSnooze', String(Date.now() + 3 * 864e5));
    } }, 'Install'),
    h('button', { class: 'btn ghost icon sm', title: 'Not now', onclick: close }, icon('x')));
  document.body.append(banner);
}
if (/iPhone|iPad|iPod/.test(navigator.userAgent)) setTimeout(showInstallBanner, 1500);

const $app = document.getElementById('app');
// append ignoring null/false (conditional content)
let renderTarget = null; // screens are built off-screen, then swapped in (no flicker)
const put = (...xs) => (renderTarget || main).append(...xs.flat(Infinity).filter((x) => x != null && x !== false));
let cleanup = null;

// ---------------------------------------------------------------- boot & pairing
async function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const frag = new URLSearchParams(location.hash.slice(1));
  if (frag.get('p') && frag.get('k')) {
    const pair = { code: frag.get('p'), key: frag.get('k') };
    history.replaceState(null, '', location.pathname); // remove the key from the address bar/history
    return pairScreen(pair);
  }
  if (!auth.get()) return notPaired();
  await S.loadCached();
  document.body.append(camInput, galInput);
  S.onChange((what) => {
    if (what === 'unpaired') { toast('This phone was removed from the office PC.', 'error', 6000); auth.clear(); notPaired(); return; }
    if (what === 'catalog') people.prune();
    renderBar();
    if (what === 'catalog' || what === 'offline' || what === 'outbox') { clearTimeout(softTimer); softTimer = setTimeout(() => route(true), what === 'outbox' ? 700 : 50); }
  });
  window.addEventListener('hashchange', () => route());
  if (!location.hash) location.hash = '#/home';
  route();
  S.refresh();
  setInterval(() => { if (document.visibilityState === 'visible') S.refresh(); }, 10000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') S.refresh(); });
}

function pairScreen(pair) {
  const isIOS = /iPhone|iPad/.test(navigator.userAgent);
  const name = h('input', { class: 'input', value: isIOS ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android phone' : 'Phone', maxlength: 60 });
  const btn = h('button', { class: 'btn primary lg block' }, 'Connect this phone');
  const err = h('div', { class: 'banner err hidden' });
  btn.addEventListener('click', async () => {
    btn.disabled = true; err.classList.add('hidden');
    try {
      const r = await api('device.pair', { code: pair.code, label: name.value.trim() || 'Phone' }, { token: null });
      auth.set({ token: r.token, deviceId: r.deviceId, key: pair.key, libraryId: r.libraryId, label: r.libraryLabel, deviceName: name.value.trim() });
      location.hash = '#/home';
      location.reload();
    } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); btn.disabled = false; }
  });
  $app.innerHTML = '';
  $app.append(h('div', { class: 'center-screen' }, h('div', { class: 'logo big' }, icon('scan')), h('h1', {}, 'SmartScan'),
    h('p', { class: 'muted' }, 'Connect this phone to your office PC. Documents are end-to-end encrypted — the website cannot read them.'),
    err, h('label', { class: 'field' }, 'Name this phone', name), btn));
}

function notPaired() {
  $app.innerHTML = '';
  $app.append(h('div', { class: 'center-screen' }, h('div', { class: 'logo big' }, icon('scan')), h('h1', {}, 'SmartScan'),
    h('p', {}, 'This phone is not connected yet.'),
    h('ol', { class: 'muted', style: { textAlign: 'left' } }, h('li', {}, 'On the office PC open SmartScan → Phone & Web.'), h('li', {}, 'Click “Connect a phone”.'), h('li', {}, 'Scan the QR code with this phone’s camera.'))));
}

// ---------------------------------------------------------------- shell
const bar = h('header', { class: 'mbar' });
const main = h('main', { class: 'mmain' });
const nav = h('nav', { class: 'mnav' });
function shell() {
  if (!$app.contains(main)) { $app.innerHTML = ''; $app.append(bar, main, nav); }
  renderBar(); renderNav();
}
function renderBar() {
  const a = auth.get();
  if (!a) return;
  const st = S.state;
  const dot = !st.online ? ['off', 'Offline'] : st.pcOnline ? ['on', 'PC online'] : ['warn', 'PC is off'];
  bar.innerHTML = '';
  bar.append(h('div', { class: 'logo' }, icon('scan')), h('div', { class: 'grow' }, h('b', {}, st.catalog?.library || a.label || 'SmartScan'), h('div', { class: 'small muted' }, st.catalog ? `${st.catalog.owner}` : 'Loading…')),
    h('span', { class: `pill ${dot[0]}`, title: st.error || '' }, h('i'), dot[1]));
}
function renderNav() {
  const cur = location.hash.split('/')[1] || 'home';
  nav.innerHTML = '';
  for (const [id, label, ic] of [['home', 'Library', 'users'], ['scan', 'Scan', 'camera'], ['forms', 'Forms', 'file'], ['outbox', 'Sent', 'upload'], ['settings', 'More', 'settings']]) {
    nav.append(h('a', { href: `#/${id}`, class: cur === id ? 'on' : '' }, icon(ic), h('span', {}, label)));
  }
}

let routeToken = null;
let softTimer = null;
async function route(soft = false) {
  if (!auth.get()) return;
  shell();
  const [, name = 'home', id, extra] = location.hash.split('/');
  // never re-render the scanner or a form being filled in under the user's fingers
  if (soft && (name === 'capture' || (name === 'forms' && (id === 'new' || id === 'edit')))) return;
  const keepScroll = soft ? document.scrollingElement.scrollTop : 0;
  const token = (routeToken = {});
  const box = document.createElement('div');
  renderTarget = box;
  const views = { home, person, doc, scan: scanPick, capture, outbox, settings, cnic: cnicView, forms: formsView };
  let undo = null;
  try { undo = (await (views[name] || home)(id, extra)) || null; } catch (e) { box.append(h('div', { class: 'banner err' }, e.message)); }
  if (token !== routeToken) { undo?.(); return; } // a newer navigation won
  renderTarget = null;
  cleanup?.(); cleanup = undo;
  main.replaceChildren(box);
  if (soft) document.scrollingElement.scrollTop = keepScroll; else window.scrollTo(0, 0);
}

function thumbImg(page) {
  const img = h('img', { alt: '', loading: 'lazy' });
  if (page) S.thumbUrl(page.id, page.v).then((u) => { if (u) img.src = u; }).catch(() => {});
  return h('div', { class: 'mthumb' }, img);
}
function needCatalog() {
  if (S.state.catalog) return false;
  put(h('div', { class: 'empty' }, h('span', { class: 'spinner' }), h('p', {}, S.state.error || 'Loading your library…')));
  return true;
}

// ---------------------------------------------------------------- library
let search = '';
async function home() {
  if (needCatalog()) return;
  const cat = S.state.catalog;
  const q = h('input', { class: 'input', placeholder: 'Search people or documents', value: search, type: 'search' });
  const list = h('div', { class: 'mlist' });
  const draw = () => {
    const s = search.trim().toLowerCase();
    list.innerHTML = '';
    if (s) {
      const docs = cat.documents.filter((d) => [d.title, d.docType, ...(d.tags || []), S.findCol(d.collectionId)?.name].join(' ').toLowerCase().includes(s));
      if (!docs.length) list.append(h('div', { class: 'empty' }, 'No matches'));
      docs.slice(0, 80).forEach((d) => list.append(docRow(d, true)));
      return;
    }
    const cols = [...cat.collections].sort((a, b) => a.name.localeCompare(b.name));
    for (const p of people.all()) list.append(h('a', { class: 'mrow', href: `#/person/${p.key}` }, h('span', { class: 'avatar' }, fmt.initials(p.name)), h('div', { class: 'grow' }, h('b', {}, p.name), h('div', { class: 'small muted' }, 'New · waiting for office PC')), icon('chevR')));
    if (!cols.length && !people.all().length) list.append(h('div', { class: 'empty' }, h('p', {}, 'No people yet. Tap “New person” to start.')));
    for (const c of cols) {
      const docs = cat.documents.filter((d) => d.collectionId === c.id);
      const cover = docs.find((d) => d.pages.length)?.pages[0];
      list.append(h('a', { class: 'mrow', href: `#/person/${c.id}` }, thumbImg(cover), h('div', { class: 'grow' }, h('b', {}, c.name), h('div', { class: 'small muted' }, `${fmt.plural(docs.length, 'document')}${S.offline.get().people.includes(c.id) ? ' · offline' : ''}`)), icon('chevR')));
    }
  };
  q.addEventListener('input', () => { search = q.value; draw(); });
  people.prune();
  put(h('div', { class: 'mpad col' }, q, h('div', { class: 'row' },
      h('button', { class: 'btn lg grow', id: 'newPerson', onclick: newPerson }, icon('plus'), 'New person'),
      h('button', { class: 'btn primary lg grow', onclick: () => { location.hash = '#/scan'; } }, icon('camera'), 'Scan'))),
    h('h3', { class: 'msec' }, search ? 'Results' : 'People & collections'), list);
  draw();
}

function docRow(d, showPerson) {
  return h('a', { class: 'mrow', href: `#/doc/${d.id}` }, thumbImg(d.pages[0]), h('div', { class: 'grow' }, h('b', {}, d.title),
    h('div', { class: 'small muted' }, [showPerson ? S.findCol(d.collectionId)?.name : null, d.docType, fmt.plural(d.pages.length, 'page')].filter(Boolean).join(' · ')),
    S.offline.isDoc(d) ? h('span', { class: 'badge jpg' }, 'Offline') : null), icon('chevR'));
}

async function person(id) {
  if (needCatalog()) return;
  let c = S.findCol(id);
  let pending = null;
  if (!c) {
    pending = people.find(id);
    const real = pending && colByName(pending.name);
    if (real) { people.prune(); location.replace(`#/person/${real.id}`); return; }
    if (!pending) { put(h('div', { class: 'empty' }, 'Not found (it may have been deleted on the PC).')); return; }
  }
  const name = c ? c.name : pending.name;
  const target = c ? { colId: c.id, colName: c.name } : { key: pending.key, colName: pending.name };
  const docs = c ? S.state.catalog.documents.filter((d) => d.collectionId === c.id).sort((a, b) => b.createdAt - a.createdAt) : [];
  const waiting = await pendingFor(c?.id, name);
  const off = c && S.offline.get().people.includes(c.id);
  const more = h('button', { class: 'btn icon' }, icon('more'));
  more.addEventListener('click', () => menu(more, [
    { label: 'Import from gallery', icon: 'image', onClick: () => startScan(target, true) },
    c ? { label: off ? 'Stop keeping offline' : 'Keep all offline', icon: 'download', onClick: () => S.offline.togglePerson(c.id) } : null,
  ]));
  put(
    h('div', { class: 'mhead' }, h('a', { href: '#/home', class: 'btn ghost icon' }, icon('chevL')), h('div', { class: 'grow' }, h('h2', {}, name),
      h('div', { class: 'small muted' }, pending ? 'New · waiting for office PC' : `${fmt.plural(docs.length, 'document')}${off ? ' · offline' : ''}`)), more),
    c && docs.length ? h('div', { class: 'mpad row wrap' },
      h('button', { class: 'btn', id: 'personPdf', onclick: (e) => openPdfFile({ kind: 'colpdf', ref: c.id, version: `${c.updatedAt}-${c.pageCount}`, title: c.name }, e.currentTarget) }, icon('file'), 'PDF (all)'),
      h('button', { class: 'btn', onclick: (e) => openPdfFile({ kind: 'colpdf', ref: c.id, version: `${c.updatedAt}-${c.pageCount}`, title: c.name }, e.currentTarget, true) }, icon('share'), 'Share'),
      h('button', { class: 'btn', onclick: () => { location.hash = `#/cnic/c${c.id}`; } }, icon('printer'), 'Print CNIC')) : null,
    c?.notes ? h('p', { class: 'mpad-x muted small' }, c.notes) : null,
    h('div', { class: 'mlist' }, waiting.map(pendingRow), docs.map((d) => docRow(d)),
      !docs.length && !waiting.length ? h('div', { class: 'empty' }, h('p', {}, 'No documents yet.'), h('p', { class: 'small' }, 'Tap Scan, take a photo, crop, Done — then scan the next one.')) : null),
    h('button', { class: 'fab', id: 'scanFab', onclick: () => startScan(target) }, icon('camera'), 'Scan'));
}

async function doc(id) {
  if (needCatalog()) return;
  const d = S.findDoc(id);
  if (!d) { put(h('div', { class: 'empty' }, 'Not found (it may have been deleted on the PC).')); return; }
  const c = S.findCol(d.collectionId);
  const status = h('div', { class: 'small muted mpad-x' });
  const ready = await S.offlineReady(d);
  status.textContent = ready ? 'PDF saved on this phone (works offline).' : S.state.pcOnline ? 'PDF will be fetched from the PC when you open it.' : 'PC is off — files that are not saved offline can’t be opened right now.';
  const more = h('button', { class: 'btn icon' }, icon('more'));
  more.addEventListener('click', () => menu(more, [
    { label: 'Rename', icon: 'edit', onClick: async () => { const t = await promptDialog('Rename document', 'Title', d.title); if (t && t !== d.title) { await S.ops.update(d, { title: t }); toast('Sent to PC', 'success'); } } },
    { label: 'Notes', icon: 'file', onClick: () => notesDialog(d) },
    { label: 'Add tag', icon: 'tag', onClick: async () => { const t = await promptDialog('Add tag', 'Tag', ''); if (t) { await S.ops.update(d, { tags: [...(d.tags || []), t] }); toast('Sent to PC', 'success'); } } },
    '-',
    { label: 'Move to Trash (on PC)', icon: 'trash', danger: true, onClick: async () => { if (await confirmDialog(`Delete “${d.title}”?`, 'It is moved to the Trash on the office PC and can be restored there.', { okLabel: 'Delete', danger: true })) { await S.ops.remove(d); toast('Sent to PC', 'success'); location.hash = `#/person/${d.collectionId}`; } } },
  ]));
  const grid = h('div', { class: 'mgrid' }, d.pages.map((p, i) => { const t = thumbImg(p); t.append(h('span', { class: 'n' }, i + 1)); t.addEventListener('click', () => viewPage(d, i)); return t; }));
  put(
    h('div', { class: 'mhead' }, h('a', { href: `#/person/${d.collectionId}`, class: 'btn ghost icon' }, icon('chevL')), h('div', { class: 'grow' }, h('h2', {}, d.title), h('div', { class: 'small muted' }, `${c?.name || ''} · ${d.docType} · ${fmt.plural(d.pages.length, 'page')}`)), more),
    h('div', { class: 'mpad row wrap' },
      h('button', { class: 'btn primary', disabled: !d.pages.length, onclick: (e) => openPdf(d, e.currentTarget) }, icon('file'), 'Open PDF'),
      h('button', { class: 'btn', disabled: !d.pages.length, onclick: (e) => openPdf(d, e.currentTarget, true) }, icon('share'), 'Share'),
      h('button', { class: `btn ${S.offline.isDoc(d) ? 'active' : ''}`, onclick: () => S.offline.toggleDoc(d.id) }, icon('download'), S.offline.isDoc(d) ? 'Offline ✓' : 'Keep offline'),
      h('button', { class: 'btn', onclick: () => startScan({ docId: d.id, docTitle: d.title, colId: d.collectionId, colName: c?.name || '' }) }, icon('plus'), 'Add pages'),
      h('button', { class: 'btn', disabled: !d.pages.length, onclick: () => { location.hash = `#/cnic/d${d.id}`; } }, icon('printer'), 'Print CNIC')),
    status,
    (d.tags || []).length ? h('div', { class: 'mpad-x badges' }, d.tags.map((t) => h('span', { class: 'badge tag' }, t))) : null,
    d.notes ? h('p', { class: 'mpad-x small' }, d.notes) : null,
    grid);
}

function notesDialog(d) {
  const t = h('textarea', { class: 'input', rows: 5, value: d.notes || '' });
  modal({ title: 'Notes', body: t, actions: [{ label: 'Cancel' }, { label: 'Save', primary: true, onClick: async () => { await S.ops.update(d, { notes: t.value }); toast('Sent to PC', 'success'); } }] });
}

function waitText(ms) { return S.state.pcOnline ? `Waiting for the office PC… ${Math.round(ms / 1000)}s` : 'The office PC seems to be off. Keep this open, or try later.'; }

const openPdf = (d, btn, share = false) => openPdfFile({ kind: 'pdf', ref: d.id, version: d.updatedAt, title: d.title }, btn, share);
async function openPdfFile(f, btn, share = false) {
  const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
  const ac = new AbortController();
  const m = modal({ title: 'Getting PDF', body: h('div', { class: 'col center' }, h('span', { class: 'spinner' }), h('div', { class: 'muted small', id: 'waitMsg' }, 'Contacting the office PC…')), actions: [{ label: 'Cancel', onClick: () => ac.abort() }] });
  const d = { title: f.title };
  try {
    const blob = await S.getFile(f.kind, f.ref, f.version, { signal: ac.signal, onWait: (ms) => { const w = document.getElementById('waitMsg'); if (w) w.textContent = waitText(ms); } });
    m.close();
    const file = new File([blob], `${d.title.replace(/[^\w\- ]+/g, '_')}.pdf`, { type: 'application/pdf' });
    if (share && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: d.title }).catch(() => {}); return; }
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: file.name, target: '_blank' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) { m.close(); if (e.message !== 'Cancelled') toast(e.message, 'error', 6000); } finally { btn.disabled = false; btn.innerHTML = old; }
}

async function viewPage(d, i) {
  const p = d.pages[i];
  const img = h('img', { alt: '' });
  const msg = h('div', { class: 'muted small center' });
  const box = h('div', { class: 'mviewer' }, img, msg);
  const m = modal({ title: `${d.title} – page ${i + 1}/${d.pages.length}`, size: 'full', body: box, actions: [
    { label: '‹ Prev', onClick: () => { m.close(); if (i > 0) viewPage(d, i - 1); } },
    { label: 'Next ›', onClick: () => { m.close(); if (i < d.pages.length - 1) viewPage(d, i + 1); } },
    { label: 'Close', primary: true }] });
  S.thumbUrl(p.id, p.v).then((u) => { if (u && !img.dataset.full) img.src = u; });
  const ac = new AbortController();
  try {
    msg.textContent = 'Loading full quality…';
    const blob = await S.getFile('page', p.id, p.v, { signal: ac.signal, onWait: (ms) => { msg.textContent = waitText(ms); } });
    img.dataset.full = '1'; img.src = URL.createObjectURL(blob); msg.textContent = '';
  } catch (e) { msg.textContent = `Showing preview only — ${e.message}`; }
}

// ---------------------------------------------------------------- people created on the phone (until the PC confirms)
const people = {
  raw() { try { return JSON.parse(localStorage.getItem('ss.people') || '[]'); } catch { return []; } },
  all() { return people.raw().filter((p) => !p.resolved); },
  save(list) { localStorage.setItem('ss.people', JSON.stringify(list)); },
  add(name) { const p = { key: `p${Date.now().toString(36)}`, name, created: Date.now() }; people.save([...people.raw(), p]); return p; },
  find(key) { return people.raw().find((p) => p.key === key); },
  /** mark names the PC already has as resolved (kept so old links still redirect) */
  prune() {
    const cat = S.state.catalog; if (!cat) return;
    const known = new Set(cat.collections.map((c) => c.name.toLowerCase()));
    let changed = false;
    const list = people.raw().map((p) => { if (!p.resolved && known.has(p.name.toLowerCase())) { changed = true; return { ...p, resolved: true }; } return p; })
      .filter((p) => !p.resolved || Date.now() - p.created < 30 * 864e5);
    if (changed) people.save(list);
  },
};
const colByName = (name) => S.state.catalog?.collections.find((c) => c.name.toLowerCase() === String(name).toLowerCase());

async function newPerson() {
  const name = (await promptDialog('New person', 'Name', '', { placeholder: 'e.g. Muhammad Ali', okLabel: 'Create' }))?.trim();
  if (!name) return;
  const existing = colByName(name) || people.all().find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (existing) { location.hash = `#/person/${existing.id ?? existing.key}`; return; }
  const p = people.add(name);
  S.queue({ kind: 'collection', title: `New person “${name}”`, meta: { op: 'collection', name, kind: 'person' }, pages: [] });
  location.hash = `#/person/${p.key}`;
}

// ---------------------------------------------------------------- capture session (CamScanner-style)
// target: { colId?, colName, docId?, docTitle? }
const camInput = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
const galInput = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'hidden' });
let session = null;
let lastTarget = null;

/** Must be called directly from a tap (browsers only open the camera on a user gesture). */
function startScan(target, fromGallery = false) {
  warmup().catch(() => {});
  session = { target, pages: [], busy: 0 };
  lastTarget = target;
  (fromGallery ? galInput : camInput).click();
}
function addPhoto(fromGallery = false) { (fromGallery ? galInput : camInput).click(); }

async function onPhotos(files) {
  if (!session) return;
  const imgs = [...files].filter((f) => /^image\//.test(f.type));
  if (!imgs.length) return;
  if (!location.hash.startsWith('#/capture')) location.hash = '#/capture';
  const filter = localStorage.getItem('ss.filter') || 'enhance';
  let first = -1;
  for (const f of imgs) {
    const p = { blob: f, params: defaultParams(filter), preview: null, busy: true };
    session.pages.push(p);
    if (first < 0) first = session.pages.length - 1;
    session.busy++; renderCapture();
    try {
      const det = await detect(await createImageBitmap(f));
      if (det && det.confidence > 0.3) p.params.quad = det.quad;
      await refreshPreview(p);
    } catch (e) { toast(`Could not read photo: ${e.message}`, 'error'); session.pages.splice(session.pages.indexOf(p), 1); }
    p.busy = false; session.busy--; renderCapture();
  }
  // straight into crop & filter for the new photo, like CamScanner
  if (session.pages.length) editPage(Math.min(first, session.pages.length - 1));
}
camInput.addEventListener('change', () => { const f = [...camInput.files]; camInput.value = ''; onPhotos(f); });
galInput.addEventListener('change', () => { const f = [...galInput.files]; galInput.value = ''; onPhotos(f); });

async function refreshPreview(p) { const r = await processPreview(p.blob, p.params, 500); if (p.preview) URL.revokeObjectURL(p.preview); p.preview = r.url; }

async function editPage(i) {
  if (!session) return;
  const res = await openEditor(session.pages, i, {
    title: 'Crop & filter',
    actions: [
      { id: 'add', label: 'Page', icon: 'plus', run: () => addPhoto() },
      { id: 'done', label: 'Done', icon: 'check', primary: true },
    ],
  });
  for (const p of session?.pages || []) await refreshPreview(p).catch(() => {});
  renderCapture();
  if (res === 'done') finishScan();
}

function autoTitle() {
  const d = new Date(); const p = (n) => String(n).padStart(2, '0');
  return `Scan ${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`;
}

async function finishScan() {
  if (!session || !session.pages.length || session.saving) return;
  if (session.busy) { toast('Still processing the photo…', 'info', 1500); return; }
  session.saving = true;
  const s = session;
  const wait = modal({ title: 'Saving…', body: h('div', { class: 'col center' }, h('span', { class: 'spinner' }), h('div', { class: 'small muted', id: 'saveMsg' }, 'Preparing pages')), dismissable: false });
  try {
    const out = [];
    for (let i = 0; i < s.pages.length; i++) {
      const m = document.getElementById('saveMsg'); if (m) m.textContent = `Preparing page ${i + 1} of ${s.pages.length}`;
      const r = await processPage(s.pages[i].blob, s.pages[i].params, { maxDim: 3200, quality: 0.9 });
      out.push(new Blob([r.bytes], { type: 'image/jpeg' }));
    }
    const t = s.target;
    await S.ops.scan({
      collection: t.docId ? null : t.colId ? { id: t.colId, name: t.colName } : { name: t.colName },
      document: t.docId ? { id: t.docId, title: t.docTitle } : { title: autoTitle(), docType: 'Other' },
      pages: out,
      person: t.colName,
    });
    s.pages.forEach((p) => p.preview && URL.revokeObjectURL(p.preview));
    session = null;
  } catch (e) {
    s.saving = false;
    wait.close();
    toast(e.message, 'error', 6000);
    return;
  }
  wait.close();
  const back = s.target.docId ? `#/doc/${s.target.docId}` : `#/person/${s.target.colId || s.target.key}`;
  modal({
    title: '✓ Saved',
    body: h('div', { class: 'col' }, h('div', {}, s.target.docId ? `Pages added to “${s.target.docTitle}”.` : `New document for ${s.target.colName}.`),
      h('div', { class: 'small muted' }, 'It uploads to your office PC in the background. You can rename it later.')),
    dismissable: false,
    actions: [
      { label: 'Close', onClick: () => { location.hash = back; } },
      ...(s.target.docId ? [] : [{ label: 'Scan next', primary: true, onClick: () => { location.hash = back; startScan(s.target); } }]),
    ],
  });
}

async function discardScan() {
  if (session?.pages.length && !(await confirmDialog('Discard this scan?', `${fmt.plural(session.pages.length, 'page')} will be thrown away.`, { okLabel: 'Discard', danger: true }))) return;
  const t = session?.target || lastTarget;
  session?.pages.forEach((p) => p.preview && URL.revokeObjectURL(p.preview));
  session = null;
  location.hash = t ? (t.docId ? `#/doc/${t.docId}` : `#/person/${t.colId || t.key}`) : '#/home';
}

let captureBox = null;
function renderCapture() {
  if (!captureBox || !session) return;
  const s = session;
  captureBox.innerHTML = '';
  captureBox.append(
    h('div', { class: 'mhead' }, h('button', { class: 'btn ghost icon', onclick: discardScan, title: 'Discard' }, icon('x')),
      h('div', { class: 'grow' }, h('h2', {}, s.target.docId ? s.target.docTitle : s.target.colName), h('div', { class: 'small muted' }, s.target.docId ? 'Adding pages' : 'New document'))),
    h('div', { class: 'mgrid' }, s.pages.map((p, i) => h('div', { class: 'mthumb', onclick: () => !p.busy && editPage(i) },
      p.preview ? h('img', { src: p.preview }) : h('span', { class: 'spinner' }), h('span', { class: 'n' }, i + 1))),
    !s.pages.length ? h('div', { class: 'empty' }, 'Take a photo of the document.') : null),
    h('div', { class: 'capbar' },
      h('button', { class: 'btn', onclick: () => addPhoto(true) }, icon('image'), 'Gallery'),
      h('button', { class: 'btn', id: 'capAdd', onclick: () => addPhoto() }, icon('camera'), s.pages.length ? '+ Page' : 'Camera'),
      h('button', { class: 'btn primary', id: 'capDone', disabled: !s.pages.length || s.busy > 0, onclick: finishScan }, icon('check'), 'Done')));
}

async function capture() {
  if (!session) { location.hash = lastTarget ? `#/person/${lastTarget.colId || lastTarget.key}` : '#/home'; return; }
  const box = h('div');
  captureBox = box;
  put(box);
  renderCapture();
  return () => { if (captureBox === box) captureBox = null; };
}

// pick who to scan for (Scan tab)
async function scanPick() {
  if (needCatalog()) return;
  people.prune();
  const cols = [...S.state.catalog.collections].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const row = (label, sub, target, extra) => h('button', { class: 'mrow mrow-btn', onclick: () => startScan(target) }, h('span', { class: 'avatar' }, fmt.initials(label)), h('div', { class: 'grow' }, h('b', {}, label), sub ? h('div', { class: 'small muted' }, sub) : null), extra || icon('camera'));
  put(h('div', { class: 'mhead' }, h('h2', {}, 'Scan for…')),
    h('div', { class: 'mpad' }, h('button', { class: 'btn primary lg block', onclick: newPerson }, icon('plus'), 'New person')),
    h('h3', { class: 'msec' }, 'Tap a person to open the camera'),
    h('div', { class: 'mlist' },
      people.all().map((p) => row(p.name, 'Waiting for PC', { key: p.key, colName: p.name })),
      cols.map((c) => row(c.name, fmt.plural(S.state.catalog.documents.filter((d) => d.collectionId === c.id).length, 'document'), { colId: c.id, colName: c.name })),
      !cols.length && !people.all().length ? h('div', { class: 'empty' }, 'Create a person first.') : null));
}

/** Scans waiting in the outbox for this person (shown before the PC has saved them). */
async function pendingFor(colId, name) {
  const items = await S.outboxAll();
  const known = new Set((S.state.catalog?.documents || []).map((d) => d.id));
  return items.filter((it) => it.kind === 'scan' && !it.meta.document?.id
    && ((colId && it.meta.collection?.id === colId) || (name && (it.meta.collection?.name || '').toLowerCase() === name.toLowerCase()))
    && !(it.status === 'done' && known.has(it.result?.documentId)));
}
const statusLabel = { queued: '⏳ Waiting for internet', uploading: '⬆ Uploading', sent: '📨 Waiting for office PC', done: '✅ Saved on PC', error: '⚠ Failed — see Sent' };
function pendingRow(it) {
  const img = h('img', { alt: '' });
  if (it.pages?.[0]) { const u = URL.createObjectURL(it.pages[0]); img.src = u; setTimeout(() => URL.revokeObjectURL(u), 30000); }
  return h('a', { class: 'mrow', href: '#/outbox' }, h('div', { class: 'mthumb' }, img), h('div', { class: 'grow' }, h('b', {}, it.meta.document?.title || 'Scan'),
    h('div', { class: 'small' }, statusLabel[it.status] || it.status, it.status === 'uploading' ? ` ${Math.round((it.progress || 0) * 100)}%` : '')));
}

// ---------------------------------------------------------------- CNIC print sheet
// The sheet opens as its own full page (printing from inside a frame prints the wrong page on Android).
// Scans for it are handed over through IndexedDB ('kv' → 'cnicQueue').
async function cnicView(target = '') {
  const from = target ? (target.startsWith('d') ? `#/doc/${target.slice(1)}` : `#/person/${target.slice(1)}`) : '#/settings';
  const open = () => { location.href = `cnic.html?from=${encodeURIComponent(from)}`; };
  if (!target) { await store.del('kv', 'cnicQueue').catch(() => {}); open(); return; }
  const pages = [];
  if (target.startsWith('d')) { const d = S.findDoc(target.slice(1)); if (d) d.pages.forEach((p) => pages.push({ p, title: d.title })); }
  else { const cid = Number(target.slice(1)); for (const d of (S.state.catalog?.documents || []).filter((x) => x.collectionId === cid).sort((a, b) => a.createdAt - b.createdAt)) d.pages.forEach((p) => pages.push({ p, title: d.title })); }
  const bar = h('div', { class: 'progress' }, h('div', { style: { width: '0%' } }));
  const msg = h('div', { class: 'small muted' }, 'Getting the scans from the office PC…');
  const ac = new AbortController();
  put(h('div', { class: 'mhead' }, h('a', { href: from, class: 'btn ghost icon', onclick: () => ac.abort() }, icon('chevL')), h('h2', {}, 'CNIC Print')),
    h('div', { class: 'mpad col' }, msg, bar,
      h('button', { class: 'btn block', onclick: () => { ac.abort(); store.del('kv', 'cnicQueue').catch(() => {}).then(open); } }, 'Open an empty sheet instead')));
  (async () => {
    const images = [];
    for (let i = 0; i < pages.length; i++) {
      if (ac.signal.aborted) return;
      msg.textContent = `Getting scan ${i + 1} of ${pages.length} from the office PC…`;
      bar.firstChild.style.width = `${Math.round((i / pages.length) * 100)}%`;
      try {
        const blob = await S.getFile('page', pages[i].p.id, pages[i].p.v, { signal: ac.signal, onWait: (ms) => { msg.textContent = waitText(ms); } });
        images.push({ bytes: await blob.arrayBuffer(), name: `${pages[i].title}.jpg`, type: 'image/jpeg' });
      } catch (e) { if (ac.signal.aborted) return; msg.textContent = e.message; }
    }
    if (ac.signal.aborted) return;
    await store.put('kv', 'cnicQueue', { at: Date.now(), images });
    open();
  })();
  return () => ac.abort();
}

// ---------------------------------------------------------------- event forms (birth / marriage / death)
// Same form as on the PC. Saved records go to the office PC (which files the filled pages under the person);
// printing happens right here on the phone.
const localList = (key) => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } };
function phoneAddresses() {
  const fromPc = S.state.catalog?.addresses || [];
  const local = localList('ss.addresses').filter((a) => !fromPc.some((b) => b.label.toLowerCase() === a.label.toLowerCase()));
  return [...fromPc, ...local];
}
function phoneOffice() { try { return { ...(S.state.catalog?.office || {}), ...JSON.parse(localStorage.getItem('ss.office') || '{}') }; } catch { return S.state.catalog?.office || {}; } }
async function saveAddressPhone(a) {
  const label = a.label || [a.villageEn || a.villageUr, a.ucEn || a.ucUr, a.districtEn || a.districtUr].filter(Boolean).join(', ');
  const saved = { ...a, label, id: a.id || `local-${Date.now()}` };
  localStorage.setItem('ss.addresses', JSON.stringify([...localList('ss.addresses').filter((x) => x.id !== saved.id && x.label !== label), saved]));
  await S.queue({ kind: 'address', title: `Address “${label}”`, meta: { op: 'address', address: { ...a, label, id: typeof a.id === 'number' ? a.id : undefined } }, pages: [] });
  return saved;
}
async function printOnPhone(record, papers, title, back) {
  await store.put('kv', 'formsQueue', { at: Date.now(), record, papers, title });
  location.href = `forms/print.html?from=${encodeURIComponent(back)}`;
}

async function formsView(mode = '', arg = '') {
  if (needCatalog()) return;
  if (mode === 'new' || mode === 'edit') return formsEdit(mode, arg);
  if (mode === 'addresses') return formsAddresses();
  const pending = (await S.outboxAll()).filter((it) => it.kind === 'event' && it.status !== 'done');
  const events = S.state.catalog.events || [];
  put(h('div', { class: 'mhead' }, h('h2', {}, 'Event forms')),
    h('div', { class: 'mpad col' },
      Object.entries(EVENT_KINDS).map(([k, e]) => h('button', { class: `btn lg block ${e.pending ? '' : 'primary'}`, id: `pnew-${k}`, onclick: () => (e.pending ? toast(`${e.title} forms will be added when the office sends them.`, 'info', 4000) : (location.hash = `#/forms/new/${k}`)) },
        `${e.title}  ·  `, h('span', { class: 'ulabel', style: { color: 'inherit' } }, e.titleUr))),
      h('button', { class: 'btn block', onclick: () => { location.hash = '#/forms/addresses'; } }, icon('home'), 'Saved addresses')),
    h('h3', { class: 'msec' }, 'Recent'),
    h('div', { class: 'mlist' },
      pending.map((it) => h('div', { class: 'mrow' }, h('div', { class: 'grow' }, h('b', {}, it.title), h('div', { class: 'small' }, it.status === 'error' ? `⚠ ${it.error || 'Failed'}` : '📨 Waiting for office PC')))),
      events.map((e) => h('div', { class: 'mrow' }, h('div', { class: 'grow' }, h('b', {}, e.title), h('div', { class: 'small muted' }, `${S.findCol(e.collectionId)?.name || ''} · ${fmt.date(e.createdAt)}`)),
        h('button', { class: 'btn icon sm', title: 'Print', onclick: () => printOnPhone(e.record, e.papers?.length ? e.papers : EVENT_KINDS[e.kind].papers, e.title, '#/forms') }, icon('printer')),
        h('button', { class: 'btn icon sm', title: 'Open', onclick: () => { location.hash = `#/forms/edit/${e.id}`; } }, icon('edit')))),
      !pending.length && !events.length ? h('div', { class: 'empty' }, 'No forms yet.') : null));
}

async function formsEdit(mode, arg) {
  const existing = mode === 'edit' ? (S.state.catalog.events || []).find((e) => String(e.id) === String(arg)) : null;
  const kind = existing?.kind || arg || 'birth';
  if (kind !== 'birth') { put(h('div', { class: 'empty' }, `${EVENT_KINDS[kind]?.title || kind} forms will be added later.`)); return; }
  const box = h('div', { class: 'mpad' });
  put(h('div', { class: 'mhead' }, h('a', { href: '#/forms', class: 'btn ghost icon' }, icon('chevL')), h('h2', {}, existing ? existing.title : 'Birth  ·  پیدائش')), box);
  birthForm(box, {
    record: existing?.record, collectionId: existing?.collectionId,
    addresses: phoneAddresses(), office: phoneOffice(),
    persons: [...S.state.catalog.collections].sort((a, b) => a.name.localeCompare(b.name)),
    onSaveAddress: saveAddressPhone,
    onSaveOffice: (o) => {
      const before = JSON.stringify(phoneOffice());
      localStorage.setItem('ss.office', JSON.stringify(o));
      if (before !== JSON.stringify({ ...phoneOffice() })) S.queue({ kind: 'office', title: 'Office details', meta: { op: 'office', office: o }, pages: [] });
    },
    onCancel: () => { location.hash = '#/forms'; },
    onSubmit: async ({ record, papers, collectionId, personName, print }) => {
      const title = `Birth – ${record.child.nameEn || record.child.nameUr}`;
      await S.queue({ kind: 'event', title, meta: { op: 'event', kind: 'birth', eventId: existing?.id || null, record, papers, collectionId, personName }, pages: [] });
      // send it before leaving the app for the print page (it is small; give up after 10 s, it stays in the outbox)
      await Promise.race([S.flushOutbox(), new Promise((r) => setTimeout(r, 10000))]);
      if (print && papers.length) { await printOnPhone(record, papers, title, '#/forms'); return; }
      toast('Saved — it goes to the office PC', 'success');
      location.hash = '#/forms';
    },
  });
}

async function formsAddresses() {
  const list = h('div', { class: 'mlist' });
  put(h('div', { class: 'mhead' }, h('a', { href: '#/forms', class: 'btn ghost icon' }, icon('chevL')), h('h2', {}, 'Saved addresses')),
    h('div', { class: 'mpad row' }, h('button', { class: 'btn primary', id: 'pNewAddress', onclick: () => addressDialog(null, async (a) => { await saveAddressPhone(a); route(true); }) }, icon('plus'), 'New address'), urduToggle()),
    list);
  const rows = phoneAddresses();
  if (!rows.length) list.append(h('div', { class: 'empty' }, 'No saved addresses yet.'));
  for (const a of rows) {
    list.append(h('div', { class: 'mrow' }, h('div', { class: 'grow' }, h('b', {}, a.label), h('div', { class: 'ulabel' }, [a.villageUr, a.ucUr, a.tehsilUr, a.districtUr].filter(Boolean).join('، '))),
      h('button', { class: 'btn icon sm', onclick: () => addressDialog(a, async (x) => { await saveAddressPhone({ ...x, id: a.id }); route(true); }) }, icon('edit'))));
  }
}

// ---------------------------------------------------------------- outbox
async function outbox() {
  const items = await S.outboxAll();
  const label = { queued: '⏳ Waiting for internet', uploading: '⬆ Uploading', sent: '📨 Delivered to portal — waiting for PC', done: '✅ Saved on PC', error: '⚠ Failed' };
  put(h('div', { class: 'mhead' }, h('h2', {}, 'Sent to PC')),
    h('div', { class: 'mpad small muted' }, 'Scans and changes go to your office PC. They wait here if you are offline or the PC is off.'),
    h('div', { class: 'mlist' }, items.length ? items.map((it) => h('div', { class: 'mrow' }, h('div', { class: 'grow' }, h('b', {}, it.title || it.kind),
      h('div', { class: 'small' }, label[it.status] || it.status, it.status === 'uploading' ? ` ${Math.round((it.progress || 0) * 100)}%` : ''),
      it.result?.collection ? h('div', { class: 'small muted' }, `${it.result.collection} · ${fmt.plural(it.result.pages || 0, 'page')}`) : null,
      it.error ? h('div', { class: 'small', style: { color: 'var(--danger)' } }, it.error) : it.lastError ? h('div', { class: 'small muted' }, it.lastError) : null,
      h('div', { class: 'small muted' }, fmt.rel(it.created))),
    it.status === 'error' || it.status === 'done' ? h('button', { class: 'btn icon sm', onclick: async () => { const { store } = await import('./net.js'); await store.del('outbox', it.id); route(true); } }, icon('x')) : null)) : h('div', { class: 'empty' }, 'Nothing sent yet.')));
  S.flushOutbox();
}

// ---------------------------------------------------------------- settings
async function settings() {
  const a = auth.get();
  const est = await (await import('./net.js')).storageEstimate();
  put(h('div', { class: 'mhead' }, h('h2', {}, 'More')),
    h('div', { class: 'card pad mpad-x' }, h('div', { class: 'kv' },
      h('div', { class: 'k' }, 'Office'), h('div', { class: 'v' }, S.state.catalog?.library || a.label),
      h('div', { class: 'k' }, 'This phone'), h('div', { class: 'v' }, a.deviceName || 'Phone'),
      h('div', { class: 'k' }, 'Office PC'), h('div', { class: 'v' }, S.state.pcOnline ? 'Online' : `Last seen ${fmt.rel(S.state.status?.pcLastSeen)}`),
      h('div', { class: 'k' }, 'Encryption'), h('div', { class: 'v' }, 'End-to-end (AES-256)'),
      est ? [h('div', { class: 'k' }, 'Space used'), h('div', { class: 'v' }, fmt.bytes(est.usage))] : null)),
    h('div', { class: 'mpad col' },
      h('label', { class: 'field' }, 'Default scan filter', (() => { const s = h('select', { class: 'input' }, [['enhance', 'Magic colour'], ['original', 'Original'], ['gray', 'Grayscale'], ['bw', 'Black & white']].map(([v, l]) => h('option', { value: v, selected: v === (localStorage.getItem('ss.filter') || 'enhance') }, l))); s.addEventListener('change', () => localStorage.setItem('ss.filter', s.value)); return s; })()),
      h('button', { class: 'btn block', onclick: () => { location.hash = '#/cnic'; } }, icon('printer'), 'CNIC print sheet'),
      h('button', { class: 'btn block', onclick: () => { S.refresh(); toast('Refreshing…', 'info', 1200); } }, icon('refresh'), 'Refresh now'),
      h('button', { class: 'btn block', onclick: async () => { const { store } = await import('./net.js'); await store.clear('files'); toast('Offline copies removed', 'success'); } }, icon('trash'), 'Remove offline copies'),
      h('button', { class: 'btn block danger', onclick: async () => {
        if (!(await confirmDialog('Disconnect this phone?', 'Unsent scans and offline copies on this phone are deleted.', { okLabel: 'Disconnect', danger: true }))) return;
        await api('dv.unpair').catch(() => {});
        const { store } = await import('./net.js');
        await store.clear('files'); await store.clear('outbox'); await store.clear('kv');
        auth.clear(); localStorage.removeItem('ss.offline'); location.hash = ''; location.reload();
      } }, 'Disconnect this phone'),
      h('p', { class: 'small muted center' }, 'Tip: add this page to your home screen (browser menu → “Add to Home screen”) to use it like an app.')));
}

window.addEventListener('unhandledrejection', (e) => { if (e.reason?.message) toast(e.reason.message, 'error'); });
boot();
