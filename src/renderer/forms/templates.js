// Print templates for event forms. Coordinates are millimetres on A4 (210 × 297), measured from
// the office's own PDF forms (backgrounds in ./bg). y = text baseline.
// Field kinds:
//   text  { v, x0, x1, y, lang }        English is left-aligned, Urdu right-aligned inside [x0, x1]
//   cells { v, edges, y0, y1, skip }    one digit per box (CNIC 5-7-1, date dd-mm-yyyy)
//   check { on, x, y }                  ✔ inside a 4.5 mm tick box when on(record) is true
//   rot   { v, x, y0, y1 }              text rotated 90° (reads bottom → top), for the side counterfoil
//   rows  { list, ys, cols }            table rows

const CNIC_A = [44.2, 50.5, 56.6, 62.3, 68.6, 74.7, 80.9, 87.2, 93.5, 99.8, 106.1, 112.4, 118.6, 125.0, 131.1, 137.2];
const CNIC_B = [46.1, 52.8, 59.1, 65.2, 71.9, 78.4, 85.0, 91.7, 98.2, 105.0, 111.6, 118.4, 124.9, 131.6, 138.2, 144.6];
const DOB = [88.4, 94.1, 99.7, 105.3, 110.9, 116.7, 122.3, 127.8, 133.6, 139.2, 144.8];
const EN = [50.5, 103.5];
const UR = [108.4, 161.4];

const g = (path) => (r) => path.split('.').reduce((o, k) => (o == null ? '' : o[k]), r) ?? '';
export const cnicFmt = (s) => { const d = String(s || '').replace(/\D/g, ''); return d.length === 13 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : String(s || ''); };
export const dateFmt = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(s || ''); };
const dobDigits = (r) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(r.child?.dob || ''); return m ? `${m[3]}${m[2]}${m[1]}` : ''; };
const addrEn = (r) => [r.address?.villageEn, r.address?.ucEn, r.address?.tehsilEn, r.address?.districtEn].filter(Boolean).join(', ');

function nameRow(key, y, enX = EN, urX = UR) {
  return [
    { t: 'text', v: g(`${key}.nameEn`), x0: enX[0], x1: enX[1], y, lang: 'en' },
    { t: 'text', v: g(`${key}.nameUr`), x0: urX[0], x1: urX[1], y, lang: 'ur' },
  ];
}
const pair = (key, y, ur = UR) => [
  { t: 'text', v: g(`${key}En`), x0: EN[0], x1: EN[1], y, lang: 'en' },
  { t: 'text', v: g(`${key}Ur`), x0: ur[0], x1: ur[1], y, lang: 'ur' },
];

export const TEMPLATES = {
  // ------------------------------------------------------------ NADRA birth registration form
  birthReg: {
    title: 'Birth registration form',
    titleUr: 'درخواست فارم برائے پیدائش رجسٹریشن',
    bg: 'bg/birth-reg.jpg',
    fields: [
      { t: 'text', v: g('office.dated'), x0: 161.2, x1: 203.6, y: 7.6, lang: 'en', size: 9 },
      ...nameRow('applicant', 46.4),
      { t: 'cells', v: g('applicant.cnic'), edges: CNIC_A, y0: 50.1, y1: 55.5, skip: [5, 13] },
      ...nameRow('child', 61.5),
      ...pair('applicant.relation', 68.9, [108.9, 144.8]),
      { t: 'check', on: (r) => r.child?.gender === 'm', x: 141.7, y: 72.1 },
      { t: 'check', on: (r) => r.child?.gender === 'f', x: 124.8, y: 72.1 },
      { t: 'text', v: g('child.qaumUr'), x0: 60.3, x1: 89.6, y: 74.5, lang: 'ur' },
      { t: 'text', v: g('child.siblings'), x0: 15.9, x1: 32.9, y: 74.5, lang: 'en', align: 'center' },
      ...pair('child.religion', 82.5),
      ...nameRow('father', 88.9),
      { t: 'cells', v: g('father.cnic'), edges: CNIC_B, y0: 91.9, y1: 97.2, skip: [5, 13] },
      ...nameRow('mother', 103.1),
      { t: 'cells', v: g('mother.cnic'), edges: CNIC_B, y0: 105.5, y1: 110.9, skip: [5, 13] },
      ...nameRow('grandfather', 116.8),
      { t: 'cells', v: g('grandfather.cnic'), edges: CNIC_B, y0: 119.4, y1: 124.6, skip: [5, 13] },
      ...pair('child.district', 130.1),
      { t: 'check', on: (r) => r.child?.vaccinated === 'yes', x: 47.6, y: 133.6 },
      { t: 'check', on: (r) => r.child?.vaccinated === 'no', x: 66.9, y: 133.4 },
      { t: 'cells', v: dobDigits, edges: DOB, y0: 132.9, y1: 138.3, skip: [2, 5] },
      { t: 'text', v: (r) => r.child?.placeNameUr || r.child?.placeNameEn || '', x0: 51.3, x1: 82.1, y: 143.9, lang: 'auto' },
      { t: 'check', on: (r) => r.child?.place === 'hospital', x: 138.3, y: 140.2 },
      { t: 'check', on: (r) => r.child?.place === 'home', x: 116.2, y: 140.2 },
      { t: 'check', on: (r) => r.child?.place === 'health', x: 94.0, y: 140.5 },
      ...pair('child.doctor', 150.7),
      { t: 'check', on: (r) => (r.child?.disability || 'no') === 'no', x: 37.9, y: 153.9 },
      { t: 'check', on: (r) => r.child?.disability === 'deaf', x: 53.5, y: 153.9 },
      { t: 'check', on: (r) => r.child?.disability === 'physical', x: 72.5, y: 153.9 },
      { t: 'check', on: (r) => r.child?.disability === 'mental', x: 108.4, y: 153.9 },
      { t: 'check', on: (r) => r.child?.disability === 'other', x: 142.4, y: 153.9 },
      ...pair('child.education', 164.6),
      // 21: address (Urdu line)
      { t: 'text', v: g('address.villageUr'), x0: 125.0, x1: 157.6, y: 173.8, lang: 'ur', size: 10 },
      { t: 'text', v: g('address.vcUr'), x0: 93.8, x1: 113.1, y: 173.6, lang: 'ur', size: 10 },
      { t: 'text', v: g('address.ucUr'), x0: 62.1, x1: 80.1, y: 173.9, lang: 'ur', size: 10 },
      { t: 'text', v: g('address.tehsilUr'), x0: 35.6, x1: 53.7, y: 173.7, lang: 'ur', size: 10 },
      { t: 'text', v: g('address.districtUr'), x0: 15.9, x1: 31.7, y: 173.7, lang: 'ur', size: 10 },
      { t: 'check', on: (r) => !!r.child?.twins, x: 171.2, y: 177.8 },
      // applicant's statement
      { t: 'text', v: g('applicant.nameUr'), x0: 83.1, x1: 141.1, y: 188.4, lang: 'ur', size: 10 },
      { t: 'text', v: g('applicant.fatherUr'), x0: 33.7, x1: 78.4, y: 188.4, lang: 'ur', size: 10 },
      { t: 'text', v: (r) => cnicFmt(r.applicant?.cnic), x0: 145.6, x1: 171.2, y: 195.1, lang: 'en', size: 9.5, align: 'center' },
      { t: 'text', v: g('applicant.mobile'), x0: 63.7, x1: 105.5, y: 195.1, lang: 'en', size: 9.5, align: 'center' },
      // office use
      { t: 'text', v: g('office.formNo'), x0: 159, x1: 176, y: 261.2, lang: 'en', size: 9 },
      { t: 'check', on: (r) => r.office?.type === 'normal', x: 170.5, y: 263.8 },
      { t: 'check', on: (r) => r.office?.type === 'late', x: 149.5, y: 263.8 },
      { t: 'text', v: g('office.trackingId'), x0: 145, x1: 183, y: 273.3, lang: 'en', size: 9.5 },
      { t: 'text', v: g('office.crmsNo'), x0: 142, x1: 182.5, y: 278.6, lang: 'en', size: 9.5 },
      { t: 'text', v: g('office.issuedOn'), x0: 142.5, x1: 183, y: 283.9, lang: 'en', size: 9.5 },
      { t: 'text', v: g('office.secretaryName'), x0: 13.5, x1: 79.6, y: 275.6, lang: 'auto', size: 10 },
      { t: 'text', v: g('office.vcName'), x0: 41.5, x1: 79.6, y: 282.4, lang: 'auto', size: 9 },
      { t: 'text', v: g('office.district'), x0: 13.5, x1: 33, y: 282.4, lang: 'auto', size: 9 },
      // receipt strip on the right edge (rotated)
      { t: 'rot', v: g('applicant.nameEn'), x: 197.0, y0: 220.6, y1: 261.3 },
      { t: 'rot', v: (r) => r.applicant?.fatherEn || r.grandfather?.nameEn || '', x: 197.0, y0: 143.1, y1: 193.5 },
      { t: 'rot', v: (r) => cnicFmt(r.applicant?.cnic), x: 204.0, y0: 224.6, y1: 273.0 },
      { t: 'rot', v: addrEn, x: 204.0, y0: 143.1, y1: 208.9 },
    ],
  },

  // ------------------------------------------------------------ بیان حلفی بابت برتھ سرٹیفکیٹ
  bayan: {
    title: 'Bayan Halfi (birth certificate)',
    titleUr: 'بیان حلفی بابت برتھ سرٹیفکیٹ',
    bg: 'bg/bayan.jpg',
    fields: [
      { t: 'text', v: g('applicant.nameUr'), x0: 128.7, x1: 184.0, y: 33.2, lang: 'ur' },
      { t: 'text', v: g('applicant.fatherUr'), x0: 75.8, x1: 124.7, y: 33.2, lang: 'ur' },
      { t: 'text', v: g('address.villageUr'), x0: 20.9, x1: 71.4, y: 33.2, lang: 'ur' },
      { t: 'text', v: g('address.tehsilUr'), x0: 147.4, x1: 185.4, y: 40.3, lang: 'ur' },
      { t: 'text', v: g('address.districtUr'), x0: 117.4, x1: 142.7, y: 40.3, lang: 'ur' },
      { t: 'text', v: g('bayan.purposeUr'), x0: 128.3, x1: 174.8, y: 61.0, lang: 'ur' },
      {
        t: 'rows', list: (r) => (r.bayan?.children || []).slice(0, 6), ys: [114.3, 121.1, 127.9, 134.6, 141.4, 148.2],
        cols: [
          { v: g('nameUr'), x0: 108, x1: 178, lang: 'ur' },
          { v: g('wildiyatUr'), x0: 45, x1: 106.5, lang: 'ur' },
          { v: (c) => dateFmt(c.dob), x0: 17.5, x1: 44, lang: 'en', align: 'center' },
        ],
      },
      { t: 'text', v: g('applicant.nameUr'), x0: 130.1, x1: 180.1, y: 177.4, lang: 'ur' },
      { t: 'text', v: (r) => cnicFmt(r.applicant?.cnic), x0: 66.1, x1: 112.3, y: 177.4, lang: 'en', align: 'center' },
      { t: 'text', v: (r) => r.bayan?.witnesses?.[0]?.nameUr || '', x0: 124.8, x1: 177.7, y: 198.9, lang: 'ur' },
      { t: 'text', v: (r) => cnicFmt(r.bayan?.witnesses?.[0]?.cnic), x0: 62.2, x1: 105.8, y: 198.9, lang: 'en', align: 'center' },
      { t: 'text', v: (r) => r.bayan?.witnesses?.[1]?.nameUr || '', x0: 126.2, x1: 176.3, y: 214.6, lang: 'ur' },
      { t: 'text', v: (r) => cnicFmt(r.bayan?.witnesses?.[1]?.cnic), x0: 63.5, x1: 107.1, y: 214.6, lang: 'en', align: 'center' },
    ],
  },

  // ------------------------------------------------------------ تصدیق نامہ برائے خاندانی کوائف
  family: {
    title: 'Family composition',
    titleUr: 'تصدیق نامہ برائے خاندانی کوائف',
    bg: 'bg/family.jpg',
    fields: [
      { t: 'text', v: g('applicant.nameUr'), x0: 134.7, x1: 175.5, y: 33.4, lang: 'ur' },
      { t: 'text', v: g('applicant.fatherUr'), x0: 77.3, x1: 120.1, y: 33.4, lang: 'ur' },
      { t: 'text', v: g('applicant.motherUr'), x0: 26.5, x1: 67.3, y: 33.4, lang: 'ur' },
      { t: 'text', v: g('applicant.mobile'), x0: 142.4, x1: 177.3, y: 43.3, lang: 'en', align: 'center' },
      { t: 'text', v: (r) => cnicFmt(r.applicant?.cnic), x0: 68.4, x1: 120.8, y: 43.3, lang: 'en', align: 'center' },
      {
        t: 'rows', list: (r) => (r.family?.members || []).slice(0, 13), ys: Array.from({ length: 13 }, (_, i) => 86.0 + i * 8.55),
        cols: [
          { v: g('nameUr'), x0: 122.5, x1: 180.5, lang: 'ur' },
          { v: (m) => dateFmt(m.dob), x0: 86, x1: 122, lang: 'en', align: 'center' },
          { v: g('relationUr'), x0: 58.5, x1: 85.5, lang: 'ur', align: 'center' },
          { v: (m) => cnicFmt(m.cnic), x0: 14.5, x1: 58, lang: 'en', align: 'center' },
        ],
      },
      { t: 'text', v: g('applicant.nameUr'), x0: 135.3, x1: 181.1, y: 212.6, lang: 'ur' },
      { t: 'text', v: (r) => cnicFmt(r.applicant?.cnic), x0: 67.5, x1: 116.5, y: 212.6, lang: 'en', align: 'center' },
    ],
  },
};

// Which papers each event prints (Marriage/Death templates are added when their forms arrive).
export const EVENT_KINDS = {
  birth: { title: 'Birth', titleUr: 'پیدائش', papers: ['birthReg', 'bayan', 'family'] },
  marriage: { title: 'Marriage', titleUr: 'نکاح', papers: [], pending: true },
  death: { title: 'Death', titleUr: 'وفات', papers: [], pending: true },
};
