// The office's application forms, recreated as clean A4 pages (no scanned pictures):
// Khyber Pakhtunkhwa logo, Jameel Noori Nastaleeq for Urdu, one colour per event.
// Every builder takes the saved record and returns HTML; values sit on the form's own lines.
// Anything the application form does not ask for stays blank for handwriting.

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const cnicFmt = (s) => { const d = String(s || '').replace(/\D/g, ''); return d.length === 13 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : String(s || ''); };
export const dateFmt = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(s || ''); };
const dmy = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? `${m[3]}${m[2]}${m[1]}` : ''; };
const get = (r, p) => p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), r) ?? '';
const isUr = (s) => /[؀-ۿ]/.test(String(s));
const KP = new URL('img/kp-logo.png', import.meta.url).href;

export const COLORS = { birth: '#0b6b2e', death: '#c0121c', marriage: '#1546a0' };

// ------------------------------------------------------------------ building blocks
/** A value written on a line of the given width (mm). Urdu/English is detected unless forced. */
function v(text, w, { ur, align, cls = '' } = {}) {
  const t = String(text ?? '').trim();
  const u = ur ?? isUr(t);
  return `<span class="v ${u ? 'ur' : 'en'} ${cls}" style="inline-size:${w}mm${align ? `;text-align:${align}` : ''}">${esc(t)}</span>`;
}
/** Digit boxes: groups of cells separated by a dash box (CNIC 5-7-1, date 2-2-4). */
function boxes(str, groups, cls = '') {
  const d = String(str || '').replace(/\D/g, '').split('');
  let k = 0;
  const cells = groups.map((n) => Array.from({ length: n }, () => `<span class="c">${esc(d[k++] || '')}</span>`).join(''));
  return `<span class="bx ${cls}">${cells.join('<span class="c dash">–</span>')}</span>`;
}
const cnicBx = (s, cls) => boxes(s, [5, 7, 1], cls);
const dateBx = (iso) => boxes(dmy(iso), [2, 2, 4], 'date');
const tick = (on) => `<span class="ck">${on ? '✔' : ''}</span>`;
const optU = (on, label) => `<span class="opt">${esc(label)}${tick(on)}</span>`; // Urdu: word, then its box
const optE = (on, label) => `<span class="opt en">${tick(on)}${esc(label)}</span>`; // English: box, then word
const no = (n) => `<span class="no">${n}</span>`;
const lu = (t, w) => `<span class="lu"${w ? ` style="flex:none;width:${w}mm"` : ''}>${t}</span>`;
const le = (t) => `<span class="le">${t}</span>`;
const row = (inner, cls = '') => `<div class="row ${cls}">${inner}</div>`;

// numbered rows of the NADRA-style application forms (rows read right → left)
const nameRow = (n, en, ur, r, base) => row(`${no(n)}${lu(ur)}${v(get(r, `${base}Ur`), 52, { ur: true })}<span class="sp"></span>${v(get(r, `${base}En`), 52, { ur: false })}${le(en)}`);
const cnicRow = (n, en, ur, digits) => row(`${no(n)}${lu(ur)}${cnicBx(digits)}${le(en)}`);

function header(kind, r, { what, titleUr, bandUr, note, issued = true }) {
  return `
  ${note ? `<div class="note">${note}</div>` : ''}
  ${issued ? `<div class="issued"><span>Issued: <span class="dbox"></span></span><span>Dated: ${v(get(r, 'office.dated'), 44, { ur: false })}</span></div>` : ''}
  <div class="warn">THIS FORM IS FOR OFFICE RECORD ONLY AND WILL NOT BE USED AS ${what}</div>
  <div class="head"><img class="logo" src="${KP}" alt=""><div class="ttl"><div class="t1">${titleUr}</div><div class="band">${bandUr}</div></div><img class="logo" src="${KP}" alt=""></div>`;
}

const addressLine = (n, a) => row(`${no(n)}<span class="lu" style="flex:none">پتہ</span><span class="cx">
  <span class="lbl">شہر/گاؤں/محلہ</span>${v(a?.villageUr || a?.villageEn, 30)}
  <span class="lbl">ویلج کونسل</span>${v(a?.vcUr || a?.vcEn, 22)}
  <span class="lbl">یونین کونسل</span>${v(a?.ucUr || a?.ucEn, 20)}
  <span class="lbl">تحصیل</span>${v(a?.tehsilUr || a?.tehsilEn, 20)}
  <span class="lbl">ضلع</span>${v(a?.districtUr || a?.districtEn, 20)}</span>`, 'addr');

function statement(r, { relation = false } = {}) {
  const a = r.applicant || {};
  return `<div class="stmt">
    <p class="l1"><b>درخواست دہندہ کا بیان حلفی:</b> میں مسمی/مسماۃ ${v(a.nameUr || a.nameEn, relation ? 46 : 58)} ولدیت ${v(a.fatherUr || a.fatherEn, relation ? 40 : 50)}${relation ? ` رشتہ ${v(a.relationUr, 22)}` : ''}</p>
    <p>شناختی کارڈ نمبر ${v(cnicFmt(a.cnic), 36, { ur: false, align: 'center' })} موبائل نمبر ${v(a.mobile, 36, { ur: false, align: 'center' })} حلفیہ اقرار کرتا/کرتی ہوں کہ جو کوائف اس فارم میں درج ہیں وہ میرے فراہم کردہ ہیں اور میرے علم کے مطابق درست اور حقیقت پر مبنی ہیں۔ میں پاکستانی شہری ہوں اور میں نے کوئی بات پوشیدہ نہیں رکھی ہے۔ اگر مندرجہ بالا کوائف میں کوئی بات غیر قانونی پائی گئی تو اس کی تمام تر ذمہ داری مجھ پر عائد ہوگی اور متعلقہ سیکرٹری اور دیگر عملہ بری الذمہ ہوگا۔</p>
    <p class="sign">دستخط/نشان انگوٹھا ${v('', 60)}</p></div>`;
}

const attest = () => `<div class="attest">
  <div class="a1"><div class="tag">تصدیق:</div><div class="txt">گزیٹڈ افسران اس فارم کی تصدیق کر سکتے ہیں۔ منتخب عوامی نمائندے اور نمبردار صرف اپنے حلقے یا گاؤں کے افراد کی تصدیق کر سکتے ہیں۔</div></div>
  <div class="a2"><div class="txt">میں تصدیق کرتا/کرتی ہوں کہ درخواست دہندہ کو ذاتی طور پر جانتا/جانتی ہوں اور جو کوائف اس فارم میں درج ہیں میرے علم کے مطابق درست ہیں۔ اور میں نے اس درخواست کی اپنی تمام تصدیق کر لی ہے۔</div><div class="seal">تصدیق کنندہ کی مہر</div></div>
  <div class="a3"><span class="lbl">تصدیق کنندہ کا نام</span>${v('', 62)}<span class="lbl">عہدہ</span>${v('', 50)}</div>
  <div class="a3"><span class="lbl">شناختی کارڈ نمبر</span>${cnicBx('', 'sm')}<span class="lbl">دستخط/نشان انگوٹھا</span>${v('', 34)}</div></div>`;

function office(r, { crmsBoxes = false } = {}) {
  const o = r.office || {};
  return `<div class="office">
    <div class="ocol en">
      <div>Form No. ${v(o.formNo, 30, { ur: false })}</div>
      <div class="ur-opts">${optU(o.type === 'normal', 'نارمل')}${optU(o.type === 'late', 'لیٹ')}</div>
      ${crmsBoxes
    ? `<div class="crms">${boxes(o.crmsNo, [3, 4, 2, 4], 'sm')}<div>CRMS NO ISSUED</div></div>`
    : `<div>Tracking ID: ${v(o.trackingId, 40, { ur: false })}</div><div>CRMS NO: ${v(o.crmsNo, 42, { ur: false })}</div><div>Issued On: ${v(o.issuedOn, 40, { ur: false })}</div>`}
    </div>
    <div class="ocol ur"><div class="otab">برائے دفتری استعمال</div>
      <div><span class="lbl">دستخط و مہر سیکرٹری</span>${v('', 44)}<span class="lbl">تاریخ</span>${v('', 22)}</div>
      <div><span class="lbl">نام</span>${v(o.secretaryName, 78)}</div>
      <div><span class="lbl">ویلج/نائبر ہوڈ کونسل</span>${v(o.vcName, 42)}<span class="lbl">ضلع</span>${v(o.district, 22)}</div>
    </div>
  </div>`;
}

const LEFT_NOTE = 'برائے مہربانی فارم کو مکمل طور پر پُر کریں ورنہ یہ قابلِ قبول نہیں ہوگا اور اسے نامکمل کے طور پر رکھا جائے گا';
function counterfoil(r, fatherEn) {
  const a = r.applicant || {};
  const addr = [r.address?.villageEn, r.address?.ucEn, r.address?.tehsilEn, r.address?.districtEn].filter(Boolean).join(', ');
  return `<div class="side-l"><span>${LEFT_NOTE}</span></div>
  <div class="cut"></div><div class="photo"></div>
  <div class="foil f1"><span>Received By: ${v(a.nameEn, 46, { ur: false })}</span><span>S/O, D/O, W/O: ${v(fatherEn, 48, { ur: false })}</span></div>
  <div class="foil f2"><span>CNIC: ${v(cnicFmt(a.cnic), 50, { ur: false })}</span><span>Address: ${v(addr, 62, { ur: false })}</span></div>`;
}

const page = (kind, cls, inner, footer = '') => `<div class="fx ${cls}" style="--c:${COLORS[kind]}">${inner}${footer ? `<div class="credit">${footer}</div>` : ''}</div>`;

// ------------------------------------------------------------------ BIRTH registration form
export function birthReg(r) {
  const c = r.child || {};
  const dis = c.disability || 'no';
  const body = `
  ${header('birth', r, { what: 'BIRTH CERTIFICATE', titleUr: 'درخواست فارم برائے حصول کمپیوٹرائزڈ پیدائش رجسٹریشن', bandUr: 'کمپیوٹرائزڈ پیدائش رجسٹریشن کے حصول کیلئے درجہ ذیل فارم پر کر کے متعلقہ ویلج/نائبر ہوڈ کونسل سے رابطہ کریں۔' })}
  <div class="rows">
  ${nameRow(1, 'Applicant’s Name', 'درخواست دہندہ کا نام', r, 'applicant.name')}
  ${cnicRow(2, 'CNIC No.', 'درخواست دہندہ کا کمپیوٹرائزڈ شناختی کارڈ نمبر', get(r, 'applicant.cnic'))}
  ${nameRow(3, 'Child Name', 'بچے/بچی کا نام', r, 'child.name')}
  ${nameRow(4, 'Relation', 'درخواست دہندہ سے رشتہ', r, 'applicant.relation')}
  ${row(`${no(5)}${lu('جنس', 14)}<span class="cx">${optU(c.gender === 'm', 'مرد')}${optU(c.gender === 'f', 'عورت')}<span class="gap"></span>${no(6)}<span class="lbl">قوم</span>${v(c.qaumUr, 34)}<span class="gap"></span>${no(7)}<span class="lbl">بہن بھائیوں کی تعداد</span>${v(c.siblings, 22, { align: 'center' })}</span>`)}
  ${nameRow(8, 'Religion', 'مذہب', r, 'child.religion')}
  ${nameRow(9, 'Father Name', 'والد کا نام', r, 'father.name')}
  ${cnicRow(10, 'CNIC No.', 'والد کا کمپیوٹرائزڈ شناختی کارڈ نمبر', get(r, 'father.cnic'))}
  ${nameRow(11, 'Mother Name', 'والدہ کا نام', r, 'mother.name')}
  ${cnicRow(12, 'CNIC No.', 'والدہ کا کمپیوٹرائزڈ شناختی کارڈ نمبر', get(r, 'mother.cnic'))}
  ${nameRow(13, 'Grand Father Name', 'دادا کا نام', r, 'grandfather.name')}
  ${cnicRow(14, 'CNIC No.', 'دادا کا کمپیوٹرائزڈ شناختی کارڈ نمبر', get(r, 'grandfather.cnic'))}
  ${nameRow(15, 'District Of Birth', 'پیدائش کا ضلع', r, 'child.district')}
  ${row(`${no(16)}${lu('تاریخ پیدائش')}${dateBx(c.dob)}<span class="sp"></span><span class="en-opts">${optE(c.vaccinated === 'yes', 'Yes')}${optE(c.vaccinated === 'no', 'No')}</span>${le('Vaccinated')}`)}
  ${row(`${no(17)}${lu('جائے پیدائش', 26)}<span class="cx">${optU(c.place === 'hospital', 'ہسپتال')}${optU(c.place === 'home', 'گھر')}${optU(c.place === 'health', 'ہیلتھ سنٹر')}${v(c.placeNameUr || c.placeNameEn, 40)}</span>${le('Place Of Birth')}`)}
  ${nameRow(18, 'Doctor/Midwife', 'ڈاکٹر/دائی کا نام', r, 'child.doctor')}
  ${row(`${no(19)}${lu('معذوری', 20)}<span class="en-opts wide">${optE(dis === 'no', 'No')}${optE(dis === 'deaf', 'Deaf')}${optE(dis === 'physical', 'Physical Disorder')}${optE(dis === 'mental', 'Mental Disorder')}${optE(dis === 'other', 'Other')}</span>${le('Disability')}`)}
  ${nameRow(20, 'Education', 'تعلیم', r, 'child.education')}
  ${addressLine(21, r.address)}
  ${row(`${no(22)}<span class="cx">${optU(!!c.twins, 'جڑواں')}</span>`)}
  </div>
  ${statement(r)}${attest()}${office(r)}${counterfoil(r, r.applicant?.fatherEn || r.grandfather?.nameEn)}`;
  return page('birth', 'app', body, 'MOD: by Hassan Khan Orakzai');
}

// ------------------------------------------------------------------ DEATH registration form
export function deathReg(r) {
  const d = r.deceased || {};
  const body = `
  ${header('death', r, { what: 'DEATH REGISTRATION CERTIFICATE', titleUr: 'درخواست فارم برائے حصول کمپیوٹرائزڈ وفات رجسٹریشن', bandUr: 'کمپیوٹرائزڈ وفات رجسٹریشن کے حصول کیلئے درجہ ذیل فارم پر کر کے متعلقہ ویلج/نائبر ہوڈ کونسل سے رابطہ کریں۔', note: 'نوٹ: وفات سرٹیفکیٹ ناقابلِ ترمیم ہے' })}
  <div class="rows">
  ${nameRow(1, 'Applicant Name', 'درخواست دہندہ کا نام', r, 'applicant.name')}
  ${cnicRow(2, 'CNIC No.', 'درخواست دہندہ کا کمپیوٹرائزڈ شناختی کارڈ نمبر', get(r, 'applicant.cnic'))}
  ${nameRow(3, 'Deceased Name', 'متوفی کا نام', r, 'deceased.name')}
  ${cnicRow(4, 'CNIC No.', 'متوفی کا کمپیوٹرائزڈ شناختی کارڈ نمبر', d.cnic)}
  ${row(`${no(5)}<span class="cx"><span class="lbl">درخواست دہندہ سے رشتہ</span>${v(get(r, 'applicant.relationUr'), 30)}<span class="gap"></span>${no(6)}<span class="lbl">جنس</span>${optU(d.gender === 'm', 'مرد')}${optU(d.gender === 'f', 'عورت')}<span class="gap"></span>${no(7)}<span class="lbl">مذہب</span>${v(d.religionUr, 22)}<span class="gap"></span>${no(8)}<span class="lbl">قوم</span>${v(d.qaumUr, 24)}</span>`)}
  ${nameRow(9, 'Father Name', 'والد کا نام', r, 'father.name')}
  ${cnicRow(10, 'CNIC No.', 'والد کا کمپیوٹرائزڈ شناختی کارڈ نمبر', get(r, 'father.cnic'))}
  ${nameRow(11, 'Mother Name', 'والدہ کا نام', r, 'mother.name')}
  ${cnicRow(12, 'CNIC No.', 'والدہ کا کمپیوٹرائزڈ شناختی کارڈ نمبر', get(r, 'mother.cnic'))}
  ${nameRow(13, 'Husband Name', 'شوہر کا نام', r, 'husband.name')}
  ${cnicRow(14, 'CNIC No.', 'شوہر کا کمپیوٹرائزڈ شناختی کارڈ نمبر', get(r, 'husband.cnic'))}
  <div class="locked"><div class="lock-tag">ناقابلِ ترمیم</div>
    ${row(`${no(15)}<span class="cx half"><span class="lbl">جائے وفات</span>${v(d.placeUr || d.placeEn, 50)}</span>${no(16)}<span class="cx half"><span class="lbl">قبرستان کا نام</span>${v(d.graveyardUr || d.graveyardEn, 46)}</span>`)}
    ${row(`${no(17)}<span class="cx half"><span class="lbl">تاریخ پیدائش</span>${dateBx(d.dob)}</span>${no(18)}<span class="cx half"><span class="lbl">والدہ کی تاریخ پیدائش</span>${dateBx(d.motherDob)}</span>`)}
    ${row(`${no(19)}<span class="cx half"><span class="lbl">تاریخ وفات</span>${dateBx(d.dod)}</span>${no(20)}<span class="cx half"><span class="lbl">تاریخ تدفین</span>${dateBx(d.burial)}</span>`)}
    ${row(`${no(21)}<span class="cx"></span><span class="en-opts wide">${optE(d.nature === 'normal', 'Normal')}${optE(d.nature === 'stillbirth', 'Still Birth')}${optE(d.nature === 'deadbody', 'Dead Body found')}</span>${le('Nature of Death')}`)}
    ${row(`${no(22)}<span class="cx"><span class="lbl">مدت علالت</span>${v(d.illnessUr, 44)}</span><span class="en-opts">${optE(d.reason === 'natural', 'Natural')}${optE(d.reason === 'unnatural', 'Un-natural')}</span>${le('Reason of Death')}`)}
  </div>
  ${row(`${no(23)}<span class="cx"><span class="lbl">قریبی رشتہ دار/تدفین کنندہ کا نام</span>${v(get(r, 'relative.nameUr'), 64)}<span class="lbl">رشتہ</span>${v(get(r, 'relative.relationUr'), 36)}</span>`)}
  ${row(`${no(24)}${lu('کمپیوٹرائزڈ شناختی کارڈ نمبر', 46)}${cnicBx(get(r, 'relative.cnic'))}<span class="sp-fill"></span>`)}
  ${row(`${no(25)}<span class="cx"><span class="lbl">ڈاکٹر/دائی کا نام</span>${v(d.doctorUr, 62)}<span class="lbl">اضافی معلومات</span>${v(d.infoUr, 44)}</span>`)}
  ${addressLine(26, r.address)}
  </div>
  ${statement(r)}${attest()}${office(r)}${counterfoil(r, r.applicant?.fatherEn)}`;
  return page('death', 'app death', body, 'MOD: by Hassan Khan Orakzai');
}

// ------------------------------------------------------------------ MARRIAGE (nikah) registration form
function spouse(r, k, start, statuses) {
  const p = r[k] || {};
  const a = p.address || {};
  return `
  ${nameRow(start, 'Name', 'نام', r, `${k}.name`)}
  ${cnicRow(start + 1, 'CNIC No.', 'کمپیوٹرائزڈ شناختی کارڈ نمبر', p.cnic)}
  ${nameRow(start + 2, 'Father Name', 'والد کا نام', r, `${k}.father`)}
  ${cnicRow(start + 3, 'CNIC No.', 'کمپیوٹرائزڈ شناختی کارڈ نمبر', p.fatherCnic)}
  ${row(`${no(start + 4)}<span class="cx"><span class="lbl">عمر بوقت نکاح</span><span class="lbl sm">سال</span>${v(p.ageY, 9, { align: 'center', cls: 'boxed' })}<span class="lbl sm">ماہ</span>${v(p.ageM, 9, { align: 'center', cls: 'boxed' })}<span class="lbl sm">دن</span>${v(p.ageD, 9, { align: 'center', cls: 'boxed' })}<span class="gap"></span>${no(start === 1 ? 6 : 13)}<span class="lbl">ازدواجی حیثیت</span>${statuses.map(([val, l]) => optU(p.status === val, l)).join('')}</span>`)}
  ${row(`${no(start === 1 ? 7 : 14)}<span class="lu" style="flex:none">پتہ</span><span class="cx"><span class="lbl">شہر/گاؤں</span>${v(a.villageUr || a.villageEn, 38)}<span class="lbl">محلہ</span>${v(a.mohallaUr, 36)}<span class="lbl">ویلج کونسل</span>${v(a.vcUr || a.vcEn, 36)}</span>`, 'addr')}
  ${row(`<span class="no"></span><span class="lu" style="flex:none;visibility:hidden">پتہ</span><span class="cx"><span class="lbl">یونین کونسل</span>${v(a.ucUr || a.ucEn, 36)}<span class="lbl">تحصیل</span>${v(a.tehsilUr || a.tehsilEn, 36)}<span class="lbl">ضلع</span>${v(a.districtUr || a.districtEn, 36)}</span>`, 'addr')}`;
}
export function marriageReg(r) {
  const n = r.nikah || {};
  const body = `
  ${header('marriage', r, { what: 'MARRIAGE REGISTRATION CERTIFICATE', titleUr: 'درخواست فارم برائے حصول کمپیوٹرائزڈ نکاح رجسٹریشن', bandUr: 'کمپیوٹرائزڈ نکاح رجسٹریشن کے حصول کیلئے درجہ ذیل فارم پر کر کے متعلقہ ویلج/نائبر ہوڈ کونسل سے رابطہ کریں۔', issued: false })}
  <div class="rows">
  <div class="oval">دولہا کے کوائف</div>
  ${spouse(r, 'groom', 1, [['unmarried', 'غیر شادی شدہ'], ['married', 'شادی شدہ'], ['divorced', 'طلاق شدہ'], ['widower', 'رنڈوہ']])}
  <div class="oval">دلہن کے کوائف</div>
  ${spouse(r, 'bride', 8, [['unmarried', 'غیر شادی شدہ'], ['divorced', 'طلاق شدہ'], ['widow', 'بیوہ']])}
  ${row(`${no(15)}<span class="cx"><span class="lbl">نکاح کی تاریخ</span>${v(dateFmt(n.date), 26, { ur: false, align: 'center' })}<span class="lbl">شادی کی تاریخ</span>${v(dateFmt(n.marriageDate), 26, { ur: false, align: 'center' })}<span class="lbl">مہر کی رقم</span>${v(n.mehr, 26)}<span class="lbl">تفصیل</span>${v(n.mehrDetailUr, 28)}</span>`)}
  ${row(`${no(16)}${lu('نکاح خوان کا نام', 30)}${v(n.khwanUr || n.khwanEn, 110)}<span class="sp-fill"></span>`)}
  ${cnicRow(17, '', 'کمپیوٹرائزڈ شناختی کارڈ نمبر', n.khwanCnic)}
  ${row(`${no(18)}<span class="cx"><span class="lbl">دولہا کے دستخط/نشان انگوٹھا</span>${v('', 60)}<span class="lbl">تاریخ</span>${v('', 54)}</span>`)}
  ${row(`${no(19)}<span class="cx"><span class="lbl">دلہن کے دستخط/نشان انگوٹھا</span>${v('', 60)}<span class="lbl">تاریخ</span>${v('', 54)}</span>`)}
  </div>
  ${statement(r, { relation: true })}${attest()}${office(r, { crmsBoxes: true })}`;
  return page('marriage', 'app marriage', body, 'Prepared by: Luqman Adil Secretary Village Counsil Sundrawal District Dir Upper');
}

// ------------------------------------------------------------------ affidavits (Bayan Halfi, family, marital status)
const affHead = (titleUr) => `<div class="ahead"><img class="logo" src="${KP}" alt=""><div class="atitle">${titleUr}</div></div>`;
function table(cols, rows, n) {
  const head = `<tr>${cols.map((c) => `<th style="width:${c.w}%">${c.t}</th>`).join('')}</tr>`;
  const body = Array.from({ length: n }, (_, i) => `<tr>${cols.map((c, j) => `<td class="${c.cls || ''}">${j === 0 ? `${i + 1}.` : esc(c.v ? c.v(rows[i] || {}) : '')}</td>`).join('')}</tr>`).join('');
  return `<table class="tbl">${head}${body}</table>`;
}
const oathTail = (r) => {
  const a = r.applicant || {};
  return `<p>حلفاً بیان کرتا/کرتی ہوں کہ رجسٹریشن فارم میں درج ریکارڈ میں کسی قسم غلطی کی ذمہ داری من مقر پر عائد ہوگی، مندرجہ بالا بیان بالکل حقیقت پر مبنی ہیں کوئی راز پوشیدہ نہیں رکھا گیا غلط بیانی کی صورت میں خود ذمہ دار ہوں گا/ہوں گی۔</p>
  <div class="mohlif">المحلف</div>
  <p class="line">محلف کا نام ${v(a.nameUr || a.nameEn, 50)}، شناختی کارڈ نمبر ${v(cnicFmt(a.cnic), 46, { ur: false, align: 'center' })}، دستخط/انگوٹھا ${v('', 42)}</p>
  <div class="witness">
    <p class="line">(گواہ-1) کا نام ${v('', 50)}، شناختی کارڈ نمبر ${v('', 46)}، دستخط/انگوٹھا ${v('', 40)}</p>
    <p class="line">(گواہ-2) کا نام ${v('', 50)}، شناختی کارڈ نمبر ${v('', 46)}، دستخط/انگوٹھا ${v('', 40)}</p>
    <div class="wband">ہم گواہان اس بات کی تصدیق کرتے ہیں کہ مندرجہ بالا بیان ہمارے علم کے مطابق درست ہے، ہم اس سے مکمل واقف ہیں، کسی بھی غلط بیانی کی صورت میں ہم ذمہ دار ہوں گے۔</div>
  </div>
  <div class="verify"><span>تصدیق کنندہ</span><span>تصدیق کنندہ</span></div>`;
};

export function birthBayan(r) {
  const a = r.applicant || {};
  const ad = r.address || {};
  const kids = r.bayan?.children || [];
  const body = `${affHead('بیان حلفی بابت برتھ سرٹیفکیٹ')}<div class="abody">
  <p class="line">میں مسمی ${v(a.nameUr || a.nameEn, 54)} والد ${v(a.fatherUr || a.fatherEn, 50)} سکنہ ${v(ad.villageUr || ad.villageEn, 52)}</p>
  <p>تحصیل ${v(ad.tehsilUr || ad.tehsilEn, 34)} ضلع ${v(ad.districtUr || ad.districtEn, 30)}، بہ ہوش و حواسِ خمسہ، عقل و دانش بیان حلفاً لکھ کر دیتا/دیتی ہوں کہ درج ذیل میرے ${v('', 10)}/ سگے ${v('', 10)}/ بچے ${v('', 10)} ہیں، نہ کوئی لے پالک ہے اور نہ کسی غیر ملکی کو شہریت دلانا مقصود ہے، میں اور میرے بچے پاکستانی علاقہ مذکورہ کے مستقل رہائشی و پیدائشی باشندگان ہیں، حلفاً بیان کرتا/کرتی ہوں کہ ابھی تک مندرجہ ذیل بچوں ${v('', 10)} کو نہ فارم ب، اور نہ ہی شناختی کارڈ بنایا ہے، حلفاً بیان کرتا/کرتی ہوں کہ ابھی تک بچوں کو نادرا سے فارم ب یا شناختی کارڈ کے لئے درخواست تک نہیں دی ہیں۔ یہ کہ برتھ سرٹیفکیٹ ${v(r.bayan?.purposeUr, 46)} کے سلسلے میں درکار ہیں۔</p>
  <p>حلفاً بیان کرتا/کرتی ہوں کہ پیدائش سرٹیفکیٹ شناختی کارڈ یا فارم ب میں تبدیلی کے لئے، یعنی نام، والد کا نام، تاریخ پیدائش یا پتہ کی تبدیلی کے غرض سے حاصل نہیں کر رہا اور نہ ہی شناختی کارڈ یا فارم ب میں کسی بھی قسم کی ترمیم کے لئے استعمال کروں گا/کروں گی۔ حلفاً بیان کرتا/کرتی ہوں کہ مندرجہ بالا بیان حقیقت اور سچ پر مبنی ہے، اور اس میں کوئی جھوٹ یا فریب پوشیدہ نہیں، کسی بھی غلط بیانی کی صورت میں مکمل ذمہ دار ہوں گا/ہوں گی۔</p>
  <div class="tab">بچوں کے نام اور تاریخ پیدائش</div>
  ${table([{ t: 'سیریل نمبر', w: 9 }, { t: 'نام', w: 40, v: (c) => c.nameUr }, { t: 'ولدیت', w: 35, v: (c) => c.wildiyatUr }, { t: 'تاریخ پیدائش', w: 16, v: (c) => dateFmt(c.dob), cls: 'en' }], kids, 6)}
  ${oathTail(r)}</div>`;
  return page('birth', 'aff', body);
}

export function familyComp(r) {
  const a = r.applicant || {};
  const body = `${affHead('تصدیق نامہ برائے خاندانی کوائف')}<div class="abody">
  <p class="line">میں/مسماۃ ${v(a.nameUr || a.nameEn, 50)}، والد/شوہر کا نام ${v(a.fatherUr || a.fatherEn, 50)}، والدہ کا نام ${v(a.motherUr, 44)}</p>
  <p class="line">فون نمبر ${v(a.mobile, 36, { ur: false, align: 'center' })}، کمپیوٹرائزڈ شناختی کارڈ نمبر ${v(cnicFmt(a.cnic), 46, { ur: false, align: 'center' })}، حلفیہ اقرار کرتا/کرتی ہوں کہ مندرجہ ذیل فراہم</p>
  <p>کردہ معلومات درست ہیں۔ غلط بیانی کی صورت ادارے کو ہر طرح کی قانونی کاروائی کا اختیار حاصل ہے۔</p>
  <div class="tab right">درخواست دہندہ درج ذیل کالموں میں اپنے خاندان کے حقیقی افراد کی تفصیل لکھیں۔</div>
  ${table([{ t: 'سیریل نمبر', w: 9 }, { t: 'نام', w: 32, v: (m) => m.nameUr }, { t: 'تاریخ پیدائش', w: 18, v: (m) => dateFmt(m.dob), cls: 'en' }, { t: 'رشتہ', w: 14, v: (m) => m.relationUr }, { t: 'شناختی کارڈ نمبر', w: 27, v: (m) => cnicFmt(m.cnic), cls: 'en' }], r.family?.members || [], 13)}
  <div class="mohlif">المحلف</div>
  <p class="line">محلف کا نام ${v(a.nameUr || a.nameEn, 50)}، شناختی کارڈ نمبر ${v(cnicFmt(a.cnic), 46, { ur: false, align: 'center' })}، دستخط/انگوٹھا ${v('', 42)}</p>
  <div class="verify one"><span>تصدیق کنندہ</span></div></div>`;
  return page('birth', 'aff family', body);
}

export function deathBayan(r) {
  const a = r.applicant || {};
  const d = r.deceased || {};
  const rel = (d.gender === 'f' && r.husband?.nameUr ? r.husband : r.father) || {};
  const addr = [r.address?.villageUr, r.address?.vcUr, r.address?.ucUr, r.address?.tehsilUr, r.address?.districtUr].filter(Boolean).join('، ');
  const body = `${affHead('بیان حلفی بابت وفات سرٹیفکیٹ')}<div class="abody">
  <p class="line">منکہ ${v(a.nameUr || a.nameEn, 46)} ولد/زوجہ ${v(a.fatherUr || a.fatherEn, 44)} سکنہ ${v(addr, 62)} ہوں</p>
  <p class="line">درج ذیل حلفاً بیان ${v('', 24)} ہوں۔</p>
  <p>یہ کہ مسمی/مسماۃ ${v(d.nameUr || d.nameEn, 36)} والد/زوجہ ${v(rel.nameUr || rel.nameEn, 34)} سکنہ ${v(r.address?.villageUr, 32)} شناختی کارڈ نمبر ${v(cnicFmt(d.cnic), 36, { ur: false, align: 'center' })}
  سائل کا/کی ${v(a.relationUr, 22)} تھا/تھی، جو اب دنیا فانی میں نہیں رہا/رہی۔ یہ کہ من محلف کا/کی ${v(a.relationUr, 20)} مورخہ ${v(dateFmt(d.dod), 26, { ur: false, align: 'center' })} کو فوت ہو چکا/چکی ہے۔ اور مورخہ ${v(dateFmt(d.burial), 26, { ur: false, align: 'center' })}
  کو متوفی کی تدفین ${v(d.graveyardUr || d.graveyardEn, 36)} قبرستان میں ہو چکا/چکی ہے۔ متوفی کی تاریخ پیدائش ${v(dateFmt(d.dob), 26, { ur: false, align: 'center' })} ہے۔</p>
  <p class="pts">یہ کہ متوفی کی فوتگی سرٹیفکیٹ تاحال بوجہ لاعلمی حاصل نہیں کر سکا۔<br>یہ کہ اس سے قبل من محلف نے کوئی فوتگی سرٹیفکیٹ بابت متوفی یونین کونسل سے حاصل نہیں کیا ہے۔<br>یہ کہ مندرجہ بالا بیان بالکل درست ہے کوئی امر پوشیدہ نہیں رکھا گیا ہے۔ غلط بیانی کی صورت میں تمام ذمہ داری مجھ پر عائد ہوتی ہے۔</p>
  <div class="tab">تمام وارثان مندرجہ ذیل ہیں</div>
  ${table([{ t: 'سیریل نمبر', w: 9 }, { t: 'نام', w: 34 }, { t: 'ولدیت', w: 30 }, { t: 'رشتہ', w: 12 }, { t: 'تاریخ پیدائش', w: 15 }], [], 7)}
  ${oathTail(r)}</div>`;
  return page('death', 'aff', body);
}

export function marriageAffidavit(r) {
  const g = r.groom || {};
  const b = r.bride || {};
  const addr = (a) => [a?.villageUr, a?.mohallaUr, a?.vcUr, a?.ucUr, a?.tehsilUr, a?.districtUr].filter(Boolean).join('، ');
  const body = `${affHead('بیان حلفی برائے ازدواجی حیثیت (شادی شدہ/بیوہ/رنڈوا/مطلقہ)')}<div class="abody big">
  <p class="line">میں مسمی/مسماۃ ${v(b.nameUr || b.nameEn, 70)} ولد ${v(b.fatherUr || b.fatherEn, 70)}</p>
  <p class="line">زوج/شوہر ${v(g.nameUr || g.nameEn, 70)} سکنہ ${v(addr(b.address), 76)}</p>
  <p class="line">${v('', 110)} حلفیہ بیان کرتا/کرتی ہوں کہ:-</p>
  <p class="line item"><b>ا۔</b> من محلفہ/من محلف کی شادی ${v(g.nameUr || g.nameEn, 52)} ولد ${v(g.fatherUr || g.fatherEn, 52)}</p>
  <p class="line sub">کیساتھ بمطابق ${v(r.nikah?.date ? 'اسلامی' : '', 36)} رسم و رواج مورخہ ${v(dateFmt(r.nikah?.date), 34, { ur: false, align: 'center' })} کو سرانجام پائی۔</p>
  <p class="line item"><b>ب۔</b> من محلفہ/من محلف اب اپنے شوہر/والد کے ساتھ ذاتی گھر واقع ${v(addr(g.address), 70)}</p>
  <p class="line sub">${v('', 110)} میں رہائش پذیر ہے۔</p>
  <p class="item"><b>ج۔</b> من محلفہ/من محلف کو قومی شناختی کارڈ شوہر/والد/ذاتی نام اور پتے پر جاری کیا جائے۔</p>
  <p class="item"><b>د۔</b> من محلفہ/من محلف کا خاوند/بیوی فوت ہو چکا/چکی ہے (بیوہ کی صورت میں)۔</p>
  <p class="sub">من محلفہ مطلقہ ہے (طلاق کی صورت میں)۔</p>
  <p class="center">درج بالا حلفیہ بیان درست ہے اور کوئی امر مخفی نہ رکھا گیا ہے</p>
  <div class="wit2">${[1, 2].map((i) => `<div><b>گواہ نمبر ${i}۔</b><p class="line">نام ${v('', 64)}</p><p class="line">شناختی کارڈ نمبر ${v('', 50)}</p><p class="line">دستخط/نشان انگوٹھا ${v('', 46)}</p></div>`).join('')}</div>
  <div class="verify two"><span>دستخط و مہر تصدیق کنندہ</span><span>من محلفہ/من محلف<br>(دستخط/نشان انگوٹھا)</span></div></div>`;
  return page('marriage', 'aff', body);
}
