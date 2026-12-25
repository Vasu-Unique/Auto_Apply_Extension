// Writes tests/e2e/fixtures/google.html, a practice form with the roles, attributes and behaviour of Google Forms.
import { writeFileSync } from 'node:fs';
let id = 0;
const next = () => `i${++id}`;
const item = (title, required, body) => {
  const h = next();
  return `<div class="Qr7Oae" role="listitem"><div class="geS5n"><div class="HoXoMd" role="heading" aria-level="3" id="${h}"><span class="M7eMe">${title}</span>${required ? '<span class="vnumgf" aria-label="Required question"> *</span>' : ''}</div><div class="gubaDc" id="${h}d"></div>${body(h)}<div class="SL4Sz" id="${h}e" role="alert"></div></div></div>`;
};
let entry = 1000;
const hidden = () => `<input type="hidden" name="entry.${++entry}" value="">`;
const text = (title, req, type = 'text') => item(title, req, (h) => `<div class="Xb9hP"><input type="${type}" class="whsOnd zHQkBf" jsname="YPqjbf" autocomplete="off" tabindex="0" aria-labelledby="${h} ${h}e" aria-describedby="${h}d ${h}e" ${req ? 'required' : ''} data-initial-value=""><div class="ndJi5d" aria-hidden="true">Your answer</div></div>${hidden()}`);
const para = (title, req) => item(title, req, (h) => `<textarea class="KHxj8b tL9Q4c" rows="1" aria-labelledby="${h} ${h}e" ${req ? 'required' : ''}></textarea>${hidden()}`);
const other = '<div class="other"><label><div role="ROLE" class="mark" aria-label="Other:" aria-checked="false" tabindex="0" data-value="__other_option__" data-answer-value="__other_option__"></div><span>Other:</span></label><input type="text" class="Hvn9fb" aria-label="Other response"></div>';
const radio = (title, req, options, o) => item(title, req, (h) => `<div role="radiogroup" aria-labelledby="${h}" aria-required="${req}"><span role="presentation">${options.map((x) => { const i = next(); return `<div class="nWQGrd"><label for="${i}" class="docssharedWizToggleLabeledContainer"><div id="${i}" class="mark" role="radio" aria-label="${x}" data-value="${x}" aria-checked="false" tabindex="0"></div><span dir="auto">${x}</span></label></div>`; }).join('')}${o ? other.replace('ROLE', 'radio') : ''}</span></div>${hidden()}`);
const checks = (title, req, options, o) => item(title, req, (h) => `<div role="list" aria-labelledby="${h}">${options.map((x) => { const i = next(); return `<div role="listitem"><label for="${i}"><div id="${i}" class="mark" role="checkbox" aria-label="${x}" data-answer-value="${x}" aria-checked="false" tabindex="0"></div><span>${x}</span></label></div>`; }).join('')}${o ? `<div role="listitem">${other.replace('ROLE', 'checkbox')}</div>` : ''}</div>${hidden()}`);
const option = (x, sel) => `<div class="MocG8c" jsname="wQNmvb" role="option" aria-selected="${sel}" data-value="${x === 'Choose' ? '' : x}" tabindex="${sel ? 0 : -1}"><span class="vRMGwf">${x}</span></div>`;
const drop = (title, req, options) => item(title, req, (h) => `<div class="jgvuAb" jsname="W85ice" role="listbox" aria-expanded="false" aria-labelledby="${h}" tabindex="0"><div jsname="LgbsSe" role="presentation"><div class="ry3kXd" jsname="d9BH4c" role="presentation">${option('Choose', true)}${options.map((x) => option(x, false)).join('')}</div></div><div class="OA0qNb" jsname="V68bde" role="presentation" style="display:none"></div></div>${hidden()}`);
const file = (title) => item(title, true, () => `<div>Upload 1 supported file. Max 10 MB.</div><div role="button" class="btn" aria-label="Add file" tabindex="0">Add file</div>`);

const one = [
  text('Candidate name', true), text('Email ID', true), text('WhatsApp Number', true), text('Current Location', true),
  drop('Total Experience', true, ['Fresher', '0-1 year', '1-2 years', '2-3 years', '3-5 years']),
  radio('Notice Period', true, ['Immediate', '15 days', '30 days', '60 days'], true),
  text('Current CTC (in LPA)', true), text('Expected CTC (in LPA)', true),
  text('Resume Link (Google Drive)', true), file('Upload your resume'),
];
const two = [
  checks('Which design tools do you use?', true, ['Figma', 'Adobe XD', 'Sketch', 'Framer'], true),
  radio('Are you willing to relocate to Chennai?', true, ['Yes', 'No']),
  text('Date of birth', false, 'date'), radio('How familiar are you with Git?', true, ['1', '2', '3', '4', '5']),
  text('LinkedIn profile URL', true), para('Why do you want to work at Kaveri Labs?', false),
  checks('Declaration', true, ['I confirm that the details are correct']),
];
const page = (n, items) => `<form class="page" data-page="${n}"${n > 1 ? ' hidden' : ''}><div role="list">${items.join('')}</div><div role="button" class="btn go">${n === 1 ? 'Next' : 'Submit'}</div></form>`;
writeFileSync('tests/e2e/fixtures/google.html', `<!doctype html><html><head><title>UI/UX Designer Application</title><meta property="og:title" content="UI/UX Designer Application"><meta property="og:site_name" content="Google Docs"><meta property="og:description" content="We need someone strong in Figma, Prototyping and Design Systems."><style>
body{margin:0;padding:24px 12px 60px;background:#f0ebf8;color:#202124;font:14px/1.5 Roboto,system-ui,sans-serif}
.top,.geS5n{max-width:640px;margin:0 auto 12px;padding:22px 24px;border:1px solid #dadce0;border-radius:8px;background:#fff}
.top{border-top:10px solid #673ab7}.top [role=heading]{font-size:30px;line-height:1.2}
.HoXoMd{margin-bottom:14px;font-size:16px}.vnumgf{color:#d93025}
.Xb9hP{position:relative;max-width:340px}.ndJi5d{position:absolute;top:6px;left:0;color:#70757a;pointer-events:none}.has .ndJi5d{display:none}
.whsOnd,.KHxj8b,.Hvn9fb{width:100%;padding:6px 0;border:0;border-bottom:1px solid #bdbdbd;background:none;font:inherit}.Hvn9fb{width:200px}
label{display:inline-flex;align-items:center;gap:12px;padding:6px 0;cursor:pointer}.mark{width:18px;height:18px;border:2px solid #5f6368;border-radius:50%}[role=checkbox].mark{border-radius:3px}.mark[aria-checked=true]{border-color:#673ab7;background:#673ab7;box-shadow:inset 0 0 0 3px #fff}
.jgvuAb{position:relative;width:210px;border:1px solid #dadce0;border-radius:4px;cursor:pointer}.MocG8c{padding:11px 16px}.ry3kXd .MocG8c[aria-selected=false]{display:none}.OA0qNb{position:absolute;z-index:2;top:0;left:0;width:100%;background:#fff;box-shadow:0 2px 8px #0004}
.btn{display:inline-block;padding:9px 22px;border-radius:4px;background:#673ab7;color:#fff;cursor:pointer}form{max-width:640px;margin:auto}[hidden]{display:none!important}
</style></head><body><div class="top"><div role="heading" aria-level="1">UI/UX Designer Application</div><p>We need someone strong in Figma, Prototyping and Design Systems.</p></div>
${page(1, one)}${page(2, two)}
<script>
// Like the real thing, answers are read from events, never from what is merely shown.
const store = (el, v) => { el.closest('.geS5n').querySelector('input[type=hidden]').value = v; };
window.answers = () => Object.fromEntries([...document.querySelectorAll('.geS5n')].filter((q) => q.querySelector('input[type=hidden]')).map((q) => [q.querySelector('.M7eMe').textContent, q.querySelector('input[type=hidden]').value]));
document.addEventListener('input', (e) => { if (e.target.matches('.whsOnd,.KHxj8b')) { store(e.target, e.target.value); e.target.parentElement.classList.toggle('has', !!e.target.value); } });
document.addEventListener('click', (e) => {
  const mark = e.target.closest('.mark');
  if (mark?.getAttribute('role') === 'radio') { mark.closest('[role=radiogroup]').querySelectorAll('.mark').forEach((m) => m.setAttribute('aria-checked', m === mark)); store(mark, mark.dataset.value); }
  if (mark?.getAttribute('role') === 'checkbox') { mark.setAttribute('aria-checked', mark.getAttribute('aria-checked') !== 'true'); store(mark, [...mark.closest('[role=list]').querySelectorAll('[aria-checked=true]')].map((m) => m.dataset.answerValue).join('|')); }
  const label = e.target.closest('label'); if (label && !mark) label.querySelector('.mark')?.click();
  const box = e.target.closest('.jgvuAb');
  if (box) {
    const pop = box.querySelector('.OA0qNb'), pick = e.target.closest('.OA0qNb [role=option]');
    if (pick) { box.querySelectorAll('.ry3kXd [role=option]').forEach((o) => o.setAttribute('aria-selected', o.dataset.value === pick.dataset.value)); store(box, pick.dataset.value); pop.style.display = 'none'; pop.innerHTML = ''; box.setAttribute('aria-expanded', false); }
    else if (box.getAttribute('aria-expanded') === 'false') { box.setAttribute('aria-expanded', true); setTimeout(() => { pop.innerHTML = box.querySelector('.ry3kXd').innerHTML; pop.style.display = ''; }, 120); }
  }
  if (e.target.closest('.go')) { const f = e.target.closest('form'); if (f.dataset.page === '1') { f.hidden = true; f.nextElementSibling.hidden = false; scrollTo(0, 0); } else { window.submits = (window.submits || 0) + 1; f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); } }
});
</script></body></html>
`);
