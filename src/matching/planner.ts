import { draftAnswer } from '../answers/generator';
import { detectIntent, type Intent } from '../answers/intents';
import type { AppData, FieldDescriptor, JobContext, OptionTarget, Profile, RolePreset, SavedAnswer } from '../core/types';
import { RULE_BY_KEY, type ProfileKey } from './dictionary';
import { CONFIDENT, classify, type Match } from './matcher';
import { normalize, similarity } from './normalize';
import { matchOption } from './options';
import { resolveValue, type PageHints } from './values';

export type PlanStatus =
  | 'ready'      // confident match with a saved value
  | 'suggested'  // likely match, needs a click
  | 'filled'     // SmartApply put the value there
  | 'existing'   // had a value already
  | 'draft'      // written answer to review
  | 'missing'    // recognised, but nothing saved
  | 'attention'; // left for the user

export interface PlanItem {
  id: string;
  frameId: number;
  field: FieldDescriptor;
  status: PlanStatus;
  /** What this field was recognised as, e.g. "Expected CTC". */
  source: string;
  key: ProfileKey | null;
  value: string;
  target?: OptionTarget;
  many?: string[];
  note: string;
  intent: Intent | null;
  resumeId?: string;
  /** Saving a typed value back to the library makes sense. */
  canRemember: boolean;
}

export interface FrameField { frameId: number; field: FieldDescriptor }

export function applyPreset(profile: Profile, preset: RolePreset | null): Profile {
  if (!preset) return profile;
  return {
    ...profile,
    professional: { ...profile.professional, designation: preset.designation || profile.professional.designation },
    compensation: {
      ...profile.compensation,
      expectedCtc: preset.expectedCtc || profile.compensation.expectedCtc,
      noticePeriodDays: preset.noticePeriodDays || profile.compensation.noticePeriodDays,
    },
    preferences: {
      ...profile.preferences,
      preferredLocations: preset.preferredLocations.length ? preset.preferredLocations : profile.preferences.preferredLocations,
    },
    links: { ...profile.links, portfolio: preset.portfolio || profile.links.portfolio },
  };
}

/** The preset whose keyword appears in the job title or company; the longest keyword wins. */
export function suggestPreset(presets: RolePreset[], job: JobContext): RolePreset | null {
  const text = ` ${normalize(`${job.title} ${job.company}`)} `;
  let best: { preset: RolePreset; length: number } | null = null;
  for (const preset of presets) {
    for (const keyword of preset.keywords.map(normalize)) {
      if (keyword && text.includes(` ${keyword} `) && keyword.length > (best?.length ?? 0)) best = { preset, length: keyword.length };
    }
  }
  return best?.preset ?? null;
}

/** "Why do you want to work at Acme?" names the company even when the page does not. */
export const companyIn = (question: string) =>
  question.match(/\b(?:work (?:at|for|with)|join(?:ing)?|part of)\s+((?:[A-Z][\w&.-]*)(?:\s+[A-Z][\w&.-]*){0,3})/)?.[1].replace(/[.]$/, '') ?? '';

export function findSavedAnswer(question: string, company: string, answers: SavedAnswer[]): SavedAnswer | null {
  const intent = detectIntent(question);
  let best: { answer: SavedAnswer; score: number } | null = null;
  for (const answer of answers) {
    if (!answer.answer.trim()) continue;
    if (answer.company && normalize(answer.company) !== normalize(company)) continue;
    let score = similarity(question, answer.question);
    if (intent && detectIntent(answer.question) === intent) score = Math.max(score, 0.9);
    if (answer.company) score += 0.05;
    if (score >= 0.82 && score > (best?.score ?? 0)) best = { answer, score };
  }
  return best?.answer ?? null;
}

const WORK_SECTION = /\b(work|employment|professional|job) (experience|history|details)\b|\bexperience\b|\bemployment\b|\bemployer\b/;
const EDUCATION_SECTION = /\b(education|academic|qualification|degree|school|college)\b/;
const WORK_KEYS = new Set<ProfileKey>(['designation', 'company', 'startDate', 'endDate', 'responsibilities', 'jobLocation']);
const EDUCATION_KEYS = new Set<ProfileKey>(['degree', 'college', 'fieldOfStudy', 'cgpa', 'graduationYear', 'startDate', 'endDate']);

const longText = (f: FieldDescriptor) => f.kind === 'textarea' || f.kind === 'richtext';
const choiceKinds = new Set(['select', 'combobox', 'radio', 'checkbox', 'checkboxGroup']);

interface PlanInput {
  fields: FrameField[];
  data: AppData;
  preset: RolePreset | null;
  job: JobContext;
  /** Resume chosen for this application. */
  resumeId: string | null;
}

export function buildPlan({ fields, data, preset, job, resumeId }: PlanInput): PlanItem[] {
  const profile = applyPreset(data.profile, preset);
  const { settings } = data;
  const classified = fields.map(({ frameId, field }) => ({
    frameId, field, result: classify(field, profile.professional.designation),
  }));
  const keyOf = (i: number) => { const r = classified[i].result; return r.type === 'match' ? r.match.key : null; };
  const keys = classified.map((_, i) => keyOf(i));
  const hasCountryCode = keys.includes('phoneCountryCode');
  const isMonths = (f: FieldDescriptor) => /\bmonths?\b/.test(normalize(f.label || f.name)) && !/\byears?\b/.test(normalize(f.label || f.name));
  const hasMonthsField = classified.some((c, i) => keys[i] === 'totalExperience' && isMonths(c.field))
    && keys.filter((k) => k === 'totalExperience').length > 1;
  const blocks = { work: { entry: 0, seen: new Set<string>() }, education: { entry: 0, seen: new Set<string>() } };

  const items: PlanItem[] = [];
  for (const { frameId, field, result } of classified) {
    if (result.type === 'ignore') continue;
    const item: PlanItem = {
      id: `${frameId}:${field.uid}`, frameId, field, status: 'attention', source: '', key: null, value: '', note: '', intent: null, canRemember: false,
    };
    items.push(item);
    const match: Match | null = result.type === 'match' ? result.match : null;

    // Repeated sections: the second "Company" is the second saved job.
    const hints: PageHints = { hasCountryCode, hasMonthsField, entry: 0, group: null };
    if (match) {
      const section = normalize(field.section);
      if (match.key === 'location' && normalize(field.label) === 'location' && WORK_SECTION.test(section)) match.key = 'jobLocation';
      const school = EDUCATION_KEYS.has(match.key) && EDUCATION_SECTION.test(section);
      if (school) hints.group = 'education';
      else if (WORK_KEYS.has(match.key) && WORK_SECTION.test(section) && !/\b(current|present)\b/.test(normalize(field.label))) hints.group = 'work';
      if (hints.group) {
        // "Work Experience 2" says which entry it is. Otherwise a question seen before starts the next entry.
        const block = blocks[hints.group];
        const slot = `${match.key}:${normalize(field.label)}`;
        const numbered = section.match(/\b(\d{1,2})$/);
        if (numbered) block.entry = Math.max(0, Number(numbered[1]) - 1);
        else if (block.seen.has(slot)) { block.entry++; block.seen.clear(); }
        block.seen.add(slot);
        hints.entry = block.entry;
      }
      if (match.key === 'startDate' && !hints.group) match.key = 'availableFrom';
    }

    if (field.filledByUs) {
      item.status = 'filled';
      item.value = field.value;
      item.source = match ? RULE_BY_KEY[match.key].name : 'Saved answer';
      item.key = match?.key ?? null;
      continue;
    }

    fillItem();
    if (field.value && item.status !== 'filled') {
      // Never replace what is already there without a click.
      item.note = item.status === 'ready' || item.status === 'suggested' ? '' : item.note;
      if (item.status !== 'ready' && item.status !== 'suggested') item.value = '';
      item.status = 'existing';
    }

    function fillItem() {
      if (field.kind === 'unsupported') { item.note = 'This one has to be done by hand on the page.'; return; }

      if (field.kind === 'file') {
        if (match?.key === 'resume') {
          item.source = 'Resume';
          item.key = 'resume';
          const resume = data.resumes.find((r) => r.id === resumeId);
          if (!resume) { item.status = 'missing'; item.note = 'No resume saved yet'; return; }
          if (!accepts(field.accept, resume.fileName, resume.mimeType)) { item.note = `This upload does not accept ${resume.fileName.split('.').pop()?.toUpperCase()} files.`; return; }
          Object.assign(item, { status: settings.attachResume ? 'ready' : 'suggested', value: resume.fileName, resumeId: resume.id });
        } else {
          item.source = match ? RULE_BY_KEY[match.key].name : '';
          item.note = result.type === 'manual' ? result.reason : 'Attach this file yourself.';
        }
        return;
      }

      // An answer the user saved for this question beats every guess.
      const saved = field.label ? findSavedAnswer(field.label, job.company, data.answers) : null;
      if (saved) {
        const value = field.maxLength > 0 ? saved.answer.slice(0, field.maxLength) : saved.answer;
        const fits = saved.answer.length <= (field.maxLength > 0 ? field.maxLength : Infinity);
        Object.assign(item, { source: 'Saved answer', value, target: { texts: [saved.answer] }, many: saved.answer.split(/\s*[,\n]\s*/), canRemember: true });
        item.status = !settings.autoFillSavedAnswers || !fits ? 'suggested' : 'ready';
        if (!fits) item.note = 'Your saved answer is longer than this field allows, so check the ending.';
        checkOptions();
        return;
      }
      if (result.type === 'manual') { item.note = result.reason; item.canRemember = choiceKinds.has(field.kind) || field.kind === 'text'; return; }

      const intent = longText(field) || (field.kind === 'text' && field.label.length > 18) ? detectIntent(field.label || field.placeholder) : null;
      if (intent) {
        item.intent = intent;
        item.canRemember = true;
        if (!settings.answersEnabled) { item.note = 'Answer drafts are turned off in Settings.'; return; }
        const draft = draftAnswer(intent, profile, job.company ? job : { ...job, company: companyIn(field.label) }, field.maxLength);
        item.status = draft.text ? 'draft' : 'missing';
        item.source = 'Draft';
        item.value = draft.text;
        item.note = draft.needs.length ? `${draft.text ? 'Better with' : 'Add'} ${draft.needs.join(' and ')}.` : '';
        return;
      }

      if (!match) { item.note = 'Not something your profile covers.'; item.canRemember = true; return; }
      // A long free-text question that merely mentions a profile word is still a question.
      if (longText(field) && normalize(field.label).split(' ').length > 7 && !['skills', 'summary', 'address', 'certifications', 'achievements', 'expectedCtc', 'currentCtc', 'noticePeriod', 'portfolio'].includes(match.key)) {
        item.note = 'Needs a written answer.';
        item.canRemember = true;
        return;
      }
      item.key = match.key;
      item.source = RULE_BY_KEY[match.key].name;
      const value = resolveValue(match.key, profile, field, hints);
      if (!value.ok) {
        item.status = value.canSave ? 'missing' : 'attention';
        item.note = value.reason;
        item.canRemember = !hints.group;
        return;
      }
      Object.assign(item, { value: value.text, target: value.target, many: value.many, note: value.note ?? '' });
      item.status = (match.score >= CONFIDENT || settings.fillSuggested) && !value.confirm ? 'ready' : 'suggested';
      if (field.maxLength > 0 && value.text.length > field.maxLength && !choiceKinds.has(field.kind)) {
        item.status = 'attention';
        item.note = `Longer than the ${field.maxLength} characters allowed here.`;
      }
      checkOptions();
    }

    /** Resolve the choice now, so the review shows exactly what will be selected. */
    function checkOptions() {
      if (!choiceKinds.has(field.kind)) return;
      if (field.kind === 'checkbox') {
        // A lone checkbox is a statement to agree to, not a value to look up.
        item.status = 'attention';
        item.note = 'Tick this yourself if it applies.';
        return;
      }
      if (field.kind === 'checkboxGroup') {
        const hits = pickMany(field.options, item.many ?? item.target?.texts ?? []);
        if (!hits.length) { item.status = 'attention'; item.note = 'None of the options match your profile.'; return; }
        item.many = hits;
        item.value = hits.join(', ');
        return;
      }
      if (!field.options.length) return; // Opens on click; matched at fill time.
      const index = matchOption(field.options, item.target ?? { texts: [item.value] });
      if (index < 0) {
        item.note = `No option matches "${item.value}".`;
        item.status = 'attention';
        return;
      }
      item.value = field.options[index];
      item.target = { texts: [item.value] };
    }
  }
  return items;
}

export const pickMany = (options: string[], wanted: string[]) => {
  const names = wanted.map(normalize).filter(Boolean);
  return options.filter((o) => names.includes(normalize(o)));
};

function accepts(accept: string, fileName: string, mimeType: string): boolean {
  if (!accept.trim()) return true;
  const name = fileName.toLowerCase();
  return accept.toLowerCase().split(',').map((a) => a.trim()).some((a) =>
    a === '*' || a === '*/*' || (a.startsWith('.') ? name.endsWith(a) : a.endsWith('/*') ? mimeType.startsWith(a.slice(0, -1)) : a === mimeType));
}
