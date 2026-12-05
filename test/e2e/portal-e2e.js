'use strict';
/**
 * Full chain: MariaDB + install.php + PHP portal  ←→  desktop SmartScan (Electron)  ←→  phone web app (emulated Pixel 7).
 *   npm run build:portal && xvfb-run -a node test/e2e/portal-e2e.js
 */
const { _electron: electron, chromium, devices } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const assert = require('node:assert');
const { spawn, execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const FIX = path.join(ROOT, 'test', 'fixtures');
const SHOTS = path.join(ROOT, 'test', '.tmp', 'portal-shots');
fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-portal-e2e-'));
const log = (m) => console.log(`  ✓ ${m}`);
let n = 0;
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${String(++n).padStart(2, '0')}-${name}.png`) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, timeout = 30000, what = 'condition') {
  const end = Date.now() + timeout;
  while (Date.now() < end) { try { if (await fn()) return; } catch { /* retry */ } await sleep(400); }
  throw new Error(`Timed out waiting for ${what}`);
}

async function startMaria() {
  const dir = path.join(T, 'mysql'); fs.mkdirSync(dir);
  execFileSync('mariadb-install-db', [`--datadir=${dir}`, '--auth-root-authentication-method=normal', '--skip-test-db', '--user=root'], { stdio: 'ignore' });
  const sock = path.join(dir, 'sock');
  const proc = spawn('mariadbd', [`--datadir=${dir}`, `--socket=${sock}`, '--port=33071', '--bind-address=127.0.0.1', '--user=root', `--pid-file=${dir}/mysqld.pid`], { stdio: 'ignore' });
  await until(() => { execFileSync('mariadb', [`--socket=${sock}`, '-uroot', '-e', 'SELECT 1'], { stdio: 'ignore' }); return true; }, 60000, 'mariadb');
  execFileSync('mariadb', [`--socket=${sock}`, '-uroot', '-e', "CREATE DATABASE ssportal; CREATE USER 'ssuser'@'127.0.0.1' IDENTIFIED BY 'dbpass123'; GRANT ALL ON ssportal.* TO 'ssuser'@'127.0.0.1';"]);
  return proc;
}

(async () => {
  console.log('SmartScan portal E2E (MariaDB + PHP + desktop + phone)');
  const procs = [];
  let app; let browser;
  try {
    procs.push(await startMaria());
    log('MariaDB running (like shared hosting MySQL)');
    const web = path.join(T, 'www');
    fs.cpSync(path.join(ROOT, 'dist-portal', 'smartscan-portal'), web, { recursive: true });
    procs.push(spawn('php', ['-d', 'post_max_size=2M', '-S', '127.0.0.1:18765', '-t', web], { stdio: 'ignore' }));
    const URL = 'http://127.0.0.1:18765';
    await until(async () => (await fetch(`${URL}/install.php`)).ok, 15000, 'php server');

    // ---- install.php in a browser
    browser = await chromium.launch();
    const admin = await browser.newPage();
    await admin.goto(`${URL}/install.php`);
    await admin.fill('input[name=host]', '127.0.0.1:33071'.replace(':33071', ';port=33071'));
    await admin.fill('input[name=name]', 'ssportal');
    await admin.fill('input[name=user]', 'ssuser');
    await admin.fill('input[name=pass]', 'dbpass123');
    await admin.click('button[type=submit]');
    const setupKey = (await admin.textContent('.key')).trim();
    assert.match(setupKey, /^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/);
    await shot(admin, 'install-done');
    assert.equal((await fetch(`${URL}/config.php`)).status !== 200 || !(await (await fetch(`${URL}/config.php`)).text()).includes('db_pass'), true, 'config not readable');
    log(`portal installed via install.php (setup key ${setupKey})`);

    // ---- desktop app
    const DATA = path.join(T, 'data'); const BASE = path.join(T, 'base');
    fs.mkdirSync(DATA); fs.mkdirSync(BASE);
    app = await electron.launch({ executablePath: require('electron'), args: [ROOT, '--no-sandbox'], env: { ...process.env, SMARTSCAN_DATA_DIR: DATA, SMARTSCAN_DEFAULT_BASE: BASE } });
    const pc = await app.firstWindow();
    await pc.setViewportSize({ width: 1400, height: 900 }).catch(() => {});
    pc.on('pageerror', (e) => console.error('[pc pageerror]', e.message));
    await pc.waitForSelector('.auth-card');
    await pc.fill('input[placeholder="e.g. Ayesha Khan"]', 'Ali Raza');
    await pc.fill('input[placeholder^="letters"]', 'ali');
    await pc.fill('input[placeholder^="At least 8"]', 'secret123');
    await pc.fill('input[placeholder="Repeat password"]', 'secret123');
    await pc.click('button:has-text("Create account")');
    await pc.waitForSelector('#quickScan');
    await pc.evaluate(async () => {
      const c = await window.smartscan.call('collections:create', { name: 'Muhammad Ali' });
      return c.id;
    });
    // put one document in the library through the normal scan UI
    await pc.click('.nav-item[data-nav="scan"]');
    await pc.click('.scan-tabs .tab:has-text("Import files")');
    await pc.setInputFiles('.dropzone input[type=file]', [path.join(FIX, 'card_photo.jpg')]);
    await pc.waitForFunction(() => document.querySelectorAll('.page-item img').length === 1 && !document.querySelector('#saveScan').disabled, null, { timeout: 60000 });
    await pc.click('#saveScan');
    await pc.selectOption('#saveCollection', { label: 'Muhammad Ali' });
    await pc.fill('#saveTitle', 'CNIC');
    await pc.click('.modal-foot button:has-text("Save to library")');
    await pc.waitForSelector('.viewer', { timeout: 60000 });

    await pc.click('.nav-item[data-nav="portal"]');
    await pc.fill('#portalUrl', URL);
    await pc.fill('#portalKey', setupKey);
    await pc.click('#portalConnect');
    await pc.waitForSelector('#pairPhone', { timeout: 20000 });
    await pc.click('#pairPhone');
    await pc.waitForSelector('#pairQr');
    await shot(pc, 'pc-pair-qr');
    const pairing = await pc.evaluate(() => window.smartscan.call('portal:pairing'));
    await pc.click('.modal-foot button:has-text("Done")');
    log('desktop connected to portal; pairing QR shown');

    // ---- phone
    const ctx = await browser.newContext({ ...devices['Pixel 7'], acceptDownloads: true });
    const phone = await ctx.newPage();
    phone.on('pageerror', (e) => console.error('[phone pageerror]', e.message));
    await phone.goto(pairing.link);
    await phone.waitForSelector('text=Connect this phone');
    assert.ok(!phone.url().includes('k='), 'key removed from address bar');
    await shot(phone, 'phone-pair');
    await phone.click('button:has-text("Connect this phone")');
    await phone.waitForSelector('.mrow:has-text("Muhammad Ali")', { timeout: 30000 });
    await phone.waitForTimeout(800);
    await shot(phone, 'phone-home');
    log('phone paired by QR link and shows the PC library (decrypted on the phone)');

    await phone.click('.mrow:has-text("Muhammad Ali")');
    await phone.click('.mrow:has-text("CNIC")');
    await phone.waitForSelector('.mgrid .mthumb img[src^="blob:"]', { timeout: 20000 });
    await shot(phone, 'phone-doc');
    const dl = phone.waitForEvent('download', { timeout: 60000 });
    await phone.click('button:has-text("Open PDF")');
    const download = await dl;
    const pdfPath = path.join(T, 'phone.pdf');
    await download.saveAs(pdfPath);
    assert.equal(fs.readFileSync(pdfPath).subarray(0, 5).toString(), '%PDF-');
    log('phone fetched the PDF from the PC through the portal');

    // ---- CamScanner-style flow: new person → Scan → crop/filter → Done → Scan next → + Page → Done
    const snap = async (trigger, file) => { const fc = phone.waitForEvent('filechooser'); await trigger(); await (await fc).setFiles(path.join(FIX, file)); };
    const editorReady = () => phone.waitForFunction(() => document.querySelector('.editor img.result')?.naturalWidth > 0, null, { timeout: 90000 });
    await phone.click('.mnav a:has-text("Library")');
    await phone.click('#newPerson');
    await phone.fill('.modal input.input', 'Sara Malik');
    await phone.click('.modal-foot button:has-text("Create")');
    await phone.waitForSelector('#scanFab');
    await shot(phone, 'phone-new-person');
    // document 1: one page
    await snap(() => phone.click('#scanFab'), 'cert_photo.jpg');
    await editorReady();
    await shot(phone, 'phone-crop');
    await phone.click('#ed-done');
    await phone.waitForSelector('.modal-head:has-text("Saved")', { timeout: 90000 });
    await shot(phone, 'phone-saved');
    // document 2: "Scan next" straight away, two pages via "+ Page"
    await snap(() => phone.click('.modal-foot button:has-text("Scan next")'), 'card_photo.jpg');
    await editorReady();
    await snap(() => phone.click('#ed-add'), 'receipt.jpg');
    await phone.waitForFunction(() => document.querySelectorAll('.mgrid .mthumb img').length === 2, null, { timeout: 90000 });
    await editorReady();
    await phone.click('#ed-done');
    await phone.waitForSelector('.modal-head:has-text("Saved")', { timeout: 90000 });
    await phone.click('.modal-foot button:has-text("Close")');
    await phone.waitForSelector('#scanFab');
    await shot(phone, 'phone-person-pending');
    log('phone: new person, scan → crop → Done → Scan next → + Page → Done, no forms to fill');

    const personDir = path.join(BASE, 'SmartScan', 'Users', 'User_001_ali', 'Documents', 'Sara_Malik');
    const jpgs = () => (fs.existsSync(personDir) ? fs.readdirSync(personDir).filter((x) => x.endsWith('.jpg')) : []);
    await until(() => jpgs().length === 3 && fs.existsSync(path.join(personDir, 'Sara_Malik.pdf')), 120000, 'both documents saved on PC');
    const onPc = fs.readdirSync(personDir).sort();
    assert.ok(onPc.every((f) => !fs.statSync(path.join(personDir, f)).isDirectory()), 'no sub-folders: one folder per person');
    const prefixes = [...new Set(jpgs().map((f) => f.replace(/_Page_\d+\.jpg$/, '')))];
    assert.deepEqual(prefixes.map((x) => jpgs().filter((f) => f.startsWith(`${x}_Page_`)).length).sort(), [1, 2]);
    console.log(`    on PC: Documents/Sara_Malik/{${onPc.join(', ')}}`);
    const { PDFDocument } = require('pdf-lib');
    await until(async () => (await PDFDocument.load(fs.readFileSync(path.join(personDir, 'Sara_Malik.pdf')))).getPageCount() === 3, 30000, 'person PDF with 3 pages');
    const { imageInfo } = require('../../src/main/images');
    const certPrefix = prefixes.find((x) => jpgs().filter((f) => f.startsWith(`${x}_Page_`)).length === 1);
    const info = imageInfo(fs.readFileSync(path.join(personDir, `${certPrefix}_Page_01.jpg`)));
    console.log(`    phone-cropped certificate: ${info.width}x${info.height} ratio ${(info.width / info.height).toFixed(3)} (true 0.707)`);
    assert.ok(Math.abs(info.width / info.height - 0.707) < 0.05, 'auto-crop on the phone kept proportions');
    log('both documents saved in the person\'s folder on the PC (JPGs + one PDF of all 3 pages)');

    // the phone list switches from "waiting" to the real documents
    await until(async () => (await phone.$$('.mrow:has-text("Scan ")')).length === 2 && (await phone.$$('.mrow:has-text("Waiting")')).length === 0, 60000, 'phone list updated');
    await shot(phone, 'phone-person-done');

    // ---- two-way: rename from phone
    await phone.click('.mrow:has-text("Scan ") >> nth=0');
    await phone.click('.mhead .btn.icon >> nth=-1');
    await phone.click('.menu button:has-text("Rename")');
    await phone.fill('.modal input.input', 'Experience Letter');
    await phone.click('.modal-foot button:has-text("Save")');
    await until(() => fs.existsSync(path.join(personDir, 'Experience_Letter_Page_01.jpg')), 60000, 'rename on PC');
    log('rename on the phone renamed the files on the PC');

    // PDF of all the person's scans, downloaded on the phone
    await phone.click('.mhead a.btn');
    await phone.waitForSelector('#personPdf');
    const dl2 = phone.waitForEvent('download', { timeout: 60000 });
    await phone.click('#personPdf');
    const allPdf = path.join(T, 'all.pdf');
    await (await dl2).saveAs(allPdf);
    assert.equal((await PDFDocument.load(fs.readFileSync(allPdf))).getPageCount(), 3);
    await shot(phone, 'phone-person-pdf');
    log('phone downloaded the person\'s combined PDF (3 pages)');

    // CNIC printing on the phone: opens as a full page with the person's scans placed
    await phone.click('button:has-text("Print CNIC")');
    await phone.waitForURL(/cnic\.html/, { timeout: 60000 });
    await phone.waitForFunction(() => document.querySelectorAll('.slot.filled').length === 3, null, { timeout: 30000 });
    assert.ok(await phone.isVisible('header a:has-text("SmartScan")'), 'back button to the app');
    await shot(phone, 'phone-cnic');
    await phone.click('header a:has-text("SmartScan")');
    await phone.waitForSelector('#scanFab');
    log('phone CNIC print: full-page A4 sheet with the 3 scans, back to the app');

    // "Install app" prompt (Chrome fires beforeinstallprompt on Android; simulated here)
    await phone.evaluate(() => { localStorage.removeItem('ss.installSnooze'); const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
    await phone.waitForSelector('#installBanner');
    await shot(phone, 'phone-install-banner');
    await phone.click('#installBtn');
    assert.equal(await phone.evaluate(() => window.__prompted), true, 'Install button opens Android install prompt');
    const cdp = await ctx.newCDPSession(phone);
    assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, [], 'Chrome sees the app as installable');
    log('install banner shown; Install opens Android prompt; Chrome reports no installability errors');

    // ---- event forms on the phone: birth form → print on the phone + saved on the PC under the person
    await phone.click('.mnav a:has-text("Forms")');
    await phone.click('#pnew-birth');
    await phone.waitForSelector('.eform');
    await phone.fill('[data-path="address.villageEn"]', 'Mohallah Jangal Khel');
    await phone.fill('[data-path="address.villageUr"]', 'محلہ جنگل خیل');
    await phone.fill('[data-path="address.districtEn"]', 'Kohat');
    await phone.fill('[data-path="address.districtUr"]', 'کوہاٹ');
    await phone.click('button:has-text("Save this address")');
    await phone.fill('[data-path="applicant.nameEn"]', 'Gul Khan');
    await phone.fill('[data-path="applicant.nameUr"]', 'گل خان');
    await phone.fill('[data-path="applicant.cnic"]', '1610155555551');
    await phone.fill('[data-path="child.nameEn"]', 'Bilal Khan');
    await phone.fill('[data-path="child.nameUr"]', 'بلال خان');
    await phone.check('input[name="child.gender"][value="m"]');
    await phone.fill('[data-path="child.dob"]', '2026-01-20');
    await shot(phone, 'phone-birth-form');
    await phone.click('#formSubmit');
    await phone.waitForSelector('.modal-head:has-text("Print which forms")');
    await phone.click('.modal-foot button:has-text("Print & save")');
    await phone.waitForURL(/forms\/print\.html/, { timeout: 60000 });
    await phone.waitForFunction(() => document.querySelectorAll('#pages .page').length === 3, null, { timeout: 30000 });
    await phone.waitForTimeout(800);
    await shot(phone, 'phone-birth-print');
    log('phone: birth form → print preview with the 3 filled papers');
    const gulDir = path.join(BASE, 'SmartScan', 'Users', 'User_001_ali', 'Documents', 'Gul_Khan');
    await until(() => fs.existsSync(gulDir) && fs.readdirSync(gulDir).filter((f) => f.endsWith('.jpg')).length === 3, 120000, 'birth form pages saved on the PC');
    log(`phone birth form saved on the PC: Documents/Gul_Khan/{${fs.readdirSync(gulDir).sort().join(', ')}}`);
    await until(async () => (await pc.evaluate(() => window.smartscan.call('forms:addresses'))).some((a) => a.villageEn === 'Mohallah Jangal Khel'), 60000, 'address from phone on PC');
    log('address saved on the phone is in the PC address book');

    // ---- death form on the phone → print preview (3 papers) + saved on the PC under the deceased
    await phone.click('#back');
    await phone.waitForSelector('#pnew-death');
    await phone.click('#pnew-death');
    await phone.waitForSelector('.eform.ev-death');
    await phone.fill('[data-path="applicant.nameEn"]', 'Noor Khan');
    await phone.fill('[data-path="applicant.nameUr"]', 'نور خان');
    await phone.fill('[data-path="deceased.nameEn"]', 'Akbar Khan');
    await phone.fill('[data-path="deceased.nameUr"]', 'اکبر خان');
    await phone.fill('[data-path="deceased.dod"]', '2026-11-02');
    await shot(phone, 'phone-death-form');
    await phone.click('#formSubmit');
    await phone.waitForSelector('.modal-head:has-text("Print which forms")');
    await phone.click('.modal-foot button:has-text("Print & save")');
    await phone.waitForURL(/forms\/print\.html/, { timeout: 60000 });
    await phone.waitForFunction(() => document.querySelectorAll('#pages .page').length === 3, null, { timeout: 30000 });
    await phone.waitForTimeout(800);
    await shot(phone, 'phone-death-print');
    const akbarDir = path.join(BASE, 'SmartScan', 'Users', 'User_001_ali', 'Documents', 'Akbar_Khan');
    await until(() => fs.existsSync(akbarDir) && fs.readdirSync(akbarDir).filter((f) => f.endsWith('.jpg')).length === 3, 120000, 'death form pages saved on the PC');
    log('phone: death form → print preview + 3 papers saved on the PC under the deceased');

    // ---- marriage form on the phone (Save only) → 2 papers on the PC under the groom
    await phone.click('#back');
    await phone.waitForSelector('#pnew-marriage');
    await phone.click('#pnew-marriage');
    await phone.waitForSelector('.eform.ev-marriage');
    await phone.fill('[data-path="groom.nameEn"]', 'Sajid Khan');
    await phone.fill('[data-path="groom.nameUr"]', 'ساجد خان');
    await phone.fill('[data-path="bride.nameUr"]', 'زینب بی بی');
    await phone.fill('[data-path="nikah.date"]', '2026-11-25');
    await shot(phone, 'phone-marriage-form');
    await phone.click('#formSubmit');
    await phone.waitForSelector('.modal-head:has-text("Print which forms")');
    await phone.click('.modal-foot button:has-text("Save only")');
    const sajidDir = path.join(BASE, 'SmartScan', 'Users', 'User_001_ali', 'Documents', 'Sajid_Khan');
    await until(() => fs.existsSync(sajidDir) && fs.readdirSync(sajidDir).filter((f) => f.endsWith('.jpg')).length === 2, 120000, 'marriage form pages saved on the PC');
    log('phone: marriage form → 2 papers saved on the PC under the groom');
    await phone.waitForSelector('.mnav');

    // ---- PC shows the phone + activity
    await pc.click('.nav-item[data-nav="dashboard"]');
    await pc.click('.nav-item[data-nav="portal"]');
    await pc.waitForSelector('text=Paired phones (1)');
    await shot(pc, 'pc-portal');
    // revoke → phone is told
    await pc.click('button:has-text("Remove")');
    await pc.click('.modal-foot button:has-text("Remove")');
    await phone.reload();
    await phone.waitForSelector('text=not connected yet', { timeout: 30000 });
    log('removing the phone on the PC disconnects it');
    console.log(`\nAll portal E2E checks passed. Screenshots: ${SHOTS}`);
  } catch (e) {
    console.error('\nPORTAL E2E FAILED:', e);
    process.exitCode = 1;
  } finally {
    await app?.close().catch(() => {});
    await browser?.close().catch(() => {});
    for (const p of procs) p.kill();
  }
})();
