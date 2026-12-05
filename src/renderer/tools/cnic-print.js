'use strict';
const $ = s => document.querySelector(s);
const isMobile = () => window.matchMedia('(max-width: 820px)').matches;
const coarse = window.matchMedia('(pointer: coarse)').matches;   // touch screen: bigger handles
const MM = 96 / 25.4;            // CSS px per mm
const OUT_W = 1400;              // final card width in px (~415 dpi at 85.6 mm)
const MAX_SRC = 2400;            // max source image dimension kept in memory

const state = {
  layout: 'grid', cardW: 85.6, cardH: 54, rounded: true, border: false,
  slots: Array(10).fill(null), selected: 0
};

/* =================== Page layout =================== */
const slotName = i => (i % 2 ? 'B' : 'A') + (Math.floor(i / 2) + 1);   // left column A, right column B
function slotRects() {
  const W = state.cardW, H = state.cardH;
  const gx = 8, gy = 4, x0 = (210 - 2 * W - gx) / 2, y0 = (297 - 5 * H - 4 * gy) / 2, out = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++)
    out.push({x: x0 + c * (W + gx), y: y0 + r * (H + gy), label: slotName(r * 2 + c)});
  return out;
}

const page = $('#page');
function renderPage() {
  page.innerHTML = '';
  page.classList.toggle('borders', state.border);
  document.documentElement.style.setProperty('--r', state.rounded ? '3.18mm' : '0');
  const rects = slotRects();
  if (state.selected >= rects.length) state.selected = 0;
  rects.forEach((r, i) => {
    const el = document.createElement('div');
    el.className = 'slot';
    Object.assign(el.style, {left: r.x + 'mm', top: r.y + 'mm', width: state.cardW + 'mm', height: state.cardH + 'mm'});
    const d = state.slots[i];
    if (d) { el.classList.add('filled'); const img = new Image(); img.src = d.result; el.appendChild(img); el.insertAdjacentHTML('beforeend', `<span class="tag">${r.label}</span>`); }
    else { el.classList.add('empty'); el.innerHTML = `<b>${r.label}</b>`; }
    if (i === state.selected) el.classList.add('selected');
    el.onclick = () => { select(i); if (!state.slots[i] && !isMobile()) pickFile(i); };
    el.ondblclick = () => { if (state.slots[i]) openEditor(i); };
    el.ondragover = e => { e.preventDefault(); el.classList.add('dragover'); };
    el.ondragleave = () => el.classList.remove('dragover');
    el.ondrop = e => {
      e.preventDefault(); el.classList.remove('dragover');
      select(i); handleFiles([...e.dataTransfer.files], i);
    };
    page.appendChild(el);
  });
  updatePanel();
  fitPage();
}

function select(i) {
  state.selected = i;
  page.querySelectorAll('.slot').forEach((s, k) => s.classList.toggle('selected', k === i));
  updatePanel();
}
function updatePanel() {
  const has = !!state.slots[state.selected];
  $('#selInfo').textContent = `Slot ${slotName(state.selected)}${has ? '' : ' (empty)'}`;
  $('#bUpload').textContent = has ? 'Replace image' : 'Upload image';
  $('#bEdit').disabled = !has; $('#bClear').disabled = !has;
  $('#mbSlot').textContent = slotName(state.selected);
  $('#mbState').textContent = has ? '— has a CNIC' : '— empty';
  $('#mbEmpty').hidden = has; $('#mbFilled').hidden = !has;
}

/* ---- repeat: copies go DOWN THE SAME COLUMN (A1 → A1, A2, A3 …; B1 → B1, B2, B3 …) ---- */
function getRepeat() { return Math.max(1, Math.min(5, parseInt($('#repeat').value, 10) || 1)); }
function repeatSlots(i, count) {
  const n = slotRects().length, out = [];
  for (let k = 0; k < count; k++) { const j = i + k * 2; if (j >= n) break; out.push(j); }
  return out;
}
function updateRepeatHint() {
  if (!ed) return;
  const want = getRepeat(), sl = repeatSlots(ed.i, want);
  $('#repeatHint').innerHTML = `${slotName(ed.i)} × ${want} → <b>${sl.map(slotName).join(', ')}</b>` +
    (sl.length < want ? ` <span style="color:var(--danger)">(only ${sl.length} fit below ${slotName(ed.i)})</span>` : '');
}
// put card d into slot i and the slots below it; asks before replacing other cards
function placeRepeated(i, d, count) {
  let sl = repeatSlots(i, count);
  const taken = sl.filter(j => j !== i && state.slots[j] && state.slots[j] !== d);
  if (taken.length && !confirm(`${taken.map(slotName).join(', ')} already have a card. Replace them?`))
    sl = sl.filter(j => !taken.includes(j));
  sl.forEach(j => { state.slots[j] = d; });
}
// how many copies a card currently has going down from slot i
function currentRepeat(i) {
  const d = state.slots[i]; let c = 0;
  for (const j of repeatSlots(i, 5)) { if (state.slots[j] === d) c++; else break; }
  return Math.max(1, c);
}
$('#repeat').oninput = updateRepeatHint;
$('#rPlus').onclick = () => { $('#repeat').value = Math.min(5, getRepeat() + 1); updateRepeatHint(); };
$('#rMinus').onclick = () => { $('#repeat').value = Math.max(1, getRepeat() - 1); updateRepeatHint(); };
function fitPage() {
  const wrap = $('#pageWrap'), pw = 210 * MM, ph = 297 * MM;
  const s = Math.min(1, wrap.clientWidth / pw);
  const sc = $('#pageScaler');
  sc.style.transform = `scale(${s})`;
  sc.style.left = Math.max(0, (wrap.clientWidth - pw * s) / 2) + 'px';
  wrap.style.height = ph * s + 'px';
}
window.addEventListener('resize', () => { fitPage(); if (!$('#editor').hidden) edLayout(); });

/* =================== Controls =================== */
$('#rounded').onchange = e => { state.rounded = e.target.checked; renderPage(); };
$('#border').onchange = e => { state.border = e.target.checked; renderPage(); };
function onSize() {
  const w = parseFloat($('#cardW').value), h = parseFloat($('#cardH').value);
  if (!(w > 30 && h > 20)) return;
  state.cardW = w; state.cardH = h;
  const done = new Set();                       // regenerate results with new aspect ratio
  state.slots.forEach(d => { if (d && !done.has(d)) { done.add(d); d.result = render(d, OUT_W); } });
  renderPage();
}
$('#cardW').onchange = onSize; $('#cardH').onchange = onSize;

$('#bUpload').onclick = () => pickFile(state.selected);
$('#bEdit').onclick = () => state.slots[state.selected] && openEditor(state.selected);
$('#bClear').onclick = () => {
  const d = state.slots[state.selected]; if (!d) return;
  const copies = state.slots.filter(x => x === d).length;
  if (copies > 1 && confirm(`This card has ${copies} copies. Clear all of them? (Cancel = clear only ${slotName(state.selected)})`))
    state.slots = state.slots.map(x => x === d ? null : x);
  else state.slots[state.selected] = null;
  renderPage();
};
$('#bClearAll').onclick = () => { if (confirm('Clear all slots?')) { state.slots.fill(null); renderPage(); } };
$('#bPrint').onclick = () => window.print();
$('#bJpg').onclick = exportJpg;
const fileInput = $('#fileInput');
function pickFile(i, multi = false) { fileInput.dataset.slot = i; fileInput.multiple = multi; fileInput.value = ''; fileInput.click(); }
fileInput.onchange = () => handleFiles([...fileInput.files], +fileInput.dataset.slot);
const camInput = $('#camInput');
function pickCamera(i) { camInput.dataset.slot = i; camInput.value = ''; camInput.click(); }
camInput.onchange = () => handleFiles([...camInput.files], +camInput.dataset.slot);
$('#mbCam').onclick = () => pickCamera(state.selected);
$('#mbGal').onclick = () => pickFile(state.selected);
$('#mbEdit').onclick = () => state.slots[state.selected] && openEditor(state.selected);
$('#mbClear').onclick = () => $('#bClear').click();
$('#mbPrint').onclick = $('#mbPrint2').onclick = () => window.print();

/* ---- multi-image queue ---- */
let queue = [], queueTotal = 0, queueStart = 0;
function nextEmpty(from = 0) {
  const n = slotRects().length;
  for (let k = 0; k < n; k++) { const i = (from + k) % n; if (!state.slots[i]) return i; }
  return -1;
}
function handleFiles(files, start) {
  files = files.filter(f => f && f.type.startsWith('image/'));
  if (!files.length) return;
  if (files.length === 1) { queue = []; queueTotal = 0; handleFile(files[0], start); return; }
  if (nextEmpty(start) < 0) { alert('All slots are full. Clear some slots (or use "Clear all") first.'); return; }
  queue = files.slice(); queueTotal = files.length; queueStart = start;
  runQueue();
}
function runQueue() {
  if (!queue.length) { queueTotal = 0; return; }
  const slot = nextEmpty(queueStart);
  if (slot < 0) { alert(`The page is full - ${queue.length} image(s) were not used.`); queue = []; queueTotal = 0; return; }
  const file = queue.shift();
  select(slot);
  handleFile(file, slot);
}
async function autoRest(settings) {
  const files = queue; queue = []; queueTotal = 0;
  let full = false;
  for (const file of files) {
    if (full) break;
    try {
      const src = await loadImage(file), srcData = src.getContext('2d').getImageData(0, 0, src.width, src.height);
      let quads = detectCards(src); if (!quads.length) quads = [defaultQuad(src, 0)];
      for (const quad of quads) {
        const k = nextEmpty(queueStart);
        if (k < 0) { full = true; break; }
        const d = {src, srcData, quad, perm: initialPerm(quad), ...settings};
        d.result = render(d, OUT_W);
        state.slots[k] = d;
      }
    } catch (err) { console.warn(err); }
  }
  renderPage();
  if (full) alert('The page is full - some cards were not placed.');
}
document.addEventListener('paste', e => {
  if (!$('#editor').hidden) return;
  const it = [...(e.clipboardData?.items || [])].find(x => x.type.startsWith('image/'));
  if (it) handleFiles([it.getAsFile()], state.selected);
});

function loadImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = Math.min(1, MAX_SRC / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not read image')); };
    img.src = url;
  });
}
async function handleFile(file, i) {
  try {
    const src = await loadImage(file);
    openEditor(i, src);
  } catch (err) { alert(err.message); }
}

/* =================== Image processing =================== */
function solve(A, b) {                       // Gaussian elimination with pivoting
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    const piv = A[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r][c] / piv; if (!f) continue;
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}
function homography(from, to) {              // returns H with to = H(from)
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i], [X, Y] = to[i];
    A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); b.push(X);
    A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); b.push(Y);
  }
  return solve(A, b);
}
// Perspective-warp the quad (in source) into a W×H rectangle. perm says which quad corner lands on TL,TR,BR,BL.
function warp(src, quad, perm, W, H) {
  const sw = src.width, sh = src.height, sd = src.data;
  const dst = [[0, 0], [W, 0], [W, H], [0, H]];
  const [a, b, c, d, e, f, g, h] = homography(dst, perm.map(i => [quad[i].x, quad[i].y]));
  const out = new ImageData(W, H), od = out.data;
  let o = 0;
  for (let v = 0; v < H; v++) {
    const yv = v + 0.5;
    for (let u = 0; u < W; u++) {
      const xu = u + 0.5, den = g * xu + h * yv + 1;
      let sx = (a * xu + b * yv + c) / den - 0.5, sy = (d * xu + e * yv + f) / den - 0.5;
      if (sx < 0) sx = 0; else if (sx > sw - 1) sx = sw - 1;
      if (sy < 0) sy = 0; else if (sy > sh - 1) sy = sh - 1;
      const x0 = sx | 0, y0 = sy | 0, x1 = x0 + 1 < sw ? x0 + 1 : x0, y1 = y0 + 1 < sh ? y0 + 1 : y0;
      const fx = sx - x0, fy = sy - y0;
      const i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const t = sd[i00 + ch] + (sd[i10 + ch] - sd[i00 + ch]) * fx;
        const bt = sd[i01 + ch] + (sd[i11 + ch] - sd[i01 + ch]) * fx;
        od[o + ch] = t + (bt - t) * fy;
      }
      od[o + 3] = 255; o += 4;
    }
  }
  return out;
}
function percentiles(d, ch, lo, hi) {
  const hist = new Uint32Array(256), n = d.length / 4;
  for (let i = ch; i < d.length; i += 4) hist[d[i]]++;
  let acc = 0, l = 0, h = 255;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * lo) { l = v; break; } }
  acc = 0;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= n * (1 - hi)) { h = v; break; } }
  if (h - l < 20) { l = Math.max(0, l - 10); h = Math.min(255, h + 10); }
  return [l, h];
}
function stretchLut(l, h) { const t = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) t[v] = (v - l) * 255 / (h - l); return t; }
function applyFilters(id, o) {
  const d = id.data, n = d.length;
  if (o.mode === 'gray' || o.mode === 'bw') {
    for (let i = 0; i < n; i += 4) { const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = g; }
  }
  if (o.mode === 'magic') {
    // same stretch on all channels: boosts contrast without shifting colours
    const ps = [0, 1, 2].map(ch => percentiles(d, ch, 0.005, 0.995));
    const lut = stretchLut(Math.min(...ps.map(p => p[0])), Math.max(...ps.map(p => p[1])));
    for (let i = 0; i < n; i += 4) {
      const r = lut[d[i]], g = lut[d[i + 1]], b = lut[d[i + 2]], L = 0.299 * r + 0.587 * g + 0.114 * b;
      d[i] = L + (r - L) * 1.15; d[i + 1] = L + (g - L) * 1.15; d[i + 2] = L + (b - L) * 1.15;
    }
  } else if (o.mode === 'bw') {
    const st = stretchLut(...percentiles(d, 0, 0.01, 0.98)), lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = 255 / (1 + Math.exp(-(st[v] - 135) / 22));
    for (let i = 0; i < n; i += 4) d[i] = d[i + 1] = d[i + 2] = lut[d[i]];
  }
  if (o.bright || o.contrast) {
    const C = o.contrast * 1.5, cf = (259 * (C + 255)) / (255 * (259 - C)), lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = (v - 128) * cf + 128 + o.bright * 1.2;
    for (let i = 0; i < n; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  }
  if (o.sharpen) sharpen(id, 0.35);
}
function sharpen(id, a) {
  const {width: w, height: h, data: d} = id, s = new Uint8ClampedArray(d), k = 1 + 4 * a;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 4;
    for (let c = 0; c < 3; c++)
      d[i + c] = k * s[i + c] - a * (s[i + c - 4] + s[i + c + 4] + s[i + c - w * 4] + s[i + c + w * 4]);
  }
}
function process(o, W) {
  const H = Math.round(W * state.cardH / state.cardW);
  const id = warp(o.srcData, o.quad, o.perm, W, H);
  applyFilters(id, o);
  return id;
}
function render(o, W) {
  const id = process(o, W), c = document.createElement('canvas');
  c.width = id.width; c.height = id.height; c.getContext('2d').putImageData(id, 0, 0);
  return c.toDataURL('image/jpeg', 0.93);
}

/* =================== Auto-detect card edges =================== */
function otsu(g) {
  const hist = new Array(256).fill(0); g.forEach(v => hist[v]++);
  const total = g.length; let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, t = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = total - wB; if (!wF) break;
    sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2;
    if (v > best) { best = v; t = i; }
  }
  return t;
}
function boxBlur(g, w, h, r) {
  const t = new Float32Array(g.length), o = new Uint8Array(g.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0; for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s += g[y * w + xx]; n++; } }
    t[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0; for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += t[yy * w + x]; n++; } }
    o[y * w + x] = s / n;
  }
  return o;
}
function hull(pts) {                          // monotone chain
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop(); return lo.concat(up);
}
const polyArea = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a) / 2; };
function maxQuad(hp) {
  let pts = hp;
  if (pts.length > 40) { const st = pts.length / 40; pts = Array.from({length: 40}, (_, i) => hp[Math.floor(i * st)]); }
  const n = pts.length; if (n < 4) return null;
  let best = 0, bq = null;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const q = [pts[a], pts[b], pts[c], pts[d]], ar = polyArea(q);
    if (ar > best) { best = ar; bq = q; }
  }
  return bq;
}
function orderQuad(q) {                       // -> TL, TR, BR, BL (clockwise on screen)
  const cx = q.reduce((s, p) => s + p.x, 0) / 4, cy = q.reduce((s, p) => s + p.y, 0) / 4;
  const s = [...q].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  let k = 0; s.forEach((p, i) => { if (p.x + p.y < s[k].x + s[k].y) k = i; });
  return [0, 1, 2, 3].map(i => s[(i + k) % 4]);
}
function findCandidates(src) {
  const sc = Math.min(1, 300 / Math.max(src.width, src.height));
  const w = Math.max(8, Math.round(src.width * sc)), h = Math.max(8, Math.round(src.height * sc));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, g0 = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) g0[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  // channel 1: brightness; channel 2: colour distance from the background (median of border pixels)
  const border = [[], [], []];
  for (let i = 0; i < w * h; i++) {
    const px = i % w, py = (i / w) | 0;
    if (px < 3 || py < 3 || px >= w - 3 || py >= h - 3) for (let ch = 0; ch < 3; ch++) border[ch].push(d[i * 4 + ch]);
  }
  const bg = border.map(a => a.sort((m, n) => m - n)[a.length >> 1]), dist = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++)
    dist[i] = Math.min(255, Math.hypot(d[i * 4] - bg[0], d[i * 4 + 1] - bg[1], d[i * 4 + 2] - bg[2]));
  const cands = [];
  const tryMap = (raw, pols, tFn) => {
    const g = boxBlur(boxBlur(raw, w, h, 2), w, h, 2), t = tFn(otsu(g));
    for (const pol of pols) {
      const lab = new Int32Array(w * h).fill(-1);
      for (let start = 0; start < w * h; start++) {
        if (lab[start] !== -1 || ((g[start] > t) ? 1 : 0) !== pol) continue;
        const rowMin = new Int32Array(h).fill(w), rowMax = new Int32Array(h).fill(-1);
        let area = 0, minX = w, maxX = 0, minY = h, maxY = 0; const st = [start]; lab[start] = start;
        while (st.length) {
          const p = st.pop(), px = p % w, py = (p / w) | 0; area++;
          if (px < rowMin[py]) rowMin[py] = px; if (px > rowMax[py]) rowMax[py] = px;
          if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py;
          const nb = [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, py > 0 ? p - w : -1, py < h - 1 ? p + w : -1];
          for (const q of nb) if (q >= 0 && lab[q] === -1 && ((g[q] > t) ? 1 : 0) === pol) { lab[q] = start; st.push(q); }
        }
        if (area < 0.02 * w * h) continue;
        if (maxX - minX > 0.97 * w && maxY - minY > 0.97 * h) continue;   // that's the background
        const pts = [];
        for (let y = 0; y < h; y++) if (rowMax[y] >= 0) { pts.push([rowMin[y], y], [rowMax[y] + 1, y + 1]); }
        const hp = hull(pts), ha = polyArea(hp), solidity = area / ha;
        if (solidity < 0.7) continue;
        const q = maxQuad(hp); if (!q) continue;
        const qa = polyArea(q); if (qa / ha < 0.88) continue;
        cands.push({score: qa * solidity, area: qa,
                    q: q.map(([px, py]) => ({x: Math.min(src.width, px / sc), y: Math.min(src.height, py / sc)}))});
      }
    }
  };
  tryMap(dist, [1], t => t);
  tryMap(dist, [1], t => Math.max(25, t / 2));   // catches darker parts of the card (e.g. green header)
  tryMap(g0, [1, 0], t => t);
  return cands;
}
const centroid = q => ({x: q.reduce((a, p) => a + p.x, 0) / q.length, y: q.reduce((a, p) => a + p.y, 0) / q.length});
function quadSides(q) {
  const dd = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const a = (dd(q[0], q[1]) + dd(q[2], q[3])) / 2, b = (dd(q[1], q[2]) + dd(q[3], q[0])) / 2;
  return [Math.max(a, b), Math.min(a, b)];
}
// Find every card in a photo (one photo may contain several CNICs). Returns quads in reading order.
function detectCards(src) {
  const all = findCandidates(src).map(c => ({...c, q: orderQuad(c.q)})).sort((a, b) => b.score - a.score);
  const isCard = c => { const [L, S] = quadSides(c.q), r = L / S; return r > 1.3 && r < 1.95; };
  const pick = list => {
    const keep = [];
    for (const c of list) {
      if (keep.some(k => pointInQuad(centroid(c.q), k.q) || pointInQuad(centroid(k.q), c.q))) continue;
      if (keep.length && c.area < keep[0].area * 0.35) continue;
      keep.push(c);
    }
    return keep;
  };
  let keep = pick(all.filter(isCard));
  if (!keep.length) keep = all.length ? [all[0]] : [];
  // reading order: top-to-bottom rows, left-to-right inside a row
  const rowTol = keep.length ? quadSides(keep[0].q)[1] * 0.5 : 0;
  keep.sort((a, b) => { const ca = centroid(a.q), cb = centroid(b.q); return Math.abs(ca.y - cb.y) > rowTol ? ca.y - cb.y : ca.x - cb.x; });
  return keep.map(c => c.q);
}
function autoDetect(src) { return detectCards(src)[0] || null; }

/* =================== Editor =================== */
const edCanvas = $('#edCanvas'), ectx = edCanvas.getContext('2d'), pvCanvas = $('#edPreview');
let ed = null, view = {s: 1, ox: 0, oy: 0}, drag = null;

function defaultQuad(src, inset) {
  const ix = src.width * inset, iy = src.height * inset;
  return [{x: ix, y: iy}, {x: src.width - ix, y: iy}, {x: src.width - ix, y: src.height - iy}, {x: ix, y: src.height - iy}];
}
function initialPerm(q) {                    // if quad is portrait, rotate so long edge becomes width
  const dd = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  return (dd(q[0], q[1]) + dd(q[2], q[3]) < dd(q[1], q[2]) + dd(q[3], q[0])) ? [3, 0, 1, 2] : [0, 1, 2, 3];
}
// ed.crops = every card being cut from this photo; ed.quad / ed.perm always point at the active one
function makeEd(base, crops) {
  const e = {...base, crops, active: 0};
  Object.defineProperties(e, {
    quad: {get() { return this.crops[this.active].quad; }, set(v) { this.crops[this.active].quad = v; }},
    perm: {get() { return this.crops[this.active].perm; }, set(v) { this.crops[this.active].perm = v; }},
  });
  return e;
}
const toCrops = quads => quads.map(q => ({quad: q, perm: initialPerm(q)}));
function openEditor(i, newSrc) {
  const old = state.slots[i];
  if (newSrc) {
    let quads = detectCards(newSrc); if (!quads.length) quads = [defaultQuad(newSrc, 0.05)];
    ed = makeEd({i, src: newSrc, srcData: newSrc.getContext('2d').getImageData(0, 0, newSrc.width, newSrc.height),
                 mode: 'magic', bright: 0, contrast: 0, sharpen: false}, toCrops(quads));
  } else {
    const {quad, perm, result, ...base} = old;
    ed = makeEd({...base, i}, [{quad: quad.map(p => ({...p})), perm: [...perm]}]);
  }
  updateCropUI();
  const prog = queueTotal > 1 ? ` — image ${queueTotal - queue.length} of ${queueTotal}` : '';
  $('#edTitle').textContent = `Adjust scan — Slot ${slotName(i)}${prog}`;
  $('#repeat').value = newSrc ? 1 : currentRepeat(i);
  updateRepeatHint();
  $('#edAuto').hidden = !queue.length;
  $('#edBright').value = ed.bright; $('#oBright').textContent = ed.bright;
  $('#edContrast').value = ed.contrast; $('#oContrast').textContent = ed.contrast;
  $('#edSharpen').checked = ed.sharpen;
  syncModes();
  $('#editor').hidden = false;
  edLayout();
  renderPreview();
}
function updateCropUI() {
  const n = ed.crops.length;
  $('#edCropInfo').textContent = n > 1 ? `Card ${ed.active + 1} of ${n} in this photo` : '1 card in this photo';
  $('#edDel').disabled = n <= 1;
  $('#edApply').textContent = n > 1 ? `✔ Apply (${n} cards)` : '✔ Apply';
}
function closeEditor() { $('#editor').hidden = true; ed = null; drag = null; }
function syncModes() { document.querySelectorAll('#edModes .btn').forEach(b => b.classList.toggle('on', b.dataset.mode === ed.mode)); }

function edLayout() {
  const st = $('#edStage'), W = st.clientWidth, H = st.clientHeight, dpr = window.devicePixelRatio || 1;
  edCanvas.width = W * dpr; edCanvas.height = H * dpr;
  const pad = 28;
  view.s = Math.min((W - 2 * pad) / ed.src.width, (H - 2 * pad) / ed.src.height);
  view.ox = (W - ed.src.width * view.s) / 2; view.oy = (H - ed.src.height * view.s) / 2;
  view.dpr = dpr; view.W = W; view.H = H;
  edDraw();
}
const toScr = p => ({x: view.ox + p.x * view.s, y: view.oy + p.y * view.s});
const mids = () => ed.quad.map((p, k) => { const q = ed.quad[(k + 1) % 4]; return {x: (p.x + q.x) / 2, y: (p.y + q.y) / 2}; });

function edDraw() {
  if (!ed) return;
  const c = ectx, {s, ox, oy, W, H} = view;
  c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  c.imageSmoothingQuality = 'high';
  c.drawImage(ed.src, ox, oy, ed.src.width * s, ed.src.height * s);
  const q = ed.quad.map(toScr), allQ = ed.crops.map(cr => cr.quad.map(toScr));
  // dim everything outside the cards
  c.beginPath(); c.rect(ox, oy, ed.src.width * s, ed.src.height * s);
  allQ.forEach(qq => { c.moveTo(qq[0].x, qq[0].y); for (let k = 3; k >= 0; k--) c.lineTo(qq[k].x, qq[k].y); c.closePath(); });
  c.fillStyle = 'rgba(0,0,0,.5)'; c.fill('evenodd');
  // other cards: dashed outline
  allQ.forEach((qq, n) => {
    if (n === ed.active) return;
    c.beginPath(); qq.forEach((p, k) => k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath();
    c.setLineDash([8, 6]); c.lineWidth = 2; c.strokeStyle = '#ffd54f'; c.stroke(); c.setLineDash([]);
  });
  // number badges
  if (allQ.length > 1) allQ.forEach((qq, n) => {
    const m = centroid(qq);
    c.beginPath(); c.arc(m.x, m.y, 15, 0, Math.PI * 2); c.fillStyle = n === ed.active ? '#1de9b6' : '#ffd54f'; c.fill();
    c.fillStyle = '#000'; c.font = 'bold 15px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n + 1, m.x, m.y + 1);
  });
  // active card outline
  c.beginPath(); q.forEach((p, k) => k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath();
  c.lineWidth = 2; c.strokeStyle = '#1de9b6'; c.stroke();
  // edge handles
  mids().map(toScr).forEach((p, k) => {
    const a = q[k], b = q[(k + 1) % 4], ang = Math.atan2(b.y - a.y, b.x - a.x);
    c.save(); c.translate(p.x, p.y); c.rotate(ang);
    c.beginPath(); c.roundRect ? c.roundRect(-14, -5, 28, 10, 5) : c.rect(-14, -5, 28, 10);
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#0a7d5a'; c.stroke(); c.restore();
  });
  // corner handles
  q.forEach((p, k) => {
    const active = drag && drag.type === 'corner' && drag.k === k;
    const hr = coarse ? 15 : 11;
    c.beginPath(); c.arc(p.x, p.y, active ? hr + 2 : hr, 0, Math.PI * 2);
    c.fillStyle = active ? 'rgba(29,233,182,.35)' : 'rgba(255,255,255,.25)'; c.fill();
    c.lineWidth = 3; c.strokeStyle = '#1de9b6'; c.stroke();
    c.beginPath(); c.arc(p.x, p.y, 2.5, 0, Math.PI * 2); c.fillStyle = '#1de9b6'; c.fill();
  });
  // loupe (magnifier) while dragging a corner/edge
  if (drag && drag.type !== 'move') {
    const fp = drag.type === 'corner' ? ed.quad[drag.k] : mids()[drag.k];
    const sp = toScr(fp), R = Math.min(70, W / 5), Z = 3, rr = R / (s * Z);
    const lx = sp.x < W / 2 ? W - R - 14 : R + 14, ly = R + 14;
    c.save(); c.beginPath(); c.arc(lx, ly, R, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#111'; c.fillRect(lx - R, ly - R, 2 * R, 2 * R);
    c.drawImage(ed.src, fp.x - rr, fp.y - rr, 2 * rr, 2 * rr, lx - R, ly - R, 2 * R, 2 * R);
    // quad lines inside loupe
    c.translate(lx - fp.x * s * Z, ly - fp.y * s * Z);
    c.beginPath(); ed.quad.forEach((p, k) => k ? c.lineTo(p.x * s * Z, p.y * s * Z) : c.moveTo(p.x * s * Z, p.y * s * Z)); c.closePath();
    c.lineWidth = 1.5; c.strokeStyle = '#1de9b6'; c.stroke();
    c.restore();
    c.beginPath(); c.arc(lx, ly, R, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke();
    c.beginPath(); c.moveTo(lx - 10, ly); c.lineTo(lx + 10, ly); c.moveTo(lx, ly - 10); c.lineTo(lx, ly + 10);
    c.lineWidth = 1.5; c.strokeStyle = '#ff4081'; c.stroke();
  }
}

function pointInQuad(p, q) {
  let inside = false;
  for (let i = 0, j = 3; i < 4; j = i++)
    if ((q[i].y > p.y) !== (q[j].y > p.y) && p.x < (q[j].x - q[i].x) * (p.y - q[i].y) / (q[j].y - q[i].y) + q[i].x) inside = !inside;
  return inside;
}
function evtPos(e) {
  const r = edCanvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  return {sx: x, sy: y, x: (x - view.ox) / view.s, y: (y - view.oy) / view.s};
}
function hitTest(p) {
  const near = (a, r) => Math.hypot(a.x - p.sx, a.y - p.sy) < r;
  const q = ed.quad.map(toScr);
  const rc = coarse ? 40 : 28, re = coarse ? 30 : 22;
  let k = q.map((a, n) => [n, Math.hypot(a.x - p.sx, a.y - p.sy)]).filter(([, d]) => d < rc).sort((a, b) => a[1] - b[1])[0]?.[0] ?? -1;
  if (k >= 0) return {type: 'corner', k};
  k = mids().map(toScr).findIndex(a => near(a, re)); if (k >= 0) return {type: 'edge', k};
  if (pointInQuad({x: p.sx, y: p.sy}, q)) return {type: 'move'};
  const other = ed.crops.findIndex((cr, n) => n !== ed.active && pointInQuad({x: p.sx, y: p.sy}, cr.quad.map(toScr)));
  if (other >= 0) return {type: 'select', idx: other};
  return null;
}
const clampX = v => Math.max(0, Math.min(ed.src.width, v)), clampY = v => Math.max(0, Math.min(ed.src.height, v));

edCanvas.addEventListener('pointerdown', e => {
  if (!ed) return;
  const p = evtPos(e), h = hitTest(p);
  if (!h) return;
  if (h.type === 'select') { ed.active = h.idx; updateCropUI(); renderPreview(); drag = {type: 'move', last: p}; }
  else drag = {...h, last: p};
  edCanvas.setPointerCapture(e.pointerId);
  edDraw();
});
edCanvas.addEventListener('pointermove', e => {
  if (!ed) return;
  const p = evtPos(e);
  if (!drag) { const h = hitTest(p); edCanvas.style.cursor = h ? (h.type === 'move' ? 'move' : h.type === 'select' ? 'pointer' : 'grab') : 'crosshair'; return; }
  const dx = p.x - drag.last.x, dy = p.y - drag.last.y, q = ed.quad;
  if (drag.type === 'corner') { q[drag.k].x = clampX(p.x); q[drag.k].y = clampY(p.y); }
  else if (drag.type === 'edge') { [drag.k, (drag.k + 1) % 4].forEach(k => { q[k].x = clampX(q[k].x + dx); q[k].y = clampY(q[k].y + dy); }); }
  else {
    const mdx = Math.max(-Math.min(...q.map(a => a.x)), Math.min(ed.src.width - Math.max(...q.map(a => a.x)), dx));
    const mdy = Math.max(-Math.min(...q.map(a => a.y)), Math.min(ed.src.height - Math.max(...q.map(a => a.y)), dy));
    q.forEach(a => { a.x += mdx; a.y += mdy; });
  }
  drag.last = p;
  edDraw(); schedulePreview();
});
const endDrag = () => { if (drag) { drag = null; edDraw(); schedulePreview(); } };
edCanvas.addEventListener('pointerup', endDrag);
edCanvas.addEventListener('pointercancel', endDrag);

let pvQueued = false;
function schedulePreview() { if (pvQueued) return; pvQueued = true; requestAnimationFrame(() => { pvQueued = false; renderPreview(); }); }
function renderPreview() {
  if (!ed) return;
  const id = process(ed, 560);
  pvCanvas.width = id.width; pvCanvas.height = id.height;
  pvCanvas.getContext('2d').putImageData(id, 0, 0);
}

const permOp = {
  rotR: p => [p[3], p[0], p[1], p[2]],
  rotL: p => [p[1], p[2], p[3], p[0]],
  flipH: p => [p[1], p[0], p[3], p[2]],
  flipV: p => [p[3], p[2], p[1], p[0]],
};
$('#edRotL').onclick = () => { ed.perm = permOp.rotL(ed.perm); renderPreview(); };
$('#edRotR').onclick = () => { ed.perm = permOp.rotR(ed.perm); renderPreview(); };
$('#edFlipH').onclick = () => { ed.perm = permOp.flipH(ed.perm); renderPreview(); };
$('#edFlipV').onclick = () => { ed.perm = permOp.flipV(ed.perm); renderPreview(); };
$('#edDetect').onclick = () => {
  const quads = detectCards(ed.src);
  if (!quads.length) { alert('Could not find the card edges automatically — please drag the corners by hand.'); return; }
  ed.crops = toCrops(quads); ed.active = 0; updateCropUI(); edDraw(); renderPreview();
};
$('#edAdd').onclick = () => {
  const W = ed.src.width, H = ed.src.height, n = ed.crops.length;
  let w = W * 0.4, h = w / (state.cardW / state.cardH);
  if (h > H * 0.6) { h = H * 0.6; w = h * state.cardW / state.cardH; }
  const off = (n % 5) * Math.min(W, H) * 0.04, x = (W - w) / 2 + off, y = (H - h) / 2 + off;
  const quad = [{x, y}, {x: x + w, y}, {x: x + w, y: y + h}, {x, y: y + h}];
  ed.crops.push({quad, perm: [0, 1, 2, 3]}); ed.active = ed.crops.length - 1;
  updateCropUI(); edDraw(); renderPreview();
};
$('#edDel').onclick = () => {
  if (ed.crops.length <= 1) return;
  ed.crops.splice(ed.active, 1); ed.active = Math.max(0, ed.active - 1);
  updateCropUI(); edDraw(); renderPreview();
};
$('#edFullImg').onclick = () => { ed.quad = defaultQuad(ed.src, 0); edDraw(); renderPreview(); };
document.querySelectorAll('#edModes .btn').forEach(b => b.onclick = () => { ed.mode = b.dataset.mode; syncModes(); renderPreview(); });
$('#edBright').oninput = e => { ed.bright = +e.target.value; $('#oBright').textContent = ed.bright; schedulePreview(); };
$('#edContrast').oninput = e => { ed.contrast = +e.target.value; $('#oContrast').textContent = ed.contrast; schedulePreview(); };
$('#edSharpen').onchange = e => { ed.sharpen = e.target.checked; renderPreview(); };
// Cancel = skip this image (continue with the queue); X = stop everything
$('#edCancel').onclick = () => { closeEditor(); runQueue(); };
$('#edClose').onclick = () => { queue = []; queueTotal = 0; closeEditor(); };
$('#edApply').onclick = () => applyEditor();
$('#edAuto').onclick = () => { const st = {mode: ed.mode, bright: ed.bright, contrast: ed.contrast, sharpen: ed.sharpen}; applyEditor(true); autoRest(st); };
document.addEventListener('keydown', e => {
  if (!ed) return;
  if (e.key === 'Escape') { closeEditor(); runQueue(); }
  if (e.key === 'Enter') applyEditor();
});

function applyEditor(noQueue) {
  const {i, src, srcData, mode, bright, contrast, sharpen, crops} = ed;
  const items = crops.map(cr => {
    const d = {src, srcData, mode, bright, contrast, sharpen, quad: cr.quad, perm: cr.perm};
    d.result = render(d, OUT_W); return d;
  });
  const prev = state.slots[i];
  // first card goes in this slot (and replaces any copies of the old card); the others fill the next empty slots
  // remove the old card (and its old copies), then place the new one with the chosen repeat
  state.slots = state.slots.map((d, k) => (k === i || (prev && d === prev)) ? null : d);
  placeRepeated(i, items[0], getRepeat());
  let skipped = 0;
  for (const d of items.slice(1)) { const k = nextEmpty(i); if (k < 0) skipped++; else state.slots[k] = d; }
  closeEditor();
  renderPage();
  select(i);
  if (skipped) alert(`The page is full - ${skipped} card(s) from this photo were not placed.`);
  if (!noQueue) runQueue();
}

/* =================== Export JPG =================== */
function exportJpg() {
  const dpi = 300, k = dpi / 25.4, c = document.createElement('canvas');
  c.width = Math.round(210 * k); c.height = Math.round(297 * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  const imgs = page.querySelectorAll('.slot');
  slotRects().forEach((r, i) => {
    if (!state.slots[i]) return;
    const img = imgs[i].querySelector('img'); if (!img) return;
    const X = r.x * k, Y = r.y * k, W = state.cardW * k, H = state.cardH * k, rad = state.rounded ? 3.18 * k : 0;
    x.save(); x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, rad) : x.rect(X, Y, W, H); x.clip();
    x.drawImage(img, X, Y, W, H); x.restore();
    if (state.border) { x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, rad) : x.rect(X, Y, W, H); x.lineWidth = 0.25 * k; x.strokeStyle = '#000'; x.stroke(); }
  });
  c.toBlob(b => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'cnic-a4.jpg'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/jpeg', 0.95);
}

// Always start completely empty: reset form fields the browser may restore, and never reuse a page from the back/forward cache
function resetAll() {
  state.slots.fill(null); state.selected = 0;
  state.cardW = 85.6; state.cardH = 54; state.rounded = true; state.border = false;
  $('#cardW').value = 85.6; $('#cardH').value = 54; $('#rounded').checked = true; $('#border').checked = false; $('#repeat').value = 1;
  renderPage();
}
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
resetAll();

/* =================== SmartScan bridge =================== */
// SmartScan (desktop app or phone portal) can send already-scanned cards into the next empty slots.
// Message: { type: 'smartscan-cards', images: [{ bytes: ArrayBuffer|Uint8Array, name, type }] }
async function placeScans(images) {
  let placed = 0, full = false;
  for (const im of images) {
    const k = nextEmpty(state.selected);
    if (k < 0) { full = true; break; }
    try {
      const src = await loadImage(new File([im.bytes], im.name || 'scan.jpg', {type: im.type || 'image/jpeg'}));
      const quad = defaultQuad(src, 0);   // SmartScan scans are already cropped to the card
      const d = {src, srcData: src.getContext('2d').getImageData(0, 0, src.width, src.height), quad, perm: initialPerm(quad),
                 mode: 'original', bright: 0, contrast: 0, sharpen: false};
      d.result = render(d, OUT_W);
      state.slots[k] = d; placed++;
    } catch (err) { console.warn(err); }
  }
  renderPage();
  if (full) alert('The page is full - some scans were not placed.');
  return placed;
}
window.addEventListener('message', async (e) => {
  if (e.origin !== location.origin || !e.data || e.data.type !== 'smartscan-cards') return;
  const placed = await placeScans(e.data.images || []);
  e.source?.postMessage({type: 'smartscan-cards-placed', placed}, e.origin);
});
if (window.parent !== window) window.parent.postMessage({type: 'smartscan-cnic-ready'}, location.origin);

// Opened as a full page from the SmartScan phone app: back button + scans waiting in IndexedDB
(function phoneBridge() {
  const from = new URLSearchParams(location.search).get('from');
  if (from === null || !/^#\/[\w/-]*$/.test(from)) return;
  const head = document.querySelector('header');
  const back = document.createElement('a');
  back.href = './' + from;
  back.textContent = '← SmartScan';
  back.style.cssText = 'display:inline-block;margin-right:12px;padding:6px 12px;border-radius:8px;background:#fff;color:#14532d;font:600 14px system-ui,sans-serif;text-decoration:none;vertical-align:middle';
  if (head) head.prepend(back); else document.body.prepend(back);
  if (!('indexedDB' in window)) return;
  const req = indexedDB.open('smartscan', 1);
  req.onsuccess = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains('kv')) return;
    const get = db.transaction('kv', 'readonly').objectStore('kv').get('cnicQueue');
    get.onsuccess = async () => {
      const q = get.result;
      db.transaction('kv', 'readwrite').objectStore('kv').delete('cnicQueue');
      if (q && q.images && q.images.length && Date.now() - q.at < 10 * 60000) await placeScans(q.images);
    };
  };
})();

