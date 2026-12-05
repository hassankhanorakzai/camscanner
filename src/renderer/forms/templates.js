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

// ------------------------------------------------------------ DEATH
const D_APP = [41.9, 48.2, 54.1, 59.9, 66.0, 72.1, 78.3, 84.6, 90.8, 97.0, 103.4, 109.6, 115.7, 122.0, 128.1, 134.3];
const D_CNIC = [43.7, 50.4, 56.6, 62.8, 69.3, 75.8, 82.3, 89.0, 95.5, 102.2, 108.8, 115.5, 121.9, 128.7, 135.1, 141.6];
const D_REL = [44.2, 50.8, 57.2, 63.2, 69.8, 76.2, 82.8, 89.4, 96.0, 102.8, 109.4, 116.0, 122.5, 129.2, 135.6, 142.2];
const D_DATE_R = [106.0, 110.9, 116.0, 121.1, 126.1, 131.1, 136.1, 141.2, 146.2, 151.3, 156.3];
const D_DATE_L = [20.5, 25.4, 30.3, 35.2, 40.1, 45.0, 50.0, 54.8, 59.8, 64.7, 69.5];
const dmy = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? `${m[3]}${m[2]}${m[1]}` : ''; };
const dEN = [48.1, 98.2];
const dUR = [103.0, 152.9];
const dName = (key, y, en = [48.1, 100.8], ur = [105.7, 158.2]) => [
  { t: 'text', v: g(`${key}.nameEn`), x0: en[0], x1: en[1], y, lang: 'en' },
  { t: 'text', v: g(`${key}.nameUr`), x0: ur[0], x1: ur[1], y, lang: 'ur' },
];
// shared bottom of the NADRA forms (statement, office use, side counterfoil)
const nadraFooter = (dy, statementY) => [
  { t: 'text', v: g('applicant.nameUr'), x0: 83.1, x1: 141.1, y: statementY, lang: 'ur', size: 10 },
  { t: 'text', v: g('applicant.fatherUr'), x0: 33.7, x1: 78.4, y: statementY, lang: 'ur', size: 10 },
  { t: 'text', v: (r) => cnicFmt(r.applicant?.cnic), x0: 145.6, x1: 171.2, y: statementY + 6.7, lang: 'en', size: 9.5, align: 'center' },
  { t: 'text', v: g('applicant.mobile'), x0: 63.7, x1: 105.5, y: statementY + 6.7, lang: 'en', size: 9.5, align: 'center' },
  { t: 'text', v: g('office.dated'), x0: 161.2, x1: 203.6, y: 7.6, lang: 'en', size: 9 },
  { t: 'text', v: g('office.formNo'), x0: 159, x1: 176, y: 261.2 + dy, lang: 'en', size: 9 },
  { t: 'check', on: (r) => r.office?.type === 'normal', x: 170.5, y: 263.7 + dy },
  { t: 'check', on: (r) => r.office?.type === 'late', x: 149.5, y: 263.7 + dy },
  { t: 'text', v: g('office.trackingId'), x0: 145, x1: 183, y: 273.3, lang: 'en', size: 9.5 },
  { t: 'text', v: g('office.crmsNo'), x0: 142, x1: 182.5, y: 278.6, lang: 'en', size: 9.5 },
  { t: 'text', v: g('office.issuedOn'), x0: 142.5, x1: 183, y: 283.9, lang: 'en', size: 9.5 },
  { t: 'text', v: g('office.secretaryName'), x0: 13.5, x1: 79.6, y: 275.6, lang: 'auto', size: 10 },
  { t: 'text', v: g('office.vcName'), x0: 41.5, x1: 79.6, y: 282.4, lang: 'auto', size: 9 },
  { t: 'text', v: g('office.district'), x0: 13.5, x1: 33, y: 282.4, lang: 'auto', size: 9 },
  { t: 'rot', v: g('applicant.nameEn'), x: 197.0, y0: 220.6, y1: 261.3 },
  { t: 'rot', v: (r) => r.applicant?.fatherEn || '', x: 197.0, y0: 143.1, y1: 193.5 },
  { t: 'rot', v: (r) => cnicFmt(r.applicant?.cnic), x: 204.0, y0: 224.6, y1: 273.0 },
  { t: 'rot', v: addrEn, x: 204.0, y0: 143.1, y1: 208.9 },
];
const addrUr = (a) => [a?.villageUr, a?.vcUr, a?.ucUr, a?.tehsilUr, a?.districtUr].filter(Boolean).join('، ');
const relOf = (r) => (r.deceased?.gender === 'f' ? (r.husband?.nameUr ? r.husband : r.father) : r.father) || {};

TEMPLATES.deathReg = {
  title: 'Death registration form', titleUr: 'درخواست فارم برائے وفات رجسٹریشن', bg: 'bg/death-reg.jpg',
  fields: [
    { t: 'text', v: g('applicant.nameEn'), x0: dEN[0], x1: dEN[1], y: 45.4, lang: 'en' },
    { t: 'text', v: g('applicant.nameUr'), x0: dUR[0], x1: dUR[1], y: 45.4, lang: 'ur' },
    { t: 'cells', v: g('applicant.cnic'), edges: D_APP, y0: 49.1, y1: 54.4, skip: [5, 13] },
    ...dName('deceased', 59.1),
    { t: 'cells', v: g('deceased.cnic'), edges: D_CNIC, y0: 63.2, y1: 68.4, skip: [5, 13] },
    { t: 'text', v: g('applicant.relationUr'), x0: 124.6, x1: 149.4, y: 72.7, lang: 'ur', size: 11 },
    { t: 'check', on: (r) => r.deceased?.gender === 'm', x: 103.1, y: 69.8 },
    { t: 'check', on: (r) => r.deceased?.gender === 'f', x: 89.1, y: 69.9 },
    { t: 'text', v: g('deceased.religionUr'), x0: 43.0, x1: 62.7, y: 72.3, lang: 'ur', size: 11 },
    { t: 'text', v: g('deceased.qaumUr'), x0: 13.9, x1: 30.6, y: 73.0, lang: 'ur', size: 11 },
    ...dName('father', 79.3),
    { t: 'cells', v: g('father.cnic'), edges: D_CNIC, y0: 83.1, y1: 88.6, skip: [5, 13] },
    ...dName('mother', 92.6),
    { t: 'cells', v: g('mother.cnic'), edges: D_CNIC, y0: 96.7, y1: 101.9, skip: [5, 13] },
    ...dName('husband', 107.7),
    { t: 'cells', v: g('husband.cnic'), edges: D_CNIC, y0: 109.9, y1: 115.3, skip: [5, 13] },
    { t: 'text', v: (r) => r.deceased?.placeUr || r.deceased?.placeEn || '', x0: 105.5, x1: 156.3, y: 122.9, lang: 'auto', size: 11 },
    { t: 'text', v: (r) => r.deceased?.graveyardUr || r.deceased?.graveyardEn || '', x0: 19.8, x1: 69.6, y: 122.9, lang: 'auto', size: 11 },
    { t: 'cells', v: (r) => dmy(r.deceased?.dob), edges: D_DATE_R, y0: 125.8, y1: 131.2, skip: [2, 5] },
    { t: 'cells', v: (r) => dmy(r.deceased?.motherDob), edges: D_DATE_L, y0: 126.2, y1: 131.4, skip: [2, 5] },
    { t: 'cells', v: (r) => dmy(r.deceased?.dod), edges: D_DATE_R, y0: 133.8, y1: 139.0, skip: [2, 5] },
    { t: 'cells', v: (r) => dmy(r.deceased?.burial), edges: D_DATE_L, y0: 133.6, y1: 139.0, skip: [2, 5] },
    { t: 'check', on: (r) => r.deceased?.nature === 'normal', x: 48.8, y: 141.1 },
    { t: 'check', on: (r) => r.deceased?.nature === 'stillbirth', x: 73.5, y: 140.7 },
    { t: 'check', on: (r) => r.deceased?.nature === 'deadbody', x: 99.4, y: 140.7 },
    { t: 'check', on: (r) => r.deceased?.reason === 'natural', x: 48.8, y: 147.5 },
    { t: 'check', on: (r) => r.deceased?.reason === 'unnatural', x: 73.5, y: 147.5 },
    { t: 'text', v: g('deceased.illnessUr'), x0: 106.3, x1: 158.0, y: 149.7, lang: 'auto', size: 11 },
    { t: 'text', v: g('relative.nameUr'), x0: 80.1, x1: 143.3, y: 157.7, lang: 'auto', size: 11 },
    { t: 'text', v: g('relative.relationUr'), x0: 14.2, x1: 55.0, y: 158.0, lang: 'auto', size: 11 },
    { t: 'cells', v: g('relative.cnic'), edges: D_REL, y0: 160.7, y1: 165.9, skip: [5, 13] },
    { t: 'text', v: g('deceased.doctorUr'), x0: 80.1, x1: 143.3, y: 171.2, lang: 'auto', size: 11 },
    { t: 'text', v: g('deceased.infoUr'), x0: 14.1, x1: 55.0, y: 172.7, lang: 'auto', size: 10 },
    { t: 'text', v: g('address.villageUr'), x0: 127.2, x1: 153.2, y: 180.9, lang: 'ur', size: 10 },
    { t: 'text', v: g('address.vcUr'), x0: 95.8, x1: 115.0, y: 180.9, lang: 'ur', size: 10 },
    { t: 'text', v: g('address.ucUr'), x0: 62.0, x1: 80.1, y: 180.9, lang: 'ur', size: 10 },
    { t: 'text', v: g('address.tehsilUr'), x0: 33.7, x1: 51.5, y: 180.9, lang: 'ur', size: 10 },
    { t: 'text', v: g('address.districtUr'), x0: 14.1, x1: 29.6, y: 180.9, lang: 'ur', size: 10 },
    ...nadraFooter(0, 188.4),
  ],
};

TEMPLATES.deathBayan = {
  title: 'Bayan Halfi (death certificate)', titleUr: 'بیان حلفی بابت وفات سرٹیفکیٹ', bg: 'bg/death-bayan.jpg',
  fields: [
    { t: 'text', v: g('applicant.nameUr'), x0: 145.1, x1: 188.1, y: 32.8, lang: 'ur' },
    { t: 'text', v: g('applicant.fatherUr'), x0: 94.6, x1: 134.8, y: 32.8, lang: 'ur' },
    { t: 'text', v: (r) => addrUr(r.address), x0: 25.2, x1: 89.7, y: 32.8, lang: 'ur', size: 10.5 },
    { t: 'text', v: g('deceased.nameUr'), x0: 149.7, x1: 176.9, y: 50.4, lang: 'ur', size: 11 },
    { t: 'text', v: (r) => relOf(r).nameUr || '', x0: 109.6, x1: 138.3, y: 50.4, lang: 'ur', size: 11 },
    { t: 'text', v: (r) => r.address?.villageUr || '', x0: 69.6, x1: 104.1, y: 50.4, lang: 'ur', size: 10.5 },
    { t: 'text', v: (r) => cnicFmt(r.deceased?.cnic), x0: 21.0, x1: 56.9, y: 50.4, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: g('applicant.relationUr'), x0: 162.2, x1: 179.5, y: 56.4, lang: 'ur', size: 10.5 },
    { t: 'text', v: g('applicant.relationUr'), x0: 83.5, x1: 96.4, y: 56.4, lang: 'ur', size: 10.5 },
    { t: 'text', v: (r) => dateFmt(r.deceased?.dod), x0: 52.4, x1: 75.4, y: 56.4, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: (r) => dateFmt(r.deceased?.burial), x0: 169.6, x1: 191.1, y: 62.4, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: (r) => r.deceased?.graveyardUr || r.deceased?.graveyardEn || '', x0: 126.3, x1: 155.0, y: 62.4, lang: 'auto', size: 10.5 },
    { t: 'text', v: (r) => dateFmt(r.deceased?.dob), x0: 59.3, x1: 83.7, y: 62.4, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: g('applicant.nameUr'), x0: 130.9, x1: 180.9, y: 178.6, lang: 'ur' },
    { t: 'text', v: (r) => cnicFmt(r.applicant?.cnic), x0: 66.9, x1: 113.1, y: 178.6, lang: 'en', align: 'center' },
  ],
};

// English death certificate: rebuilt as clean text (no background)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
TEMPLATES.deathEnglish = {
  title: 'Death certificate (English)', titleUr: 'ڈیتھ سرٹیفکیٹ (انگریزی)',
  html: (r) => {
    const d = r.deceased || {};
    const f = d.gender === 'f' && r.husband?.nameEn ? r.husband : r.father || {};
    const rel = d.gender === 'f' ? (r.husband?.nameEn ? 'W/O' : 'D/O') : 'S/O';
    const b = (v) => `<b><u>${esc(v) || '&nbsp;'.repeat(24)}</u></b>`;
    const addr = [r.address?.villageEn, r.address?.vcEn, r.address?.ucEn].filter(Boolean).join(', ');
    const place = `${esc(addr)}${r.address?.tehsilEn ? ` Tehsil ${esc(r.address.tehsilEn)}` : ''}${r.address?.districtEn ? ` District ${esc(r.address.districtEn)}` : ''}`;
    const cause = d.reason === 'unnatural' ? 'un-natural' : 'natural';
    const grave = d.graveyardEn ? `in ${esc(d.graveyardEn)} graveyard` : `in ${d.gender === 'f' ? 'her' : 'his'} native village graveyard`;
    const w = (n) => `<div class="w"><div>Witness-${n}</div><p>Sign/Thumb: ____________________</p><p>Name: _________________________</p><p>Father Name: ___________________</p><p>CNIC: __________________________</p><p>Contact: _______________________</p></div>`;
    return `<div class="cert"><h1>DEATH CERTIFICATE</h1>
      <p class="body">Certified that ${b(d.nameEn)} ${rel} ${b(f.nameEn)} Bearing CNIC No. ${b(cnicFmt(d.cnic))} R/O ${place || '____________________'} has been died on ${b(dateFmt(d.dod))}, due to ${cause} death. The dead body was buried ${grave}. The above mentioned statement is correct to the best of our knowledge and belief.</p>
      <p class="req">This Certificate is required for the purpose of issuing a Computerized Death Certificate.</p>
      <div class="ws">${w(1)}${w(2)}</div><div class="att">Attested</div></div>`;
  },
};

// ------------------------------------------------------------ MARRIAGE
const M_CNIC = [39.3, 46.7, 53.7, 60.5, 67.6, 74.7, 82.0, 89.3, 96.7, 104.0, 111.3, 118.6, 125.8, 133.2, 140.3, 147.5];
const M_FCNIC = [38.8, 46.1, 53.2, 59.9, 67.1, 74.2, 81.4, 88.8, 96.0, 103.5, 110.7, 118.1, 125.3, 132.6, 139.7, 147.0];
const mPerson = (k, dy) => [
  { t: 'text', v: g(`${k}.nameEn`), x0: 38.8, x1: 90.6, y: 49.1 + dy, lang: 'en' },
  { t: 'text', v: g(`${k}.nameUr`), x0: 95.5, x1: 147.2, y: 49.1 + dy, lang: 'ur' },
  { t: 'cells', v: g(`${k}.cnic`), edges: M_CNIC, y0: 52.0 + dy, y1: 57.6 + dy, skip: [5, 13] },
  { t: 'text', v: g(`${k}.fatherEn`), x0: 38.6, x1: 90.6, y: 63.3 + dy, lang: 'en' },
  { t: 'text', v: g(`${k}.fatherUr`), x0: 95.5, x1: 147.5, y: 63.3 + dy, lang: 'ur' },
  { t: 'cells', v: g(`${k}.fatherCnic`), edges: M_FCNIC, y0: 66.2 + dy, y1: 71.6 + dy, skip: [5, 13] },
  { t: 'text', v: g(`${k}.ageY`), x0: 140.8, x1: 146.9, y: 78.6 + dy, lang: 'en', align: 'center' },
  { t: 'text', v: g(`${k}.ageM`), x0: 127.1, x1: 133.2, y: 78.6 + dy, lang: 'en', align: 'center' },
  { t: 'text', v: g(`${k}.ageD`), x0: 115.5, x1: 121.6, y: 78.6 + dy, lang: 'en', align: 'center' },
  { t: 'text', v: g(`${k}.address.villageUr`), x0: 103.0, x1: 132.9, y: 85.0 + dy, lang: 'ur', size: 10.5 },
  { t: 'text', v: g(`${k}.address.mohallaUr`), x0: 56.7, x1: 91.9, y: 85.0 + dy, lang: 'ur', size: 10.5 },
  { t: 'text', v: g(`${k}.address.vcUr`), x0: 11.9, x1: 41.8, y: 85.0 + dy, lang: 'ur', size: 10.5 },
  { t: 'text', v: g(`${k}.address.ucUr`), x0: 103.3, x1: 132.2, y: 91.6 + dy, lang: 'ur', size: 10.5 },
  { t: 'text', v: g(`${k}.address.tehsilUr`), x0: 56.7, x1: 91.8, y: 91.6 + dy, lang: 'ur', size: 10.5 },
  { t: 'text', v: g(`${k}.address.districtUr`), x0: 12.0, x1: 42.0, y: 91.6 + dy, lang: 'ur', size: 10.5 },
];
TEMPLATES.marriageReg = {
  title: 'Nikah registration form', titleUr: 'درخواست فارم برائے نکاح رجسٹریشن', bg: 'bg/marriage-reg.jpg',
  fields: [
    ...mPerson('groom', 0),
    { t: 'check', on: (r) => r.groom?.status === 'unmarried', x: 78.6, y: 75.2 },
    { t: 'check', on: (r) => r.groom?.status === 'married', x: 56.9, y: 74.7 },
    { t: 'check', on: (r) => r.groom?.status === 'divorced', x: 38.4, y: 74.7 },
    { t: 'check', on: (r) => r.groom?.status === 'widower', x: 20.3, y: 74.8 },
    ...mPerson('bride', 58.9),
    { t: 'check', on: (r) => r.bride?.status === 'unmarried', x: 77.0, y: 134.1 },
    { t: 'check', on: (r) => r.bride?.status === 'divorced', x: 56.9, y: 133.6 },
    { t: 'check', on: (r) => r.bride?.status === 'widow', x: 38.4, y: 133.6 },
    { t: 'text', v: (r) => dateFmt(r.nikah?.date), x0: 131.7, x1: 159.2, y: 157.8, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: (r) => dateFmt(r.nikah?.marriageDate), x0: 87.2, x1: 115.0, y: 157.8, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: g('nikah.mehr'), x0: 51.8, x1: 75.0, y: 157.8, lang: 'auto', size: 10 },
    { t: 'text', v: g('nikah.mehrDetailUr'), x0: 12.4, x1: 41.8, y: 157.8, lang: 'auto', size: 10 },
    { t: 'text', v: (r) => r.nikah?.khwanUr || r.nikah?.khwanEn || '', x0: 38.9, x1: 147.5, y: 165.0, lang: 'auto' },
    { t: 'cells', v: g('nikah.khwanCnic'), edges: M_CNIC, y0: 168.1, y1: 173.7, skip: [5, 13] },
    { t: 'text', v: g('applicant.nameUr'), x0: 101.6, x1: 147.0, y: 194.4, lang: 'ur', size: 10 },
    { t: 'text', v: g('applicant.fatherUr'), x0: 40.6, x1: 83.8, y: 194.4, lang: 'ur', size: 10 },
    { t: 'text', v: g('applicant.relationUr'), x0: 11.0, x1: 34.0, y: 194.4, lang: 'ur', size: 10 },
    { t: 'text', v: (r) => cnicFmt(r.applicant?.cnic), x0: 132.6, x1: 161.6, y: 201.0, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: g('applicant.mobile'), x0: 63.5, x1: 107.7, y: 201.0, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: g('office.formNo'), x0: 155.1, x1: 175.3, y: 262.8, lang: 'en', size: 9 },
    { t: 'check', on: (r) => r.office?.type === 'normal', x: 168.1, y: 268.2 },
    { t: 'check', on: (r) => r.office?.type === 'late', x: 147.2, y: 268.2 },
    { t: 'text', v: g('office.crmsNo'), x0: 125.7, x1: 182.9, y: 279.4, lang: 'en', size: 10, align: 'center' },
    { t: 'text', v: g('office.secretaryName'), x0: 11.5, x1: 78.7, y: 279.0, lang: 'auto', size: 10 },
    { t: 'text', v: g('office.vcName'), x0: 39.0, x1: 78.7, y: 284.8, lang: 'auto', size: 9 },
    { t: 'text', v: g('office.district'), x0: 11.5, x1: 30.0, y: 284.8, lang: 'auto', size: 9 },
  ],
};
const gAddrUr = (a) => [a?.villageUr, a?.mohallaUr, a?.vcUr, a?.ucUr, a?.tehsilUr, a?.districtUr].filter(Boolean).join('، ');
TEMPLATES.marriageAffidavit = {
  title: 'Affidavit – marital status', titleUr: 'بیان حلفی برائے ازدواجی حیثیت', bg: 'bg/marriage-affidavit.jpg',
  fields: [
    { t: 'text', v: g('bride.nameUr'), x0: 118.0, x1: 162.6, y: 44.6, lang: 'ur' },
    { t: 'text', v: g('bride.fatherUr'), x0: 30.5, x1: 113.0, y: 44.6, lang: 'ur' },
    { t: 'text', v: g('groom.nameUr'), x0: 87.6, x1: 162.6, y: 53.5, lang: 'ur' },
    { t: 'text', v: (r) => gAddrUr(r.bride?.address), x0: 29.2, x1: 82.6, y: 53.5, lang: 'ur', size: 10.5 },
    { t: 'text', v: g('groom.nameUr'), x0: 87.6, x1: 123.7, y: 73.1, lang: 'ur', size: 11 },
    { t: 'text', v: g('groom.fatherUr'), x0: 30.5, x1: 82.6, y: 73.1, lang: 'ur', size: 11 },
    { t: 'text', v: (r) => (r.nikah?.date ? 'اسلامی' : ''), x0: 110.5, x1: 137.2, y: 81.4, lang: 'ur', size: 11 },
    { t: 'text', v: (r) => dateFmt(r.nikah?.date), x0: 59.7, x1: 82.6, y: 81.4, lang: 'en', size: 9.5, align: 'center' },
    { t: 'text', v: (r) => gAddrUr(r.groom?.address), x0: 40.6, x1: 157.5, y: 101.0, lang: 'ur', size: 11 },
  ],
};

// Which papers each event prints. Only the registration application has input boxes;
// the other papers are filled from it and anything else stays blank for handwriting.
export const EVENT_KINDS = {
  birth: { title: 'Birth', titleUr: 'پیدائش', color: '#0b6b2e', papers: ['birthReg', 'bayan', 'family'] },
  death: { title: 'Death', titleUr: 'وفات', color: '#b3121b', papers: ['deathReg', 'deathBayan', 'deathEnglish'] },
  marriage: { title: 'Marriage', titleUr: 'نکاح', color: '#1546a0', papers: ['marriageReg', 'marriageAffidavit'] },
};
