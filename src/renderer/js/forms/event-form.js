// Event forms UI (Birth, Death, Marriage). Shared by the PC app and the phone app.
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

// ------------------------------------------------------------------ generic form engine
const cnicRow = (labelEn, labelUr, path) => oneRow(labelEn, labelUr, input(path, { cnic: true, placeholder: '00000-0000000-0' }));
const urRow = (labelEn, labelUr, path, ph = 'اردو') => oneRow(labelEn, labelUr, input(path, { ur: true, placeholder: ph }));
const dateRow = (labelEn, labelUr, path) => oneRow(labelEn, labelUr, input(path, { type: 'date' }));

function addressSection(ctx, prefix, title, { mohalla = false } = {}) {
  const sel = h('select', { class: 'input addr-pick', id: ctx.addrSelects.length ? null : 'addrPick' }, h('option', { value: '' }, ctx.addresses.length ? '— choose a saved address —' : 'No saved addresses yet'), ctx.addresses.map((a) => h('option', { value: a.id }, a.label)));
  ctx.addrSelects.push(sel);
  sel.addEventListener('change', () => {
    const a = ctx.addresses.find((x) => String(x.id) === sel.value);
    if (!a) return;
    for (const [k] of ADDRESS_FIELDS) for (const L of ['En', 'Ur']) ctx.setVal(`${prefix}.${k}${L}`, a[`${k}${L}`] || '');
    ctx.onAddressPicked?.(a, prefix);
    toast('Address filled', 'success', 1200);
  });
  const save = h('button', { type: 'button', class: 'btn sm', onclick: async () => {
    const a = {};
    for (const [k] of ADDRESS_FIELDS) for (const L of ['En', 'Ur']) a[`${k}${L}`] = ctx.val(`${prefix}.${k}${L}`);
    if (!Object.values(a).some(Boolean)) { toast('Fill the address first', 'error'); return; }
    const saved = await ctx.opts.onSaveAddress?.(a);
    if (saved?.id && !ctx.addresses.some((x) => x.id === saved.id)) { ctx.addresses.push(saved); ctx.addrSelects.forEach((s2) => s2.append(h('option', { value: saved.id }, saved.label))); }
    if (saved?.id) sel.value = String(saved.id);
    toast('Address saved — pick it from the list next time', 'success');
  } }, icon('plus'), 'Save this address');
  return section(title,
    h('div', { class: 'frow one' }, h('label', { class: 'flabel' }, h('span', {}, 'Saved addresses'), h('span', { class: 'ulabel' }, 'محفوظ پتے')), h('div', { class: 'row' }, sel, save)),
    ADDRESS_FIELDS.map(([k, en, ur]) => pairRow(en, ur, `${prefix}.${k}`)),
    mohalla ? urRow('Mohalla', 'محلہ', `${prefix}.mohallaUr`) : null);
}

function officeSection(ctx, { tracking = true } = {}) {
  return h('details', { class: 'fsec card pad' }, h('summary', {}, h('b', {}, 'Office use  ·  برائے دفتری استعمال')),
    tracking ? oneRow('Dated', 'تاریخ', input('office.dated', { placeholder: 'dd-mm-yyyy', max: 20 })) : null,
    oneRow('Form No.', 'فارم نمبر', input('office.formNo', { max: 30 })),
    oneRow('Registration', 'نارمل / لیٹ', radios('office.type', [['normal', 'Normal  نارمل'], ['late', 'Late  لیٹ']])),
    tracking ? [oneRow('Tracking ID', '', input('office.trackingId', { max: 40 })), oneRow('Issued on', '', input('office.issuedOn', { max: 20 }))] : null,
    oneRow('CRMS No.', '', input('office.crmsNo', { max: 40 })),
    oneRow('Secretary name', 'سیکرٹری کا نام', input('office.secretaryName')), oneRow('Village / neighbourhood council', 'ویلج / نائبر ہوڈ کونسل', input('office.vcName')), oneRow('District (office)', 'ضلع', input('office.district')),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', class: 'remember-office', checked: true }), 'Remember the secretary / council / district for next forms'));
}

function statementSection(ctx, { relation = false } = {}) {
  return section('Applicant’s statement  ·  درخواست دہندہ کا بیان حلفی',
    pairRow('Applicant name *', 'درخواست دہندہ کا نام', 'applicant.name'),
    pairRow('Applicant’s father (S/O)', 'ولدیت', 'applicant.father'),
    relation ? urRow('Relation', 'رشتہ', 'applicant.relationUr') : null,
    cnicRow('CNIC No.', 'شناختی کارڈ نمبر', 'applicant.cnic'),
    oneRow('Mobile No.', 'موبائل نمبر', input('applicant.mobile', { type: 'tel', placeholder: '03xx-xxxxxxx', max: 20 })));
}

/**
 * One engine for all event forms.
 * spec: { kind, title, sections(ctx) → nodes, defaults(office) → record, prepare(record) → missing[] }
 * opts: { record, addresses, office, persons, collectionId, onSaveAddress, onSaveOffice, onSubmit, onCancel }
 */
function makeForm(container, opts, spec) {
  const root = h('form', { class: `eform ev-${spec.kind}`, autocomplete: 'off', style: { '--ev': EVENT_KINDS[spec.kind].color } });
  root.addEventListener('submit', (e) => e.preventDefault());
  const ctx = { opts, addresses: [...(opts.addresses || [])], addrSelects: [], extra: {} };
  const field = (p) => root.querySelector(`[data-path="${p}"]:not([type=radio])`);
  ctx.val = (p) => { const f = field(p); return f ? f.value.trim() : ''; };
  ctx.setVal = (p, v) => { const f = field(p); if (f) f.value = v ?? ''; };
  const personSel = h('select', { class: 'input', dataset: { role: 'person' } }, h('option', { value: '' }, spec.newPersonLabel || 'New person (applicant’s name)'), (opts.persons || []).map((p) => h('option', { value: p.id }, p.name)));
  root.append(...[
    h('div', { class: 'ftools' }, urduToggle(), h('span', { class: 'muted small' }, 'Fill the English and Urdu boxes of the application form. The other papers fill themselves; anything else stays blank for handwriting.')),
    section('Save under', oneRow('Person / folder', 'فائل', personSel)),
    spec.sections(ctx),
    h('div', { class: 'factions' }, h('button', { type: 'button', class: 'btn lg', onclick: () => opts.onCancel?.() }, 'Cancel'), h('button', { type: 'button', class: 'btn primary lg', id: 'formSubmit', onclick: submit }, icon('check'), 'Submit'))].flat(Infinity).filter(Boolean));
  container.append(root);

  function collect() {
    const r = {};
    for (const el of root.querySelectorAll('[data-path]')) {
      const p = el.dataset.path;
      if (el.type === 'radio') { if (el.checked) setPath(r, p, el.value); else if (getPath(r, p) === undefined) setPath(r, p, ''); }
      else if (el.type === 'checkbox') setPath(r, p, el.checked);
      else setPath(r, p, el.dataset.cnic ? el.value.replace(/\D/g, '') : el.value.trim());
    }
    for (const sel of root.querySelectorAll('select[data-rel]')) setPath(r, sel.dataset.rel, sel.value);
    return r;
  }
  function fill(r) {
    for (const el of root.querySelectorAll('[data-path]')) {
      const v = getPath(r, el.dataset.path);
      if (el.type === 'radio') el.checked = v === el.value;
      else if (el.type === 'checkbox') el.checked = !!v;
      else el.value = el.dataset.cnic ? cnicFmt(v || '') : (v ?? '');
    }
    for (const sel of root.querySelectorAll('select[data-rel]')) { const v = getPath(r, sel.dataset.rel); if (v) sel.value = v; }
  }
  const office = opts.office || {};
  fill(opts.record || spec.defaults({ dated: todayDmy(), type: 'normal', secretaryName: office.secretaryName || '', vcName: office.vcName || '', district: office.district || '' }));
  if (opts.collectionId) personSel.value = String(opts.collectionId);

  function submit() {
    const r = collect();
    const missing = spec.prepare(r);
    if (missing.length) { toast(`Please fill: ${missing.join(', ')}`, 'error', 4000); return; }
    if (root.querySelector('.remember-office')?.checked) opts.onSaveOffice?.({ secretaryName: r.office?.secretaryName || '', vcName: r.office?.vcName || '', district: r.office?.district || '' });
    printDialog(spec.kind, r, (res) => opts.onSubmit({ ...res, collectionId: Number(personSel.value) || null, personName: spec.personName(r) }));
  }
  return { collect, fill, root };
}

// ------------------------------------------------------------------ BIRTH
export function birthForm(container, opts) {
  return makeForm(container, opts, {
    kind: 'birth',
    personName: (r) => r.applicant.nameEn || r.applicant.nameUr,
    defaults: (office) => ({ applicant: { relation: 'father', relationEn: 'Father', relationUr: 'والد' }, child: { religionEn: 'Islam', religionUr: 'اسلام', vaccinated: 'yes', disability: 'no', place: 'hospital' }, office }),
    sections: (ctx) => {
      const rel = h('select', { class: 'input', dataset: { rel: 'applicant.relation' } }, RELATIONS.map(([v, en]) => h('option', { value: v }, en)));
      rel.addEventListener('change', () => { const x = RELATIONS.find((y) => y[0] === rel.value); if (x && x[0] !== 'other') { ctx.setVal('applicant.relationEn', x[1]); ctx.setVal('applicant.relationUr', x[2]); } });
      ctx.onAddressPicked = (a) => { if (!ctx.val('child.districtEn')) ctx.setVal('child.districtEn', a.districtEn || ''); if (!ctx.val('child.districtUr')) ctx.setVal('child.districtUr', a.districtUr || ''); };
      return [
        addressSection(ctx, 'address', 'Address  ·  پتہ'),
        section('Applicant  ·  درخواست دہندہ',
          pairRow('Applicant’s name *', 'درخواست دہندہ کا نام', 'applicant.name'),
          cnicRow('CNIC No.', 'شناختی کارڈ نمبر', 'applicant.cnic'),
          h('div', { class: 'frow' }, h('label', { class: 'flabel' }, h('span', {}, 'Relation to child'), h('span', { class: 'ulabel' }, 'رشتہ')), rel, h('div', { class: 'row' }, input('applicant.relationEn', { placeholder: 'English' }), input('applicant.relationUr', { ur: true, placeholder: 'اردو' }))),
          pairRow('Applicant’s father (S/O)', 'ولدیت', 'applicant.father'),
          oneRow('Mobile No.', 'موبائل نمبر', input('applicant.mobile', { type: 'tel', placeholder: '03xx-xxxxxxx', max: 20 }))),
        section('Child  ·  بچہ / بچی',
          pairRow('Child name *', 'بچے/بچی کا نام', 'child.name'),
          oneRow('Gender', 'جنس', radios('child.gender', [['m', 'Male  مرد'], ['f', 'Female  عورت']])),
          dateRow('Date of birth *', 'تاریخ پیدائش', 'child.dob'),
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
          pairRow('Father name', 'والد کا نام', 'father.name'), cnicRow('Father CNIC', 'والد کا شناختی کارڈ', 'father.cnic'),
          pairRow('Mother name', 'والدہ کا نام', 'mother.name'), cnicRow('Mother CNIC', 'والدہ کا شناختی کارڈ', 'mother.cnic'),
          pairRow('Grandfather name', 'دادا کا نام', 'grandfather.name'), cnicRow('Grandfather CNIC', 'دادا کا شناختی کارڈ', 'grandfather.cnic')),
        officeSection(ctx),
      ];
    },
    prepare: (r) => {
      if (r.applicant.relation === 'father') {
        for (const L of ['En', 'Ur']) { if (!r.father[`name${L}`]) r.father[`name${L}`] = r.applicant[`name${L}`]; if (!r.grandfather[`name${L}`]) r.grandfather[`name${L}`] = r.applicant[`father${L}`]; }
        if (!r.father.cnic) r.father.cnic = r.applicant.cnic;
      }
      if (r.applicant.relation === 'mother') { for (const L of ['En', 'Ur']) if (!r.mother[`name${L}`]) r.mother[`name${L}`] = r.applicant[`name${L}`]; if (!r.mother.cnic) r.mother.cnic = r.applicant.cnic; }
      const m = [];
      if (!r.child.nameEn && !r.child.nameUr) m.push('child name');
      if (!r.applicant.nameEn && !r.applicant.nameUr) m.push('applicant name');
      if (!r.child.dob) m.push('date of birth');
      if (!m.length) autoFill(r);
      return m;
    },
  });
}

/** Birth: fill the Bayan Halfi children table and the family composition from the form. */
export function autoFill(r) {
  const child = { nameUr: r.child.nameUr || r.child.nameEn, wildiyatUr: r.father.nameUr || r.father.nameEn || r.applicant.nameUr, dob: r.child.dob };
  r.bayan = { purposeUr: '', witnesses: [], children: [child] };
  const son = r.child.gender === 'f' ? 'بیٹی' : 'بیٹا';
  const rel = r.applicant.relation;
  const members = rel === 'mother'
    ? [{ nameUr: r.father.nameUr, relationUr: 'شوہر', cnic: r.father.cnic }, { nameUr: r.mother.nameUr, relationUr: 'خود', cnic: r.mother.cnic }]
    : rel === 'father'
      ? [{ nameUr: r.father.nameUr, relationUr: 'خود', cnic: r.father.cnic }, { nameUr: r.mother.nameUr, relationUr: 'زوجہ', cnic: r.mother.cnic }]
      : [{ nameUr: r.father.nameUr, relationUr: 'والد', cnic: r.father.cnic }, { nameUr: r.mother.nameUr, relationUr: 'والدہ', cnic: r.mother.cnic }];
  members.push({ nameUr: r.child.nameUr || r.child.nameEn, relationUr: son, dob: r.child.dob, cnic: '' });
  r.family = { members: members.filter((m) => m.nameUr) };
  return r;
}

// ------------------------------------------------------------------ DEATH
export function deathForm(container, opts) {
  return makeForm(container, opts, {
    kind: 'death',
    newPersonLabel: 'New person (deceased’s name)',
    personName: (r) => r.deceased.nameEn || r.deceased.nameUr,
    defaults: (office) => ({ deceased: { religionUr: 'اسلام', nature: 'normal', reason: 'natural' }, office }),
    sections: (ctx) => [
      section('Applicant  ·  درخواست دہندہ',
        pairRow('Applicant name *', 'درخواست دہندہ کا نام', 'applicant.name'),
        cnicRow('CNIC No.', 'شناختی کارڈ نمبر', 'applicant.cnic'),
        urRow('Relation to deceased', 'درخواست دہندہ سے رشتہ', 'applicant.relationUr'),
        pairRow('Applicant’s father (S/O)', 'ولدیت', 'applicant.father'),
        oneRow('Mobile No.', 'موبائل نمبر', input('applicant.mobile', { type: 'tel', placeholder: '03xx-xxxxxxx', max: 20 }))),
      section('Deceased  ·  متوفی',
        pairRow('Deceased name *', 'متوفی کا نام', 'deceased.name'),
        cnicRow('CNIC No.', 'متوفی کا شناختی کارڈ', 'deceased.cnic'),
        oneRow('Gender', 'جنس', radios('deceased.gender', [['m', 'Male  مرد'], ['f', 'Female  عورت']])),
        h('div', { class: 'frow' }, h('label', { class: 'flabel' }, h('span', {}, 'Religion / caste'), h('span', { class: 'ulabel' }, 'مذہب / قوم')), input('deceased.religionUr', { ur: true, placeholder: 'مذہب' }), input('deceased.qaumUr', { ur: true, placeholder: 'قوم' })),
        dateRow('Date of birth', 'تاریخ پیدائش', 'deceased.dob'),
        dateRow('Date of death *', 'تاریخ وفات', 'deceased.dod'),
        dateRow('Burial date', 'تاریخ تدفین', 'deceased.burial'),
        urRow('Place of death', 'جائے وفات', 'deceased.placeUr'),
        pairRow('Graveyard', 'قبرستان کا نام', 'deceased.graveyard'),
        dateRow('Mother’s date of birth (still birth)', 'والدہ کا تاریخ پیدائش', 'deceased.motherDob'),
        oneRow('Nature of death', 'نوعیت', radios('deceased.nature', [['normal', 'Normal'], ['stillbirth', 'Still birth'], ['deadbody', 'Dead body found']])),
        oneRow('Reason of death', 'وجہ', radios('deceased.reason', [['natural', 'Natural'], ['unnatural', 'Un-natural']])),
        urRow('Duration of illness', 'مدت علالت', 'deceased.illnessUr'),
        urRow('Doctor / midwife', 'ڈاکٹر/دائی کا نام', 'deceased.doctorUr'),
        urRow('Additional information', 'اضافی معلومات', 'deceased.infoUr')),
      section('Family  ·  خاندان',
        pairRow('Father name', 'والد کا نام', 'father.name'), cnicRow('Father CNIC', 'والد کا شناختی کارڈ', 'father.cnic'),
        pairRow('Mother name', 'والدہ کا نام', 'mother.name'), cnicRow('Mother CNIC', 'والدہ کا شناختی کارڈ', 'mother.cnic'),
        pairRow('Husband name', 'شوہر کا نام', 'husband.name'), cnicRow('Husband CNIC', 'شوہر کا شناختی کارڈ', 'husband.cnic')),
      section('Nearest relative / person who buried  ·  قریبی رشتہ دار / تدفین کنندہ',
        urRow('Name', 'نام', 'relative.nameUr'), urRow('Relation', 'رشتہ', 'relative.relationUr'), cnicRow('CNIC', 'شناختی کارڈ', 'relative.cnic')),
      addressSection(ctx, 'address', 'Address  ·  پتہ'),
      officeSection(ctx),
    ],
    prepare: (r) => {
      const m = [];
      if (!r.deceased.nameEn && !r.deceased.nameUr) m.push('deceased name');
      if (!r.applicant.nameEn && !r.applicant.nameUr) m.push('applicant name');
      if (!r.deceased.dod) m.push('date of death');
      return m;
    },
  });
}

// ------------------------------------------------------------------ MARRIAGE
function spouseSection(ctx, k, title, statuses) {
  return [
    section(title,
      pairRow('Name *', 'نام', `${k}.name`), cnicRow('CNIC No.', 'شناختی کارڈ نمبر', `${k}.cnic`),
      pairRow('Father name', 'والد کا نام', `${k}.father`), cnicRow('Father CNIC', 'والد کا شناختی کارڈ', `${k}.fatherCnic`),
      h('div', { class: 'frow' }, h('label', { class: 'flabel' }, h('span', {}, 'Age at nikah (Y / M / D)'), h('span', { class: 'ulabel' }, 'عمر بوقت نکاح')),
        h('div', { class: 'row' }, input(`${k}.ageY`, { type: 'number', placeholder: 'Years', max: 3 }), input(`${k}.ageM`, { type: 'number', placeholder: 'Months', max: 2 }), input(`${k}.ageD`, { type: 'number', placeholder: 'Days', max: 2 })), h('span')),
      oneRow('Marital status', 'ازدواجی حیثیت', radios(`${k}.status`, statuses))),
    addressSection(ctx, `${k}.address`, `${title} — address  ·  پتہ`, { mohalla: true }),
  ];
}
export function marriageForm(container, opts) {
  return makeForm(container, opts, {
    kind: 'marriage',
    newPersonLabel: 'New person (groom’s name)',
    personName: (r) => r.groom.nameEn || r.groom.nameUr,
    defaults: (office) => ({ groom: { status: 'unmarried' }, bride: { status: 'unmarried' }, office }),
    sections: (ctx) => [
      spouseSection(ctx, 'groom', 'Groom  ·  دولہا', [['unmarried', 'Unmarried  غیر شادی شدہ'], ['married', 'Married  شادی شدہ'], ['divorced', 'Divorced  طلاق شدہ'], ['widower', 'Widower  رنڈوہ']]),
      spouseSection(ctx, 'bride', 'Bride  ·  دلہن', [['unmarried', 'Unmarried  غیر شادی شدہ'], ['divorced', 'Divorced  طلاق شدہ'], ['widow', 'Widow  بیوہ']]),
      section('Nikah  ·  نکاح',
        dateRow('Nikah date *', 'نکاح کی تاریخ', 'nikah.date'), dateRow('Marriage (rukhsati) date', 'شادی کی تاریخ', 'nikah.marriageDate'),
        oneRow('Haq mehr amount', 'مہر کی رقم', input('nikah.mehr', { max: 40 })), urRow('Mehr details', 'تفصیل', 'nikah.mehrDetailUr'),
        pairRow('Nikah khwan', 'نکاح خوان کا نام', 'nikah.khwan'), cnicRow('Nikah khwan CNIC', 'نکاح خوان کا شناختی کارڈ', 'nikah.khwanCnic')),
      statementSection(ctx, { relation: true }),
      officeSection(ctx, { tracking: false }),
    ],
    prepare: (r) => {
      const m = [];
      if (!r.groom.nameEn && !r.groom.nameUr) m.push('groom name');
      if (!r.bride.nameEn && !r.bride.nameUr) m.push('bride name');
      if (!r.nikah.date) m.push('nikah date');
      if (!r.applicant.nameEn && !r.applicant.nameUr) {
        // applicant left blank → the groom applies himself
        Object.assign(r.applicant, { nameEn: r.groom.nameEn, nameUr: r.groom.nameUr, fatherEn: r.applicant.fatherEn || r.groom.fatherEn, fatherUr: r.applicant.fatherUr || r.groom.fatherUr, cnic: r.applicant.cnic || r.groom.cnic, relationUr: r.applicant.relationUr || 'خود' });
      }
      return m;
    },
  });
}

/** "Birth – Ali" style title (matches Library.eventTitle on the PC). */
export function eventTitle(kind, r) {
  const n = (p) => p?.nameEn || p?.nameUr || '';
  const who = kind === 'birth' ? n(r.child) : kind === 'death' ? n(r.deceased) : [n(r.groom), n(r.bride)].filter(Boolean).join(' & ');
  return `${EVENT_KINDS[kind].title} – ${who || 'record'}`;
}

export const FORMS = { birth: birthForm, death: deathForm, marriage: marriageForm };

// ------------------------------------------------------------------ "which papers to print" (tick-boxes only)
export function printDialog(kind, record, done) {
  const papers = EVENT_KINDS[kind].papers;
  const checks = Object.fromEntries(papers.map((p) => [p, h('input', { type: 'checkbox', checked: true, dataset: { paper: p } })]));
  const result = (print) => ({ record, papers: papers.filter((p) => checks[p].checked), print });
  modal({
    title: 'Print which forms?', size: 'wide',
    body: h('div', { class: 'col eform' },
      h('div', { class: 'muted small' }, 'All papers are filled from the application form. Anything not on it (witnesses, extra rows) is left blank for handwriting.'),
      h('div', { class: 'paper-checks' }, papers.map((p) => h('label', { class: 'check paper' }, checks[p], h('span', {}, h('b', {}, TEMPLATES[p].title), h('span', { class: 'ulabel' }, TEMPLATES[p].titleUr)))))),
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

