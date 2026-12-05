// Print templates for event forms. Every paper is the office's own form recreated as a clean A4
// page (layouts.js): Khyber Pakhtunkhwa logo, Jameel Noori Nastaleeq, green = birth, red = death,
// blue = marriage. Values come from the registration application; anything else stays blank.
import { esc, cnicFmt, dateFmt, birthReg, birthBayan, familyComp, deathReg, deathBayan, marriageReg, marriageAffidavit } from './layouts.js';

export { cnicFmt, dateFmt };

export const TEMPLATES = {
  birthReg: { title: 'Birth registration form', titleUr: 'درخواست فارم برائے پیدائش رجسٹریشن', html: birthReg },
  bayan: { title: 'Bayan Halfi (birth certificate)', titleUr: 'بیان حلفی بابت برتھ سرٹیفکیٹ', html: birthBayan },
  family: { title: 'Family composition', titleUr: 'تصدیق نامہ برائے خاندانی کوائف', html: familyComp },
  deathReg: { title: 'Death registration form', titleUr: 'درخواست فارم برائے وفات رجسٹریشن', html: deathReg },
  deathBayan: { title: 'Bayan Halfi (death certificate)', titleUr: 'بیان حلفی بابت وفات سرٹیفکیٹ', html: deathBayan },
  marriageReg: { title: 'Nikah registration form', titleUr: 'درخواست فارم برائے نکاح رجسٹریشن', html: marriageReg },
  marriageAffidavit: { title: 'Affidavit – marital status', titleUr: 'بیان حلفی برائے ازدواجی حیثیت', html: marriageAffidavit },
};

// English death certificate: rebuilt as clean text (no background)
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

// Which papers each event prints. Only the registration application has input boxes;
// the other papers are filled from it and anything else stays blank for handwriting.
export const EVENT_KINDS = {
  birth: { title: 'Birth', titleUr: 'پیدائش', color: '#0b6b2e', papers: ['birthReg', 'bayan', 'family'] },
  death: { title: 'Death', titleUr: 'وفات', color: '#c0121c', papers: ['deathReg', 'deathBayan', 'deathEnglish'] },
  marriage: { title: 'Marriage', titleUr: 'نکاح', color: '#1546a0', papers: ['marriageReg', 'marriageAffidavit'] },
};
