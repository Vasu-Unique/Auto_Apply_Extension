import { describe, expect, it } from 'vitest';
import { draftAnswer, fitLength } from '../../src/answers/generator';
import { detectIntent } from '../../src/answers/intents';
import { SEED_PROFILE } from '../../src/core/profile';
import { cleanProfile, parseBackup } from '../../src/core/storage';
import type { AppData, FieldDescriptor } from '../../src/core/types';
import { DEFAULT_SETTINGS } from '../../src/core/profile';
import { classify } from '../../src/matching/matcher';
import { matchOption, parseRange } from '../../src/matching/options';
import { buildPlan, companyIn, suggestPreset } from '../../src/matching/planner';
import { emptyPreset } from '../../src/core/storage';

const field = (label: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  uid: 'f', kind: 'text', inputType: 'text', label, placeholder: '', description: '', section: '', name: '', htmlId: '', automationId: '',
  autocomplete: '', options: [], value: '', required: false, accept: '', maxLength: 0, step: '', filledByUs: false, ...extra,
});
const keyFor = (label: string, extra = {}) => { const r = classify(field(label, extra), 'UI/UX Designer'); return r.type === 'match' ? r.match.key : r.type; };
const profile = structuredClone(SEED_PROFILE);
profile.compensation = { currency: 'INR', currentCtc: '450000', expectedCtc: '700000', noticePeriodDays: '30' };
profile.preferences.workAuthCountries = ['India'];
const data: AppData = { profile, settings: DEFAULT_SETTINGS, presets: [], answers: [], resumes: [] };
const job = { title: '', company: '', description: '' };
const plan = (f: FieldDescriptor, d = data) => buildPlan({ fields: [{ frameId: 0, field: f }], data: d, preset: null, job, resumeId: null })[0];

describe('recognising questions', () => {
  it.each([
    ['Current Job Title', 'designation'], ['Present Designation', 'designation'], ['Current Role', 'designation'], ['Professional Title', 'designation'],
    ['E-mail ID *', 'email'], ['Mobile No.', 'phone'], ['Expected C.T.C (in LPA)', 'expectedCtc'], ['What is your current CTC?', 'currentCtc'],
    ['How soon can you join?', 'noticePeriod'], ['Total Work Experience (in years)', 'totalExperience'], ['LinkedIn URL', 'linkedin'], ['WhatsApp Number', 'phone'], ['Resume Link (Google Drive)', 'resumeLink'], ['Year of Passing', 'graduationYear'],
    ['How many years of experience do you have as a UI designer?', 'totalExperience'],
  ])('%s', (label, key) => expect(keyFor(label)).toBe(key));

  it.each([
    ["Father's Name", 'manual'], ['Years of experience with Kubernetes', 'unknown'], ['Reference email', 'manual'], ['I agree to the terms', 'manual'],
    ['Alternate Email', 'unknown'], ['OTP', 'ignore'], ['10th Percentage', 'unknown'], ['Why Company?', 'unknown'],
  ])('does not guess: %s', (label, result) => expect(keyFor(label)).toBe(result));

  it('uses the internal name only when nothing readable is shown', () => {
    expect(keyFor('', { name: 'candidate[firstName]' })).toBe('firstName');
    expect(plan(field('Nickname of your pet', { name: 'last_name' })).status).not.toBe('ready');
  });
});

describe('choosing options', () => {
  const years = (value: number) => ({ texts: [], number: { value, unit: 'years' as const } });
  it('puts a number in the right range', () => {
    expect(matchOption(['Select', '0-1 years', '1-2 years', '2-3 years', '3+ years'], years(2.5))).toBe(3);
    expect(matchOption(['1', '2', '3'], years(2.5))).toBe(1);
    expect(matchOption(['5+ years', '10+ years'], years(2.5))).toBe(-1);
  });
  it('reads notice periods and salaries', () => {
    expect(parseRange('1 Month', 'days')).toEqual([30, 30]);
    expect(parseRange('Less than 15 days', 'days')).toEqual([0, 15]);
    expect(parseRange('3-5 LPA', 'money')).toEqual([3e5, 5e5]);
  });
  it('is not fooled by similar names', () => {
    expect(matchOption(['British Indian Ocean Territory', 'India'], { texts: ['India'] })).toBe(1);
    expect(matchOption(['Female', 'Male'], { texts: ['Male'] })).toBe(1);
    expect(matchOption(['Yes, now', 'Yes, later', 'No'], { texts: ['Yes'] })).toBe(-1);
  });
});

describe('planning', () => {
  it('converts salary to the unit asked for', () => {
    expect(plan(field('Expected CTC (in Lakhs)')).value).toBe('7');
    expect(plan(field('Current salary per month')).value).toBe('37500');
    expect(plan(field('Expected salary in USD')).status).toBe('attention');
  });
  it('answers work permission only for listed countries', () => {
    const o = { kind: 'select' as const, options: ['Yes', 'No'] };
    expect(plan(field('Are you authorized to work in India?', o))).toMatchObject({ status: 'ready', value: 'Yes' });
    expect(plan(field('Are you authorized to work in the United States?', o)).status).toBe('attention');
  });
  it('never proposes to replace a value by itself', () => expect(plan(field('First name', { value: 'Asha' })).status).toBe('existing'));
  it('reports recognised but blank details as missing', () => expect(plan(field('Email')).status).toBe('missing'));
  it('prefers a saved answer', () => {
    const answers = [{ id: '1', question: 'How did you hear about us?', answer: 'LinkedIn', company: '', updatedAt: 0 }];
    expect(plan(field('How did you hear about us'), { ...data, answers })).toMatchObject({ status: 'ready', value: 'LinkedIn' });
  });
  it('picks a role by job title', () => {
    const p = { ...emptyPreset(), name: 'PD', keywords: ['product designer'] };
    expect(suggestPreset([p], { ...job, title: 'Senior Product Designer' })?.name).toBe('PD');
    expect(suggestPreset([p], { ...job, title: 'Product Manager' })).toBeNull();
  });
});

describe('drafts', () => {
  it('recognises the question', () => {
    expect(detectIntent('Why are you looking for a job change?')).toBe('whyChange');
    expect(detectIntent('What makes you suitable for this position?')).toBe('whyHire');
    expect(detectIntent('Describe your experience working with design tokens')).toBeNull();
  });
  it('reads the company from the question', () => {
    expect(companyIn('Why do you want to work at PacketFabric?')).toBe('PacketFabric');
    expect(companyIn('Why do you want to join our company?')).toBe('');
  });
  it('asks instead of inventing', () => {
    for (const intent of ['goals', 'achievement', 'whyChange', 'strengths'] as const) {
      const draft = draftAnswer(intent, SEED_PROFILE, job);
      expect(draft.text).toBe('');
      expect(draft.needs.length).toBe(1);
    }
  });
  it('mentions only saved skills', () => {
    const { text } = draftAnswer('whyHire', SEED_PROFILE, { ...job, description: 'Needs Figma, Sketch and prototyping' });
    expect(text).toContain('Figma and Prototyping');
    expect(text).not.toContain('Sketch');
  });
  it('shortens at a sentence', () => expect(fitLength('I have 2.5+ years. I use Figma. More here.', 32)).toBe('I have 2.5+ years. I use Figma.'));
});

describe('stored data', () => {
  it('repairs damaged profiles', () => {
    const p = cleanProfile({ personal: { firstName: 5, email: 'a@b.co' }, education: 'x' });
    expect(p.personal).toMatchObject({ firstName: '', email: 'a@b.co' });
    expect(p.education).toEqual([]);
  });
  it('refuses foreign files', () => expect(() => parseBackup('{"a":1}')).toThrow());
});
