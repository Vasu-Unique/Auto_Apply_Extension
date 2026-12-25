// Collects public application questions from Greenhouse boards: node scripts/collect-questions.mjs out.json board...
import { writeFileSync } from 'node:fs';
const [out, ...boards] = process.argv.slice(2);
const get = async (u) => { const r = await fetch(u); return r.ok ? r.json() : null; };
const all = (await Promise.all(boards.map(async (b) => {
  const jobs = (await get(`https://boards-api.greenhouse.io/v1/boards/${b}/jobs`))?.jobs ?? [];
  const pick = [...jobs.filter((j) => /design/i.test(j.title)).slice(0, 4), ...jobs.slice(0, 3)];
  return Promise.all(pick.map(async (j) => {
    const d = await get(`https://boards-api.greenhouse.io/v1/boards/${b}/jobs/${j.id}?questions=true`);
    return (d?.questions ?? []).flatMap((q) => q.fields.slice(0, 1).map((f) => ({ board: b, label: q.label, required: !!q.required, type: f.type, options: (f.values ?? []).map((v) => v.label).slice(0, 60) })));
  }));
}))).flat(2);
const seen = new Map();
for (const q of all) { const k = q.label.trim().toLowerCase() + q.type; if (!seen.has(k)) seen.set(k, { ...q, count: 0 }); seen.get(k).count++; }
writeFileSync(out, JSON.stringify([...seen.values()], null, 1));
console.log(all.length, 'questions,', seen.size, 'distinct');
