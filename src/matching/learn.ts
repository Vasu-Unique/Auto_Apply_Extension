import type { Profile } from '../core/types';
import { firstNumber } from '../core/profile';
import type { ProfileKey } from './dictionary';

type Setter = (p: Profile, text: string) => void;
const words = (text: string) => text.split(/\s*,\s*/).filter(Boolean);

const SETTERS: Partial<Record<ProfileKey, Setter>> = {
  middleName: (p, t) => { p.personal.middleName = t; },
  preferredName: (p, t) => { p.personal.preferredName = t; },
  firstName: (p, t) => { p.personal.firstName = t; },
  lastName: (p, t) => { p.personal.lastName = t; },
  email: (p, t) => { p.personal.email = t; },
  phone: (p, t) => {
    const match = t.match(/^(\+\d{1,3})[\s-]+(.+)$/);
    if (match) p.personal.phoneCountryCode = match[1];
    p.personal.phone = match ? match[2] : t;
  },
  address: (p, t) => { p.personal.address = t; },
  city: (p, t) => { p.personal.city = t; },
  district: (p, t) => { p.personal.district = t; },
  state: (p, t) => { p.personal.state = t; },
  country: (p, t) => { p.personal.country = t; },
  postalCode: (p, t) => { p.personal.postalCode = t; },
  gender: (p, t) => { p.personal.gender = t; },
  nationality: (p, t) => { p.personal.nationality = t; },
  designation: (p, t) => { p.professional.designation = t; },
  relevantExperience: (p, t) => { p.professional.relevantExperience = t; },
  summary: (p, t) => { p.professional.summary = t; },
  skills: (p, t) => { p.professional.skills = words(t); },
  languages: (p, t) => { p.professional.languages = words(t); },
  certifications: (p, t) => { p.professional.certifications = words(t); },
  achievements: (p, t) => { p.professional.achievements = t.split('\n').filter(Boolean); },
  preferredLocations: (p, t) => { p.preferences.preferredLocations = words(t); },
  portfolio: (p, t) => { p.links.portfolio = t; },
  behance: (p, t) => { p.links.behance = t; },
  linkedin: (p, t) => { p.links.linkedin = t; },
  github: (p, t) => { p.links.github = t; },
  dribbble: (p, t) => { p.links.dribbble = t; },
  resumeLink: (p, t) => { p.links.resume = t; },
  otherLink: (p, t) => { p.links.other = t; },
  cgpa: (p, t) => { if (p.education[0]) p.education[0].cgpa = t; },
  noticePeriod: (p, t) => {
    const n = firstNumber(t);
    if (/immediate/i.test(t)) p.compensation.noticePeriodDays = '0';
    else if (n !== null) p.compensation.noticePeriodDays = String(n * (/month/i.test(t) ? 30 : /week/i.test(t) ? 7 : 1));
  },
};

/**
 * A copy of the profile with this value stored, or null when the field's wording leaves the unit or meaning
 * unclear (salary, dates). Those are kept as an answer to that exact question instead.
 */
export function saveToProfile(profile: Profile, key: ProfileKey, text: string): Profile | null {
  if (key === 'noticePeriod' && !/^\d+( ?(days?|weeks?|months?))?$|^immediate(ly)?$/i.test(text.trim())) return null;
  const set = SETTERS[key];
  if (!set) return null;
  const copy = structuredClone(profile);
  set(copy, text);
  return copy;
}
