// Loads the built extension in Chromium and fills several kinds of form through the real interface.
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const only = (process.argv[2] ?? 'portal,react,workday,components,embed,google,data').split(',');
const here = resolve('tests/e2e/fixtures');
const work = mkdtempSync(join(tmpdir(), 'smartapply-'));
const shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
await build({ entryPoints: [join(here, 'react.tsx')], bundle: true, outfile: join(work, 'react.js'), jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'error' });
const server = createServer((req, res) => {
  const name = new URL(req.url, 'http://x').pathname.slice(1);
  const file = [join(here, name), join(work, name)].find((f) => name && existsSync(f));
  if (!file) return res.writeHead(404).end();
  res.setHeader('content-type', name.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8').end(readFileSync(file));
}).listen(0);
const port = server.address().port;

const dist = resolve('dist-test');
const context = await chromium.launchPersistentContext(join(work, 'profile'), {
  executablePath: process.env.CHROMIUM, headless: false, viewport: { width: 1200, height: 900 },
  args: ['--headless=new', `--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});
const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
const base = `chrome-extension://${new URL(worker.url()).host}`;
let failed = 0;
const check = (name, actual, expected) => {
  const ok = expected instanceof RegExp ? expected.test(String(actual)) : JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got ${JSON.stringify(actual)}\n     expected ${expected}`}`);
};
const errors = [];
const watch = (page) => { page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); return page; };

// --- Profile page: type details in, attach a resume ---------------------------
const app = watch(await context.newPage());
await app.goto(`${base}/app.html#profile`);
const fill = (label, value) => app.getByLabel(label, { exact: true }).first().fill(value);
check('starting name is loaded', await app.getByLabel('First name', { exact: true }).inputValue(), 'Asha');
check('email starts blank', await app.getByLabel('Email', { exact: true }).inputValue(), '');
for (const [l, v] of [['Email', 'test@example.com'], ['Code', '+91'], ['Phone', '9000000001'], ['PIN code', '638301'], ['Gender', 'Male'], ['Current CTC', '450000'], ['Expected CTC', '700000'], ['Notice period in days', '30']]) await fill(l, v);
await fill('Resume link', 'https://drive.example/resume'); await fill('Date of birth', '2002-05-14');
await app.getByLabel('Open to relocating').selectOption('yes');
await app.getByLabel('Countries you may work in without a visa').fill('India'); await app.keyboard.press('Enter');
await app.getByLabel('Need visa sponsorship elsewhere').selectOption('yes');
for (const [title, company, start] of [['UI/UX Designer', 'Acme Studio', '2024-03'], ['Design Intern', 'Beta Works', '2023-01']]) {
  await app.getByRole('button', { name: 'Add job' }).click();
  await app.getByLabel('Company', { exact: true }).last().fill(company);
  await app.getByLabel('Designation', { exact: true }).last().fill(title);
  await app.getByLabel('Start', { exact: true }).last().fill(start);
  if (company === 'Acme Studio') await app.getByLabel('I work here now').last().check(); else await app.getByLabel('End', { exact: true }).last().fill('2024-02');
}
await app.goto(`${base}/app.html#resumes`);
writeFileSync(join(work, 'Asha-Resume.pdf'), '%PDF-1.4\n' + 'x'.repeat(5000));
writeFileSync(join(work, 'notes.pdf'), 'hello');
await app.getByLabel('Resume files').setInputFiles(join(work, 'notes.pdf'));
check('a fake PDF is refused', await app.getByText('is not a PDF').waitFor({ timeout: 3000 }).then(() => 1, () => 0), 1);
await app.getByLabel('Resume files').setInputFiles(join(work, 'Asha-Resume.pdf'));
await app.getByLabel('Resume name').waitFor();
await app.goto(`${base}/app.html#roles`);
await app.getByRole('button', { name: 'Add role' }).click();
await app.getByLabel('Name', { exact: true }).fill('Product Designer');
await app.getByLabel('Choose it when the job mentions').fill('product designer'); await app.keyboard.press('Enter');
await app.getByLabel('Expected CTC').fill('900000');
await app.reload();
check('role survives a reload', await app.getByLabel('Expected CTC').inputValue(), '900000');

// --- The popup, following whichever tab is in front ---------------------------
const popup = watch(await context.newPage());
await popup.setViewportSize({ width: 392, height: 900 });
await popup.goto(`${base}/popup.html?view=panel`);
const press = (name) => popup.evaluate((n) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(n) && !b.disabled).click(), name);
const settled = () => popup.waitForFunction(() => { const h = document.querySelector('h1'); return h && !document.querySelector('header svg.animate-spin, header .\\[\\&_svg\\]\\:animate-spin') && ![...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('Filling')); }, null, { polling: 100, timeout: 30000 });
const open = async (path) => {
  const page = await context.newPage();
  await page.goto(`http://localhost:${port}/${path}`);
  await page.bringToFront();
  await popup.waitForFunction((t) => document.querySelector('h1')?.textContent.includes('found'), null, { polling: 100, timeout: 15000 });
  await page.waitForTimeout(700); await settled();
  return page;
};
const autofill = async (page) => { await press('Autofill'); await page.waitForTimeout(300); await popup.waitForFunction(() => ![...document.querySelectorAll('button')].some((b) => /^(Filling|Autofill \d)/.test(b.textContent)), null, { polling: 150, timeout: 40000 }).catch(() => {}); await page.waitForTimeout(500); };
const shot = async (name, page) => { if (!shots) return; await page.screenshot({ path: join(shots, `${name}-page.png`), fullPage: true }); await popup.screenshot({ path: join(shots, `${name}-popup.png`), fullPage: true }); };
const value = (page, sel) => page.locator(sel).inputValue();
const row = (label) => popup.locator('li', { hasText: label }).first();

let page;
if (only.includes('portal')) {
console.log('\nIndian-style portal, table layout, no label markup');
page = await open('portal.html');
await shot('portal-before', page);
await autofill(page);
await shot('portal-after', page);
for (const [n, v] of [['txt1', 'Asha Raman'], ['txt2', 'test@example.com'], ['txt3', '9000000001'], ['txt4', ''], ['exp', 'c'], ['cctc', '4.5'], ['ectc', '700000'], ['np', '1 Month'], ['desig', 'Designer'], ['q1', "Bachelor's Degree"], ['p10', ''], ['yop', '2025'], ['react', ''], ['hp_website', ''], ['why', ''], ['q', '']]) check(n, await value(page, `[name=${n}]`), v);
check('relocate yes', await page.locator('[name=rel][value="1"]').isChecked(), true);
check('gender', await page.locator('[name=g][value=m]').isChecked(), true);
check('skills ticked', await page.locator('[name=s]').evaluateAll((l) => l.map((x) => x.checked)), [true, false, true]);
check('tools ticked', await page.locator('[name=t1],[name=t2],[name=t3]').evaluateAll((l) => l.map((x) => x.checked)), [true, false, true]);
check('terms left alone', await page.locator('[name=terms]').isChecked(), false);
check('resume attached', await page.locator('[name=cv]').evaluate((i) => `${i.files[0]?.name}:${i.files[0]?.size}`), 'Asha-Resume.pdf:5009');
check('draft offered, names the company', await row('Why do you want to join').locator('textarea').inputValue(), /Kaveri Labs/);
check('draft fits the limit', (await row('Why do you want to join').locator('textarea').inputValue()).length <= 300, true);
await row('Why do you want to join').locator('button[type=submit]').evaluate((b) => b.click());
await page.waitForTimeout(900);
check('draft inserted after review', await value(page, '[name=why]'), /Kaveri Labs/);
await popup.evaluate(() => { const r = [...document.querySelectorAll('li')].find((l) => l.textContent.includes('experience in React')); const i = r.querySelector('input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '0'); i.dispatchEvent(new Event('input', { bubbles: true })); r.querySelector('[type=checkbox]').click(); });
await page.waitForTimeout(200);
await row('experience in React').locator('button[type=submit]').evaluate((b) => b.click());
await page.waitForTimeout(900);
check('typed answer filled', await value(page, '[name=react]'), '0');
check('nothing submitted', await page.evaluate(() => window.submits ?? 0), 0);
await page.reload(); await page.waitForTimeout(1200); await settled(); await autofill(page);
check('remembered answer reused', await value(page, '[name=react]'), '0');

}
if (only.includes('react')) {
console.log('\nReact form with react-select, async search, dependent field, two steps');
page = await open('react.html');
await autofill(page);
await shot('react-1', page);
check('step 1 state', await page.evaluate(() => window.values), { first: 'Asha', last: 'Raman', email: 'test@example.com', code: 'India (+91)', phone: '9000000001', country: 'India', loc: 'Hosur, Tamil Nadu, India', state: 'Tamil Nadu', file: 'Asha-Resume.pdf:5009' });
await page.click('#next');
await page.waitForTimeout(1200); await settled();
await autofill(page);
await shot('react-2', page);
const v2 = await page.evaluate(() => window.values);
check('no outline left on a question that was not filled', await page.locator('#us').evaluate((i) => [i, i.parentElement].some((e) => e.style.boxShadow)), false);
check('step 2 found by itself', [v2.years, v2.portfolio, v2.auth, v2.us, v2.ctc], ['2', 'https://asha.example/', 'Yes', undefined, '900000'].map((x) => x));
check('nothing submitted', await page.evaluate(() => window.submits ?? 0), 0);

}
if (only.includes('workday')) {
console.log('\nWorkday-style page, button dropdowns, repeated sections');
page = await open('workday.html');
await autofill(page);
await shot('workday', page);
check('dropdowns', await page.locator('.dd').allTextContents(), ['India', 'Select One', "Bachelor's Degree"]);
for (const [id, v] of [['input-3', 'Asha'], ['input-4', 'Raman'], ['j1', 'UI/UX Designer'], ['k1', 'Acme Studio'], ['d1', '03/2024'], ['j2', 'Design Intern'], ['k2', 'Beta Works'], ['d2', '01/2023'], ['e2', '02/2024'], ['u1', 'Example College'], ['l1', ''], ['r1', ''], ['r2', '']]) check(id, await value(page, `#${id}`), v);
check('nothing submitted', await page.evaluate(() => window.submits ?? 0), 0);

}
if (only.includes('components')) {
console.log('\nWeb components with closed shadow roots');
page = await open('components.html');
await autofill(page);
check('values', await page.locator('sa-field').evaluateAll((l) => l.map((x) => x.dataset.value)), ['Asha', 'https://www.linkedin.com/in/example/', '638301']);
check('custom radio', await page.locator('[role=radio]').evaluateAll((l) => l.map((x) => x.getAttribute('aria-checked'))), ['true', 'false']);
await popup.locator('li', { hasText: 'Tell us about yourself' }).locator('button[type=submit]').evaluate((b) => b.click());
await page.waitForTimeout(900);
check('rich text draft', await page.locator('[contenteditable]').textContent(), /UI\/UX Designer with 2\.5\+ years/);

}
if (only.includes('google')) {
console.log('\nGoogle Forms structure: text, choices, checkboxes, dropdown, date, two pages');
page = await open('google.html');
await autofill(page);
await shot('google-1', page);
const a1 = await page.evaluate(() => window.answers());
for (const [q, v] of [['Candidate name', 'Asha Raman'], ['Email ID', 'test@example.com'], ['WhatsApp Number', '+91 9000000001'], ['Current Location', 'Hosur, Krishnagiri, Tamil Nadu, India'], ['Total Experience', '2-3 years'], ['Notice Period', '30 days'], ['Current CTC (in LPA)', '4.5'], ['Expected CTC (in LPA)', '7'], ['Resume Link (Google Drive)', 'https://drive.example/resume']]) check(q, a1[q], v);
check('upload listed for the person', await row('Upload your resume').textContent(), /by hand/);
check('the Other box is not a question', await popup.getByText('Other response').count(), 0);
await page.click('.page[data-page="1"] .go');
await page.waitForTimeout(1200); await settled(); await autofill(page);
await shot('google-2', page);
const a2 = await page.evaluate(() => window.answers());
for (const [q, v] of [['Which design tools do you use?', 'Figma|Framer'], ['Are you willing to relocate to Chennai?', ''], ['Date of birth', '2002-05-14'], ['How familiar are you with Git?', ''], ['LinkedIn profile URL', 'https://www.linkedin.com/in/example/'], ['Why do you want to work at Kaveri Labs?', ''], ['Declaration', '']]) check(q, a2[q], v);
check('relocating to a named city waits for a click', await row('relocate to Chennai').getByRole('button', { name: 'Fill this' }).count(), 1);
await row('relocate to Chennai').getByRole('button', { name: 'Fill this' }).evaluate((b) => b.click()); await page.waitForTimeout(900);
check('and then fills', (await page.evaluate(() => window.answers()))['Are you willing to relocate to Chennai?'], 'Yes');
check('company read from the question', await row('Why do you want to work').locator('textarea').inputValue(), /join Kaveri Labs/);
check('nothing submitted', await page.evaluate(() => window.submits ?? 0), 0);
}
if (only.includes('embed')) {
console.log('\nForm inside a frame from another site');
page = await open('embed.html');
await autofill(page);
check('framed form', await page.frames()[1].locator('[name=txt1]').inputValue(), 'Asha Raman');

}
if (only.includes('data')) {
console.log('\nExport, import and privacy');
await app.bringToFront();
await app.goto(`${base}/app.html#settings`);
const [download] = await Promise.all([app.waitForEvent('download'), app.getByRole('button', { name: 'Export' }).click()]);
const file = join(work, 'export.json'); await download.saveAs(file);
await app.getByRole('button', { name: 'Reset profile' }).click(); await app.getByRole('button', { name: 'Reset profile' }).click();
await app.goto(`${base}/app.html#profile`);
check('reset cleared email', await app.getByLabel('Email', { exact: true }).inputValue(), '');
await app.goto(`${base}/app.html#settings`);
await app.getByLabel('Import file').setInputFiles(file);
await Promise.all([app.waitForEvent('load'), app.getByRole('button', { name: 'Replace my data' }).click()]);
await app.goto(`${base}/app.html#profile`);
check('import restored email', await app.getByLabel('Email', { exact: true }).inputValue(), 'test@example.com');
await app.goto(`${base}/app.html#settings`);
await app.getByLabel('Import file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
check('foreign file refused', await app.getByText('not a SmartApply export').waitFor({ timeout: 3000 }).then(() => 1, () => 0), 1);
const leak = await worker.evaluate(async () => { const [t] = await chrome.tabs.query({ url: 'http://localhost/*' }); const [r] = await chrome.scripting.executeScript({ target: { tabId: t.id }, func: async () => { try { return JSON.stringify(await chrome.storage.local.get()); } catch (e) { return 'blocked'; } } }); return r.result; });
check('scripts in web pages cannot read saved data', leak, 'blocked');

if (shots) {
  for (const [name, hash] of [['dashboard', 'dashboard'], ['profile', 'profile'], ['resumes', 'resumes'], ['answers', 'answers'], ['roles', 'roles'], ['settings', 'settings']]) { await app.goto(`${base}/app.html#${hash}`); await app.waitForTimeout(150); await app.screenshot({ path: join(shots, `app-${name}.png`), fullPage: name !== 'profile' }); }
}
}
check('no console errors in SmartApply pages', errors, []);
console.log(failed ? `\n${failed} checks failed` : '\nAll checks passed');
await context.close(); server.close(); process.exit(failed ? 1 : 0);
