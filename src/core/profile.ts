import type { EducationEntry, ExperienceEntry, Profile, Settings } from './types';

export const newId = () => crypto.randomUUID();

export const emptyEducation = (): EducationEntry => ({
  id: newId(), degree: '', field: '', college: '', startYear: '', endYear: '', cgpa: '', cgpaScale: '10',
});

export const emptyExperience = (): ExperienceEntry => ({
  id: newId(), company: '', title: '', location: '', startDate: '', endDate: '', current: false, responsibilities: '',
});

export const EMPTY_PROFILE: Profile = {
  personal: {
    firstName: '', middleName: '', lastName: '', preferredName: '', email: '', phoneCountryCode: '', phone: '',
    address: '', city: '', district: '', state: '', country: '', postalCode: '', dateOfBirth: '', gender: '', nationality: '',
  },
  professional: {
    designation: '', totalExperience: '', relevantExperience: '', summary: '', careerObjective: '', reasonForChange: '',
    lookingFor: '', skills: [], strengths: [], languages: [], certifications: [], achievements: [],
  },
  compensation: { currency: 'INR', currentCtc: '', expectedCtc: '', noticePeriodDays: '' },
  preferences: {
    preferredLocations: [], workMode: '', openToRelocate: '', workAuthCountries: [], needsSponsorship: '', availableFrom: '',
  },
  education: [],
  experience: [],
  links: { portfolio: '', behance: '', linkedin: '', github: '', dribbble: '', resume: '', other: '' },
};

type PartialProfile = { [K in keyof Profile]?: Profile[K] extends unknown[] ? Profile[K] : Partial<Profile[K]> };
/** Contents of seed.local.json, put here by the build. Absent in a fresh checkout. */
declare const __SEED__: PartialProfile | undefined;
const seed: PartialProfile = typeof __SEED__ === 'undefined' ? {} : __SEED__;

/** Starting data. Personal facts live in seed.local.json, which is never committed; without it the profile is blank. */
export const SEED_PROFILE: Profile = {
  personal: { ...EMPTY_PROFILE.personal, ...seed.personal },
  professional: { ...EMPTY_PROFILE.professional, ...seed.professional },
  compensation: { ...EMPTY_PROFILE.compensation, ...seed.compensation },
  preferences: { ...EMPTY_PROFILE.preferences, ...seed.preferences },
  education: seed.education ?? [],
  experience: seed.experience ?? [],
  links: { ...EMPTY_PROFILE.links, ...seed.links },
};

export const DEFAULT_SETTINGS: Settings = {
  answersEnabled: true,
  fillSuggested: false,
  attachResume: true,
  highlightFields: true,
  autoFillSavedAnswers: true,
};

export type ProfileSection = 'personal' | 'work' | 'experience' | 'education' | 'salary' | 'links' | 'story';

interface CompletionItem { label: string; section: ProfileSection; done: (p: Profile) => boolean }

const COMPLETION: CompletionItem[] = [
  { label: 'Name', section: 'personal', done: (p) => !!p.personal.firstName },
  { label: 'Email', section: 'personal', done: (p) => !!p.personal.email },
  { label: 'Phone', section: 'personal', done: (p) => !!p.personal.phone },
  { label: 'Location', section: 'personal', done: (p) => !!p.personal.city && !!p.personal.country },
  { label: 'Designation', section: 'work', done: (p) => !!p.professional.designation },
  { label: 'Total experience', section: 'work', done: (p) => !!p.professional.totalExperience },
  { label: 'Skills', section: 'work', done: (p) => p.professional.skills.length > 0 },
  { label: 'Work history', section: 'experience', done: (p) => p.experience.some((e) => e.company) },
  { label: 'Education', section: 'education', done: (p) => p.education.some((e) => e.degree && e.college) },
  { label: 'CGPA', section: 'education', done: (p) => p.education.some((e) => e.cgpa) },
  { label: 'Current CTC', section: 'salary', done: (p) => !!p.compensation.currentCtc },
  { label: 'Expected CTC', section: 'salary', done: (p) => !!p.compensation.expectedCtc },
  { label: 'Notice period', section: 'salary', done: (p) => !!p.compensation.noticePeriodDays },
  { label: 'Preferred locations', section: 'salary', done: (p) => p.preferences.preferredLocations.length > 0 },
  { label: 'Portfolio', section: 'links', done: (p) => !!p.links.portfolio },
  { label: 'LinkedIn', section: 'links', done: (p) => !!p.links.linkedin },
  { label: 'Career goals', section: 'story', done: (p) => !!p.professional.careerObjective },
  { label: 'Achievements', section: 'story', done: (p) => p.professional.achievements.length > 0 },
];

export function profileCompletion(profile: Profile) {
  const missing = COMPLETION.filter((item) => !item.done(profile));
  return {
    percent: Math.round(((COMPLETION.length - missing.length) / COMPLETION.length) * 100),
    missing: missing.map(({ label, section }) => ({ label, section })),
  };
}

export const fullName = (p: Profile) =>
  [p.personal.firstName, p.personal.middleName, p.personal.lastName].filter(Boolean).join(' ');

export const locationText = (p: Profile) =>
  [p.personal.city, p.personal.district, p.personal.state, p.personal.country]
    .filter((part, i, all) => part && all.indexOf(part) === i).join(', ');

/** The first number in a free-text value: "2.5+ years" -> 2.5 */
export function firstNumber(text: string): number | null {
  const match = text.replace(/(\d),(?=\d)/g, '$1').match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

export const experienceText = (value: string) =>
  !value ? '' : /[a-z]/i.test(value) ? value : `${value} years`;
