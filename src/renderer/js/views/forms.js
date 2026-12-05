import { h, icon, fmt, toast, confirmDialog } from '../ui.js';
import { api, navigate, loadSettings, state } from '../core.js';
import { FORMS, eventTitle, addressDialog, EVENT_KINDS } from '../forms/event-form.js';
import { leaveGuard } from '../app.js';

// Event forms: #/forms (home) · #/forms/new/birth · #/forms/edit/<id> · #/forms/addresses
export default async function formsView(view, params) {
  const [mode, arg] = params;
  if (mode === 'new' || mode === 'edit') return formScreen(view, mode, arg);
  if (mode === 'addresses') return addressesScreen(view);
  return homeScreen(view);
}

async function homeScreen(view) {
  const list = h('div', { class: 'card list' });
  const search = h('input', { class: 'input', placeholder: 'Search by name, CNIC, address…' });
  view.append(
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Event forms'), h('div', { class: 'sub' }, 'Birth, marriage and death registration — fill once, print every paper filled in, saved under the person.')),
      h('div', { class: 'spacer' }), h('button', { class: 'btn', onclick: () => navigate('#/forms/addresses') }, icon('home'), 'Saved addresses')),
    h('div', { class: 'event-kinds' }, Object.entries(EVENT_KINDS).map(([k, e]) => h('div', { class: `card event-kind ${e.pending ? 'disabled' : ''}`, id: `new-${k}`, onclick: () => (e.pending ? toast(`${e.title}: send me the ${e.title.toLowerCase()} forms and they will be added here.`, 'info', 5000) : navigate(`#/forms/new/${k}`)) },
      h('div', { class: 'ic' }, { birth: '👶', marriage: '💍', death: '🕊' }[k]),
      h('div', {}, h('div', { style: { fontWeight: 700, fontSize: '17px' } }, `${e.title}  ·  `, h('span', { class: 'ulabel', style: { fontSize: '17px' } }, e.titleUr)),
        h('div', { class: 'muted small' }, e.pending ? 'Forms not added yet' : `New form · prints ${e.papers.length} papers`))))),
    h('div', { class: 'toolbar' }, h('div', { class: 'search grow' }, icon('search'), search)), list);
  async function load() {
    const rows = await api('forms:events', { search: search.value });
    list.innerHTML = '';
    if (!rows.length) { list.append(h('div', { class: 'empty' }, icon('file'), h('h3', {}, 'No forms yet'), h('p', {}, 'Click Birth, Death or Marriage to fill the first one.'))); return; }
    for (const e of rows) {
      list.append(h('div', { class: 'list-item' },
        h('span', { class: 'avatar' }, { birth: 'B', marriage: 'M', death: 'D' }[e.kind] || '?'),
        h('div', { class: 'grow' }, h('div', { style: { fontWeight: 600 } }, e.title), h('div', { class: 'muted small' }, `${e.collectionName || '—'} · ${fmt.datetime(e.createdAt)}${e.source === 'phone' ? ' · from phone' : ''}`)),
        h('button', { class: 'btn sm', onclick: () => api('forms:print', { record: e.record, papers: e.papers.length ? e.papers : EVENT_KINDS[e.kind].papers, title: e.title }).catch((x) => toast(x.message, 'error')) }, icon('printer'), 'Print'),
        h('button', { class: 'btn sm', onclick: () => navigate(`#/forms/edit/${e.id}`) }, icon('edit'), 'Open'),
        e.documentId ? h('button', { class: 'btn sm', title: 'Saved pages', onclick: () => navigate(`#/doc/${e.documentId}`) }, icon('file')) : null,
        h('button', { class: 'btn sm danger', title: 'Delete record', onclick: async () => { if (await confirmDialog('Delete this record?', 'The saved form pages stay in the person’s folder.', { okLabel: 'Delete', danger: true })) { await api('forms:deleteEvent', e.id); load(); } } }, icon('trash'))));
    }
  }
  let t; search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 200); });
  await load();
}

async function formScreen(view, mode, arg) {
  const existing = mode === 'edit' ? await api('forms:event', Number(arg)) : null;
  const kind = existing?.kind || arg || 'birth';
  if (!FORMS[kind]) { view.append(h('div', { class: 'banner info' }, `Unknown form: ${kind}`)); return null; }
  const ek = EVENT_KINDS[kind];
  const heads = { birth: 'پیدائش اندراج', death: 'وفات اندراج', marriage: 'نکاح / شادی اندراج' };
  const [addresses, persons, settings] = await Promise.all([api('forms:addresses'), api('collections:list', {}), state.settings ? Promise.resolve(state.settings) : loadSettings()]);
  view.append(h('div', { class: 'page-head' }, h('button', { class: 'btn ghost icon', onclick: () => navigate('#/forms') }, icon('chevL')),
    h('div', {}, h('h1', { style: { color: ek.color } }, existing ? existing.title : `${ek.title} registration  ·  `, existing ? null : h('span', { class: 'ulabel', style: { fontSize: '22px' } }, heads[kind])),
      h('div', { class: 'sub' }, `Fill the application form once — prints ${ek.papers.length} papers filled in; anything else stays blank for handwriting.`))));
  let dirty = false;
  view.addEventListener('input', () => { dirty = true; });
  leaveGuard.fn = async () => !dirty || confirmDialog('Leave this form?', 'What you typed will be lost.', { okLabel: 'Leave', danger: true });
  FORMS[kind](view, {
    record: existing?.record, addresses, persons, collectionId: existing?.collectionId,
    office: settings.formsOffice || {},
    onSaveAddress: (a) => api('forms:saveAddress', a),
    onSaveOffice: (o) => { api('settings:set', { formsOffice: o }).then(loadSettings).catch(() => {}); },
    onCancel: () => navigate('#/forms'),
    onSubmit: async ({ record, papers, collectionId, personName, print }) => {
      if (print && papers.length) api('forms:print', { record, papers, title: eventTitle(kind, record) }).catch((x) => toast(x.message, 'error'));
      toast('Saving the filled forms under the person…', 'info', 2500);
      const ev = await api('forms:save', { id: existing?.id, kind, record, papers, collectionId, personName });
      dirty = false; leaveGuard.fn = null;
      toast(`Saved “${ev.title}” under ${ev.collectionName}`, 'success', 4000);
      navigate('#/forms');
    },
  });
  return () => { leaveGuard.fn = null; };
}

async function addressesScreen(view) {
  const list = h('div', { class: 'card list' });
  view.append(h('div', { class: 'page-head' }, h('button', { class: 'btn ghost icon', onclick: () => navigate('#/forms') }, icon('chevL')),
    h('div', {}, h('h1', {}, 'Saved addresses'), h('div', { class: 'sub' }, 'Enter addresses once; pick them from the list on every form.')), h('div', { class: 'spacer' }),
    h('button', { class: 'btn primary', id: 'newAddress', onclick: () => addressDialog(null, async (a) => { await api('forms:saveAddress', a); load(); }) }, icon('plus'), 'New address')), list);
  async function load() {
    const rows = await api('forms:addresses');
    list.innerHTML = '';
    if (!rows.length) { list.append(h('div', { class: 'empty' }, icon('home'), h('h3', {}, 'No saved addresses'), h('p', {}, 'Add your villages / mohallas with their council, tehsil and district.'))); return; }
    for (const a of rows) {
      list.append(h('div', { class: 'list-item' }, icon('home'), h('div', { class: 'grow' }, h('b', {}, a.label),
        h('div', { class: 'small muted' }, [a.villageEn, a.vcEn, a.ucEn, a.tehsilEn, a.districtEn].filter(Boolean).join(' · ')),
        h('div', { class: 'ulabel' }, [a.villageUr, a.vcUr, a.ucUr, a.tehsilUr, a.districtUr].filter(Boolean).join('، '))),
      h('button', { class: 'btn sm', onclick: () => addressDialog(a, async (x) => { await api('forms:saveAddress', x); load(); }) }, icon('edit'), 'Edit'),
      h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmDialog('Delete this address?', a.label, { okLabel: 'Delete', danger: true })) { await api('forms:deleteAddress', a.id); load(); } } }, icon('trash'))));
    }
  }
  await load();
}
