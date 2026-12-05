// Event forms UI (Birth now; Marriage/Death when their papers arrive). Shared by the PC app and the phone app.
import { h, icon, toast, modal } from '../ui.js';
import { TEMPLATES, EVENT_KINDS, cnicFmt } from '../../forms/templates.js';

// ------------------------------------------------------------------ phonetic Urdu keyboard
// Standard Pakistani phonetic layout: type Latin keys, get Urdu letters (no Urdu keyboard needed).
const PHONETIC = {
  a: 'ا', b: 'ب', c: 'چ', d: 'د', e: 'ع', f: 'ف', g: 'گ', h: 'ھ', i: 'ی', j: 'ج', k: 'ک', l: 'ل', m: 'م', n: 'ن', o: 'ہ', p: 'پ', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'ئ', v: 'ط', w: 'و', x: 'ش', y: 'ے', z: 'ز',
  A: 'آ', B: 'ب', C: 'ث', D: 'ڈ', E: 'ٰ', F: 'ف', G: 'غ', H: 'ح', I: 'ي', J: 'ض', K: 'خ', L: 'ل', M: 'م', N: 'ں', O: 'ۃ', P: 'ُ', Q: 'ق', R: 'ڑ', S: 'ص', T: 'ٹ', U: 'ء', V: 'ظ', W: 'ؤ', X: 'ژ', Y: 'ۓ', Z: 'ذ',
  ',': '،', '?': '؟', ';': '؛', '.': '۔',
};
export const urduKeys = {
  get on() { return localStorage.getItem('ss.urduKeys') === '1'; },
  set on(v) { localStorage.setItem('ss.urduKeys', v ? '1' : '0'); document.querySelectorAll('.urdu-toggle').forEach((b) => b.classList.toggle('on', !!v)); },
};
function attachUrdu(input) {
  input.addEventListener('keydown', (e) => {
    if (!urduKeys.on || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    const ch = PHONETIC[e.key];
    if (!ch) return;
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b, value } = input;
    input.value = value.slice(0, a) + ch + value.slice(b);
    input.selectionStart = input.selectionEnd = a + ch.length;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
export function urduToggle() {
  const b = h('button', { type: 'button', class: `btn sm urdu-toggle ${urduKeys.on ? 'on' : ''}`, title: 'Type Urdu with an English keyboard (a→ا, b→ب, k→ک, x→ش …)' }, 'اردو کی بورڈ');
  b.addEventListener('click', () => { urduKeys.on = !urduKeys.on; toast(urduKeys.on ? 'Urdu boxes: English keys type Urdu letters (phonetic)' : 'Urdu keyboard off', 'info', 2200); });
  return b;
}

// ------------------------------------------------------------------ small helpers
const getPath = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
function setPath(o, p, v) { const ks = p.split('.'); let x = o; ks.slice(0, -1).forEach((k) => { x[k] = x[k] && typeof x[k] === 'object' ? x[k] : {}; x = x[k]; }); x[ks[ks.length - 1]] = v; }
export const todayDmy = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`; };

function input(path, { ur = false, type = 'text', placeholder = '', cnic = false, max = 120 } = {}) {
  const el = h('input', { class: `input${ur ? ' urdu' : ''}`, type, placeholder, dir: ur ? 'rtl' : null, lang: ur ? 'ur' : null, maxlength: cnic ? 15 : max, dataset: { path, cnic: cnic ? '1' : '' }, inputmode: cnic ? 'numeric' : null, autocomplete: 'off' });
  if (ur) attachUrdu(el);
  if (cnic) el.addEventListener('input', () => { const pos = el.value.length; el.value = cnicFmt(el.value.replace(/\D/g, '').slice(0, 13)); if (pos === el.value.length) el.selectionStart = el.selectionEnd = pos; });
  return el;
}
const pairRow = (labelEn, labelUr, base, opts = {}) => h('div', { class: 'frow' },
  h('label', { class: 'flabel' }, h('span', {}, labelEn), h('span', { class: 'ulabel' }, labelUr)),
  input(`${base}En`, { placeholder: opts.phEn || 'English' }), input(`${base}Ur`, { ur: true, placeholder: opts.phUr || 'اردو' }));
const oneRow = (labelEn, labelUr, el) => h('div', { class: 'frow one' }, h('label', { class: 'flabel' }, h('span', {}, labelEn), h('span', { class: 'ulabel' }, labelUr)), el);
const radios = (path, options) => h('div', { class: 'radios' }, options.map(([v, l]) => h('label', { class: 'check' }, h('input', { type: 'radio', name: path, value: v, dataset: { path } }), l)));
const section = (title, ...kids) => h('section', { class: 'fsec card pad' }, h('h3', {}, title), ...kids);

const ADDRESS_FIELDS = [['village', 'City / village / mohalla', 'شہر/گاؤں/محلہ'], ['vc', 'Village council', 'ویلج کونسل'], ['uc', 'Union council', 'یونین کونسل'], ['tehsil', 'Tehsil', 'تحصیل'], ['district', 'District', 'ضلع']];
const RELATIONS = [['father', 'Father', 'والد'], ['mother', 'Mother', 'والدہ'], ['grandfather', 'Grandfather', 'دادا'], ['grandmother', 'Grandmother', 'دادی'], ['brother', 'Brother', 'بھائی'], ['uncle', 'Uncle', 'چچا'], ['other', 'Other', '']];

// ------------------------------------------------------------------ the birth form
/**
 * opts: { record, addresses, office, persons:[{id,name}], defaultPerson, onSaveAddress(addr), onSaveOffice(office), onSubmit(result) }
 * onSubmit receives { record, papers, collectionId, personName, print }.
 */
export function birthForm(container, opts) {
  const { addresses = [], persons = [] } = opts;
  const root = h('form', { class: 'eform', autocomplete: 'off' });
  root.addEventListener('submit', (e) => e.preventDefault());

  // --- save to person
  const personSel = h('select', { class: 'input', dataset: { role: 'person' } }, h('option', { value: '' }, 'New person (applicant’s name)'), persons.map((p) => h('option', { value: p.id }, p.name)));
  // --- address
  const addrSel = h('select', { class: 'input', id: 'addrPick' }, h('option', { value: '' }, addresses.length ? '— choose a saved address —' : 'No saved addresses yet'), addresses.map((a) => h('option', { value: a.id }, a.label)));
  addrSel.addEventListener('change', () => {
    const a = addresses.find((x) => String(x.id) === addrSel.value);
    if (!a) return;
    for (const [k] of ADDRESS_FIELDS) for (const L of ['En', 'Ur']) setVal(`address.${k}${L}`, a[`${k}${L}`] || '');
    if (!val('child.districtEn')) setVal('child.districtEn', a.districtEn || '');
    if (!val('child.districtUr')) setVal('child.districtUr', a.districtUr || '');
    toast('Address filled', 'success', 1200);
  });
  const saveAddr = h('button', { type: 'button', class: 'btn sm', onclick: async () => {
    const a = {};
    for (const [k] of ADDRESS_FIELDS) for (const L of ['En', 'Ur']) a[`${k}${L}`] = val(`address.${k}${L}`);
    if (!Object.values(a).some(Boolean)) { toast('Fill the address first', 'error'); return; }
    const saved = await opts.onSaveAddress?.(a);
    if (saved?.id && !addresses.some((x) => x.id === saved.id)) { addresses.push(saved); addrSel.append(h('option', { value: saved.id }, saved.label)); }
    if (saved?.id) addrSel.value = String(saved.id);
    toast('Address saved — pick it from the list next time', 'success');
  } }, icon('plus'), 'Save this address');

  // --- relation select fills both languages
  const relSel = h('select', { class: 'input', dataset: { role: 'relation' } }, RELATIONS.map(([v, en]) => h('option', { value: v }, en)));
  relSel.addEventListener('change', () => { const r = RELATIONS.find((x) => x[0] === relSel.value); if (r && r[0] !== 'other') { setVal('applicant.relationEn', r[1]); setVal('applicant.relationUr', r[2]); } });

  root.append(
    h('div', { class: 'ftools' }, urduToggle(), h('span', { class: 'muted small' }, 'Fill English and Urdu boxes. Only names marked * are required.')),
    section('Save under', oneRow('Person / folder', 'فائل', personSel)),
    section('Address  ·  پتہ',
      h('div', { class: 'frow one' }, h('label', { class: 'flabel' }, h('span', {}, 'Saved addresses'), h('span', { class: 'ulabel' }, 'محفوظ پتے')), h('div', { class: 'row' }, addrSel, saveAddr)),
      ADDRESS_FIELDS.map(([k, en, ur]) => pairRow(en, ur, `address.${k}`))),
    section('Applicant  ·  درخواست دہندہ',
      pairRow('Applicant’s name *', 'درخواست دہندہ کا نام', 'applicant.name'),
      oneRow('CNIC No.', 'شناختی کارڈ نمبر', input('applicant.cnic', { cnic: true, placeholder: '00000-0000000-0' })),
      h('div', { class: 'frow' }, h('label', { class: 'flabel' }, h('span', {}, 'Relation to child'), h('span', { class: 'ulabel' }, 'رشتہ')), relSel, h('div', { class: 'row' }, input('applicant.relationEn', { placeholder: 'English' }), input('applicant.relationUr', { ur: true, placeholder: 'اردو' }))),
      pairRow('Applicant’s father (S/O)', 'ولدیت', 'applicant.father'),
      oneRow('Applicant’s mother', 'والدہ کا نام', input('applicant.motherUr', { ur: true, placeholder: 'اردو' })),
      oneRow('Mobile No.', 'موبائل نمبر', input('applicant.mobile', { type: 'tel', placeholder: '03xx-xxxxxxx', max: 20 }))),
    section('Child  ·  بچہ / بچی',
      pairRow('Child name *', 'بچے/بچی کا نام', 'child.name'),
      oneRow('Gender', 'جنس', radios('child.gender', [['m', 'Male  مرد'], ['f', 'Female  عورت']])),
      oneRow('Date of birth *', 'تاریخ پیدائش', input('child.dob', { type: 'date' })),
      pairRow('Religion', 'مذہب', 'child.religion'),
      h('div', { class: 'frow' }, h('label', { class: 'flabel' }, h('span', {}, 'Caste / siblings'), h('span', { class: 'ulabel' }, 'قوم / بہن بھائی')), input('child.qaumUr', { ur: true, placeholder: 'قوم' }), input('child.siblings', { type: 'number', placeholder: 'Brothers + sisters', max: 3 })),
      pairRow('District of birth', 'پیدائش کا ضلع', 'child.district'),
      oneRow('Place of birth', 'جائے پیدائش', radios('child.place', [['hospital', 'Hospital  ہسپتال'], ['home', 'Home  گھر'], ['health', 'Health centre  ہیلتھ سنٹر']])),
      pairRow('Hospital / place name', 'جگہ کا نام', 'child.placeName'),
      pairRow('Doctor / midwife', 'ڈاکٹر/دائی کا نام', 'child.doctor'),
      oneRow('Vaccinated', 'حفاظتی ٹیکے', radios('child.vaccinated', [['yes', 'Yes'], ['no', 'No']])),
      oneRow('Disability', 'معذوری', radios('child.disability', [['no', 'No'], ['deaf', 'Deaf'], ['physical', 'Physical'], ['mental', 'Mental'], ['other', 'Other']])),
      pairRow('Education', 'تعلیم', 'child.education'),
      oneRow('Twins', 'جڑواں', h('label', { class: 'check' }, h('input', { type: 'checkbox', dataset: { path: 'child.twins' } }), 'Yes, twins'))),
    section('Parents  ·  والدین',
      h('div', { class: 'muted small' }, 'If the applicant is the father, the father’s and grandfather’s details are filled from the applicant automatically.'),
      pairRow('Father name', 'والد کا نام', 'father.name'), oneRow('Father CNIC', 'والد کا شناختی کارڈ', input('father.cnic', { cnic: true, placeholder: '00000-0000000-0' })),
      pairRow('Mother name', 'والدہ کا نام', 'mother.name'), oneRow('Mother CNIC', 'والدہ کا شناختی کارڈ', input('mother.cnic', { cnic: true, placeholder: '00000-0000000-0' })),
      pairRow('Grandfather name', 'دادا کا نام', 'grandfather.name'), oneRow('Grandfather CNIC', 'دادا کا شناختی کارڈ', input('grandfather.cnic', { cnic: true, placeholder: '00000-0000000-0' }))),
    h('details', { class: 'fsec card pad' }, h('summary', {}, h('b', {}, 'Office use  ·  برائے دفتری استعمال')),
      oneRow('Dated', 'تاریخ', input('office.dated', { placeholder: 'dd-mm-yyyy', max: 20 })),
      oneRow('Form No.', 'فارم نمبر', input('office.formNo', { max: 30 })),
      oneRow('Registration', 'نارمل / لیٹ', radios('office.type', [['normal', 'Normal  نارمل'], ['late', 'Late  لیٹ']])),
      oneRow('Tracking ID', '', input('office.trackingId', { max: 40 })), oneRow('CRMS No.', '', input('office.crmsNo', { max: 40 })), oneRow('Issued on', '', input('office.issuedOn', { max: 20 })),
      oneRow('Secretary name', 'سیکرٹری کا نام', input('office.secretaryName')), oneRow('Village / neighbourhood council', 'ویلج / نائبر ہوڈ کونسل', input('office.vcName')), oneRow('District (office)', 'ضلع', input('office.district')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'rememberOffice', checked: true }), 'Remember the secretary / council / district for next forms')),
    h('div', { class: 'factions' }, h('button', { type: 'button', class: 'btn lg', onclick: () => opts.onCancel?.() }, 'Cancel'), h('button', { type: 'button', class: 'btn primary lg', id: 'formSubmit', onclick: submit }, icon('check'), 'Submit')));
  container.append(root);

  // --- value helpers
  const field = (p) => root.querySelector(`[data-path="${p}"]:not([type=radio])`);
  function val(p) { const f = field(p); return f ? f.value.trim() : ''; }
  function setVal(p, v) { const f = field(p); if (f) f.value = v ?? ''; }
  function collect() {
    const r = {};
    for (const el of root.querySelectorAll('[data-path]')) {
      const p = el.dataset.path;
      if (el.type === 'radio') { if (el.checked) setPath(r, p, el.value); else if (getPath(r, p) === undefined) setPath(r, p, ''); }
      else if (el.type === 'checkbox') setPath(r, p, el.checked);
      else setPath(r, p, el.dataset.cnic ? el.value.replace(/\D/g, '') : el.value.trim());
    }
    r.applicant.relation = relSel.value;
    return r;
  }
  function fill(r) {
    for (const el of root.querySelectorAll('[data-path]')) {
      const v = getPath(r, el.dataset.path);
      if (el.type === 'radio') el.checked = v === el.value;
      else if (el.type === 'checkbox') el.checked = !!v;
      else el.value = el.dataset.cnic ? cnicFmt(v || '') : (v ?? '');
    }
    if (r.applicant?.relation) relSel.value = r.applicant.relation;
  }

  // defaults
  const office = opts.office || {};
  fill(opts.record || {
    applicant: { relation: 'father', relationEn: 'Father', relationUr: 'والد' },
    child: { religionEn: 'Islam', religionUr: 'اسلام', vaccinated: 'yes', disability: 'no', place: 'hospital', gender: '' },
    office: { dated: todayDmy(), type: 'normal', secretaryName: office.secretaryName || '', vcName: office.vcName || '', district: office.district || '' },
  });
  if (opts.collectionId) personSel.value = String(opts.collectionId);

  function submit() {
    const r = collect();
    // the applicant is usually the father: copy what was not typed
    if (r.applicant.relation === 'father') {
      for (const L of ['En', 'Ur']) {
        if (!r.father[`name${L}`]) r.father[`name${L}`] = r.applicant[`name${L}`];
        if (!r.grandfather[`name${L}`]) r.grandfather[`name${L}`] = r.applicant[`father${L}`];
      }
      if (!r.father.cnic) r.father.cnic = r.applicant.cnic;
    }
    if (r.applicant.relation === 'mother') {
      for (const L of ['En', 'Ur']) if (!r.mother[`name${L}`]) r.mother[`name${L}`] = r.applicant[`name${L}`];
      if (!r.mother.cnic) r.mother.cnic = r.applicant.cnic;
    }
    const missing = [];
    if (!r.child.nameEn && !r.child.nameUr) missing.push('child name');
    if (!r.applicant.nameEn && !r.applicant.nameUr) missing.push('applicant name');
    if (!r.child.dob) missing.push('date of birth');
    if (missing.length) { toast(`Please fill: ${missing.join(', ')}`, 'error', 4000); return; }
    if (root.querySelector('#rememberOffice')?.checked) opts.onSaveOffice?.({ secretaryName: r.office.secretaryName, vcName: r.office.vcName, district: r.office.district });
    r.bayan = r.bayan || opts.record?.bayan;
    r.family = r.family || opts.record?.family;
    printDialog('birth', autoFill(r, opts.record), (res) => opts.onSubmit({ ...res, collectionId: Number(personSel.value) || null, personName: r.applicant.nameEn || r.applicant.nameUr }));
  }
  return { collect, fill, root };
}

/** Fill the Bayan Halfi and family composition tables from the form (keeps earlier edits). */
export function autoFill(r, previous) {
  const child = { nameUr: r.child.nameUr || r.child.nameEn, wildiyatUr: r.father.nameUr || r.father.nameEn || r.applicant.nameUr, dob: r.child.dob };
  if (!previous?.bayan?.children?.length) r.bayan = { purposeUr: 'ب فارم', witnesses: [{}, {}], ...(r.bayan || {}), children: [child] };
  if (!r.bayan.witnesses) r.bayan.witnesses = [{}, {}];
  if (!previous?.family?.members?.length) {
    const son = r.child.gender === 'f' ? 'بیٹی' : 'بیٹا';
    const rel = r.applicant.relation;
    const members = rel === 'mother'
      ? [{ nameUr: r.father.nameUr, relationUr: 'شوہر', cnic: r.father.cnic }, { nameUr: r.mother.nameUr, relationUr: 'خود', cnic: r.mother.cnic }]
      : rel === 'father'
        ? [{ nameUr: r.father.nameUr, relationUr: 'خود', cnic: r.father.cnic }, { nameUr: r.mother.nameUr, relationUr: 'زوجہ', cnic: r.mother.cnic }]
        : [{ nameUr: r.father.nameUr, relationUr: 'والد', cnic: r.father.cnic }, { nameUr: r.mother.nameUr, relationUr: 'والدہ', cnic: r.mother.cnic }];
    members.push({ nameUr: r.child.nameUr || r.child.nameEn, relationUr: son, dob: r.child.dob, cnic: '' });
    r.family = { members: members.filter((m) => m.nameUr) };
  }
  return r;
}

// ------------------------------------------------------------------ "which papers to print" + auto-filled tables
export function printDialog(kind, record, done) {
  const papers = EVENT_KINDS[kind].papers;
  const checks = Object.fromEntries(papers.map((p) => [p, h('input', { type: 'checkbox', checked: true, dataset: { paper: p } })]));
  const table = (rows, cols, max) => {
    const tb = h('tbody');
    const add = (row = {}) => {
      if (tb.children.length >= max) { toast(`At most ${max} rows on the form`, 'info'); return; }
      tb.append(h('tr', {}, cols.map(([k, ph, o = {}]) => h('td', {}, (() => { const i = input(k, { ur: o.ur, type: o.type || 'text', placeholder: ph, cnic: o.cnic }); i.value = o.cnic ? cnicFmt(row[k] || '') : (row[k] || ''); return i; })())),
        h('td', {}, h('button', { type: 'button', class: 'btn ghost icon sm', title: 'Remove', onclick: (e) => e.currentTarget.closest('tr').remove() }, icon('x')))));
    };
    rows.forEach(add);
    const read = () => [...tb.children].map((tr) => Object.fromEntries([...tr.querySelectorAll('input')].map((i) => [i.dataset.path, i.dataset.cnic ? i.value.replace(/\D/g, '') : i.value.trim()]))).filter((x) => Object.values(x).some(Boolean));
    const el = h('div', { class: 'ftable' }, h('table', {}, h('thead', {}, h('tr', {}, cols.map(([, ph]) => h('th', {}, ph)), h('th'))), tb),
      h('button', { type: 'button', class: 'btn sm', onclick: () => add() }, icon('plus'), 'Add row'));
    return { el, read };
  };
  const children = table(record.bayan.children || [], [['nameUr', 'نام', { ur: true }], ['wildiyatUr', 'ولدیت', { ur: true }], ['dob', 'Date of birth', { type: 'date' }]], 6);
  const members = table(record.family.members || [], [['nameUr', 'نام', { ur: true }], ['dob', 'Date of birth', { type: 'date' }], ['relationUr', 'رشتہ', { ur: true }], ['cnic', 'CNIC', { cnic: true }]], 13);
  const purpose = input('purposeUr', { ur: true }); purpose.value = record.bayan.purposeUr || '';
  const wit = [0, 1].map((i) => { const n = input('nameUr', { ur: true, placeholder: `گواہ ${i + 1} کا نام` }); const c = input('cnic', { cnic: true, placeholder: 'CNIC' }); n.value = record.bayan.witnesses?.[i]?.nameUr || ''; c.value = cnicFmt(record.bayan.witnesses?.[i]?.cnic || ''); return { n, c }; });
  const result = (print) => {
    record.bayan = { purposeUr: purpose.value.trim(), children: children.read(), witnesses: wit.map((w) => ({ nameUr: w.n.value.trim(), cnic: w.c.value.replace(/\D/g, '') })) };
    record.family = { members: members.read() };
    return { record, papers: papers.filter((p) => checks[p].checked), print };
  };
  modal({
    title: 'Print which forms?', size: 'wide',
    body: h('div', { class: 'col eform' },
      h('div', { class: 'paper-checks' }, papers.map((p) => h('label', { class: 'check paper' }, checks[p], h('span', {}, h('b', {}, TEMPLATES[p].title), h('span', { class: 'ulabel' }, TEMPLATES[p].titleUr))))),
      h('details', { open: true }, h('summary', {}, h('b', {}, 'Bayan Halfi — children & witnesses (filled automatically)')),
        oneRow('Needed for', 'کے سلسلے میں درکار', purpose), children.el,
        wit.map((w, i) => h('div', { class: 'frow' }, h('label', { class: 'flabel' }, h('span', {}, `Witness ${i + 1}`), h('span', { class: 'ulabel' }, `گواہ ${i + 1}`)), w.n, w.c))),
      h('details', {}, h('summary', {}, h('b', {}, 'Family composition — members (filled automatically)')), members.el)),
    actions: [
      { label: 'Cancel' },
      { label: 'Save only', onClick: () => done(result(false)) },
      { label: 'Print & save', primary: true, onClick: () => done(result(true)) },
    ],
  });
}

// ------------------------------------------------------------------ address book editor
export function addressDialog(a, onSave) {
  const box = h('div', { class: 'col eform' });
  const fields = {};
  box.append(h('label', { class: 'field' }, 'Name of this address (shown in the list)', (fields.label = h('input', { class: 'input', value: a?.label || '', placeholder: 'e.g. Jangal Khel, Kohat' }))));
  for (const [k, en, ur] of ADDRESS_FIELDS) {
    const e = input(`${k}En`, { placeholder: en }); e.value = a?.[`${k}En`] || '';
    const u = input(`${k}Ur`, { ur: true, placeholder: ur }); u.value = a?.[`${k}Ur`] || '';
    fields[`${k}En`] = e; fields[`${k}Ur`] = u;
    box.append(h('div', { class: 'frow' }, h('label', { class: 'flabel' }, h('span', {}, en), h('span', { class: 'ulabel' }, ur)), e, u));
  }
  modal({ title: a?.id ? 'Edit address' : 'New address', size: 'wide', body: h('div', { class: 'col' }, h('div', { class: 'row' }, urduToggle()), box),
    actions: [{ label: 'Cancel' }, { label: 'Save', primary: true, onClick: async () => { const out = { id: a?.id }; for (const [k, el] of Object.entries(fields)) out[k] = el.value.trim(); await onSave(out); } }] });
}

export { EVENT_KINDS, ADDRESS_FIELDS };
