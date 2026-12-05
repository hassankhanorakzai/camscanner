// Print page for event forms. Data comes from:
//  - the phone app: IndexedDB 'smartscan' → kv 'formsQueue' (?from=<return hash>)
//  - the desktop app: window.renderForms(job) called by SmartScan
import { renderPages } from './render.js';

const $ = (s) => document.querySelector(s);
let ready = false;

async function show(job) {
  $('#title').textContent = job.title || 'Forms';
  $('#msg').textContent = '';
  const pages = await renderPages($('#pages'), job.record, job.papers || []);
  if (!pages.length) $('#msg').textContent = 'Nothing selected to print.';
  fitScreen();
  ready = true;
  return pages.length;
}
function fitScreen() { document.documentElement.style.setProperty('--fit', String(Math.min(1, (window.innerWidth - 16) / 794))); }
window.addEventListener('resize', fitScreen);

// desktop (and tests): called with { title, record, papers }
window.renderForms = show;
window.formsReady = () => ready;
$('#print').addEventListener('click', () => window.print());

const params = new URLSearchParams(location.search);
if (params.get('render') === '1') document.body.classList.add('render'); // PC: page-sized snapshots for the library
const from = params.get('from');
if (from !== null && /^#\/[\w/-]*$/.test(from)) {
  const back = $('#back');
  back.hidden = false;
  back.href = `../${from}`; // the phone app lives one folder up (app/index.html)
  const req = indexedDB.open('smartscan', 1);
  req.onsuccess = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains('kv')) { $('#msg').textContent = 'Nothing to print.'; return; }
    const get = db.transaction('kv', 'readonly').objectStore('kv').get('formsQueue');
    get.onsuccess = async () => {
      if (!get.result) { $('#msg').textContent = 'Nothing to print. Go back and press Print again.'; return; }
      await show(get.result);
      if (params.get('auto') === '1') setTimeout(() => window.print(), 400);
    };
  };
}
