import { experienceText, firstNumber, fullName, locationText } from '../core/profile';
import type { FieldDescriptor, OptionTarget, Profile } from '../core/types';
import type { ProfileKey } from './dictionary';
import { normalize } from './normalize';

export interface PageHints {
  hasCountryCode: boolean;
  hasMonthsField: boolean;
  /** Which work or education entry this field belongs to, counting from 0. */
  entry: number;
  group: 'work' | 'education' | null;
}

export type Resolved =
  | { ok: true; text: string; target?: OptionTarget; many?: string[]; note?: string; confirm?: boolean }
  | { ok: false; reason: string; canSave: boolean };

const missing = (reason = 'Not in your profile yet'): Resolved => ({ ok: false, reason, canSave: true });
const manual = (reason: string): Resolved => ({ ok: false, reason, canSave: false });

const COUNTRY_CODES: Record<string, string> = { india: 'IN', 'united states': 'US', 'united kingdom': 'GB', singapore: 'SG', 'united arab emirates': 'AE', canada: 'CA', australia: 'AU', germany: 'DE' };
const COUNTRY_WORDS: [RegExp, string][] = [
  [/\b(us|usa|u s|united states|america)\b/, 'united states'], [/\b(uk|united kingdom|britain)\b/, 'united kingdom'],
  [/\bindia\b/, 'india'], [/\bcanada\b/, 'canada'], [/\bsingapore\b/, 'singapore'], [/\b(uae|emirates|dubai)\b/, 'united arab emirates'],
  [/\baustralia\b/, 'australia'], [/\bgermany\b/, 'germany'], [/\b(eu|european union|europe)\b/, 'european union'], [/\bireland\b/, 'ireland'],
  [/\bnetherlands\b/, 'netherlands'], [/\bfrance\b/, 'france'], [/\bjapan\b/, 'japan'], [/\bspain\b/, 'spain'], [/\bpoland\b/, 'poland'],
  [/\b(brazil|mexico|israel|philippines|portugal|sweden|switzerland|colombia|argentina|korea|china|hong kong|malaysia|indonesia|new zealand)\b/, ''],
];

function countriesIn(label: string): string[] {
  return COUNTRY_WORDS.flatMap(([re, name]) => { const m = label.match(re); return m ? [name || m[1]] : []; });
}
const canonicalCountry = (text: string) => { const n = normalize(text); return countriesIn(n)[0] ?? n; };

function degreeTexts(degree: string, field: string): string[] {
  const d = normalize(degree);
  const full = [degree, field].filter(Boolean).join(' ');
  const out = [full, degree];
  const add = (re: RegExp, ...names: string[]) => { if (re.test(d)) out.push(...names); };
  add(/^bsc|bachelor of science/, 'BSc', 'Bachelor of Science');
  add(/^btech/, 'BTech', 'BTech/BE', 'BE/BTech', 'Bachelor of Technology');
  add(/^be\b/, 'BE', 'BE/BTech', 'BTech/BE', 'Bachelor of Engineering');
  add(/^ba\b/, 'BA', 'Bachelor of Arts');
  add(/^bcom/, 'BCom', 'Bachelor of Commerce');
  add(/^bca/, 'BCA', 'Bachelor of Computer Applications');
  add(/^bdes/, 'BDes', 'Bachelor of Design');
  add(/^msc/, 'MSc', 'Master of Science');
  add(/^mtech/, 'MTech', 'Master of Technology');
  add(/^mba/, 'MBA', 'Master of Business Administration');
  add(/^(b[a-z]{1,4}|be)\b|bachelor/, "Bachelor's Degree", 'Bachelors', "Bachelor's", 'Bachelor', "Bachelor's Degree or equivalent", 'Undergraduate Degree', 'Undergraduate', 'UG', 'Graduate / Bachelors', 'Graduation');
  add(/^(m[a-z]{1,4})\b|master/, "Master's Degree", 'Masters', "Master's", 'Master', 'Postgraduate', 'Post Graduate', 'PG');
  add(/phd|doctor/, 'PhD', 'Doctorate', 'Doctor of Philosophy');
  return out;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Writes YYYY, YYYY-MM or YYYY-MM-DD the way this field expects it. */
export function formatDate(iso: string, field: FieldDescriptor): Resolved {
  const [y, m, d] = iso.split('-');
  if (!y) return missing();
  const label = normalize(`${field.label} ${field.name}`);
  const part = /\bmonth\b/.test(label) && !/\byear\b/.test(label) ? 'month' : /\byear\b/.test(label) && !/\bmonth\b/.test(label) ? 'year' : null;
  if (part === 'year' || field.inputType === 'number') return { ok: true, text: y, target: { texts: [y] } };
  if (part === 'month') {
    if (!m) return missing('Your profile has the year but not the month');
    const name = MONTHS[Number(m) - 1];
    return { ok: true, text: field.kind === 'select' || field.kind === 'combobox' ? name : m, target: { texts: [name, name.slice(0, 3), m, String(Number(m))] } };
  }
  if (field.inputType === 'date') return m && d ? { ok: true, text: iso } : manual('Needs an exact day, which your profile does not have');
  if (field.inputType === 'month') return m ? { ok: true, text: `${y}-${m}` } : missing('Your profile has the year but not the month');
  if (field.options.length) return { ok: true, text: y, target: { texts: [m ? `${MONTHS[Number(m) - 1]} ${y}` : '', y] } };
  const hint = `${field.placeholder} ${field.description} ${field.label}`.toLowerCase();
  const pattern = hint.match(/\b(?:dd|mm|yyyy|yy)(?:\s*[/.-]\s*(?:dd|mm|yyyy|yy))+\b/)?.[0];
  if (pattern) {
    if ((/dd/.test(pattern) && !d) || (/mm/.test(pattern) && !m)) return manual(`Needs ${pattern.toUpperCase()}, which is more exact than your profile`);
    return { ok: true, text: pattern.replace('yyyy', y).replace('yy', y.slice(2)).replace('mm', m ?? '').replace('dd', d ?? '') };
  }
  if (!m) return { ok: true, text: y };
  const name = MONTHS[Number(m) - 1];
  return { ok: true, text: d ? `${Number(d)} ${name} ${y}` : `${name} ${y}` };
}

function money(amount: string, currency: string, field: FieldDescriptor): Resolved {
  const value = firstNumber(amount);
  if (value === null) return missing();
  const hint = normalize([field.label, field.placeholder, field.description, field.name].join(' '));
  const asked = [['usd', /\busd\b|\bdollars?\b/], ['eur', /\beur\b|\beuros?\b/], ['gbp', /\bgbp\b|\bpounds?\b/], ['inr', /\binr\b|\brupees?\b|\blpa\b|\blakhs?\b|\blacs?\b/]] as const;
  const foreign = hint.match(/\b(aud|cad|sgd|aed|pln|chf|jpy|sek|nzd|brl|myr|sar|qar|ils|dkk|nok)\b/)?.[1];
  if (foreign && foreign !== currency.toLowerCase()) return manual(`Asks for ${foreign.toUpperCase()}, but your salary is saved in ${currency}`);
  const other = asked.find(([code, re]) => re.test(hint) && code !== currency.toLowerCase());
  if (other) return manual(`Asks for ${other[0].toUpperCase()}, but your salary is saved in ${currency}`);
  const lakhs = /\b(lpa|lakhs?|lacs?|l p a)\b/.test(hint);
  const thousands = /\bin (thousands|k)\b/.test(hint);
  const monthly = /\b(monthly|per month|month|in hand)\b/.test(hint);
  if (/\bin hand\b/.test(hint)) return manual('Asks for in-hand pay, which differs from CTC');
  let n = monthly ? value / 12 : value;
  if (lakhs) n /= 1e5; else if (thousands) n /= 1e3;
  const text = String(Math.round(n * 100) / 100);
  const rounded = lakhs || thousands ? text : String(Math.round(n));
  return { ok: true, text: rounded, target: { texts: [], number: { value, unit: 'money' } }, note: asked.some(([, re]) => re.test(hint)) ? undefined : `Amount in ${currency}` };
}

function years(textValue: string, field: FieldDescriptor, hints: PageHints): Resolved {
  const value = firstNumber(textValue);
  if (value === null) return missing();
  const label = normalize(`${field.label} ${field.label ? '' : field.name}`);
  const monthsOnly = /\bmonths?\b/.test(label) && !/\byears?|yrs?\b/.test(label);
  if (monthsOnly) {
    const months = hints.hasMonthsField ? Math.round((value % 1) * 12) : Math.round(value * 12);
    return { ok: true, text: String(months), target: { texts: [String(months)], number: { value: months, unit: 'months' } } };
  }
  if (hints.hasMonthsField) {
    const whole = Math.floor(value);
    return { ok: true, text: String(whole), target: { texts: [String(whole)], number: { value: whole, unit: 'years' } } };
  }
  const wholeOnly = field.inputType === 'number' && (field.step === '' || field.step === '1') && value % 1 !== 0;
  const text = field.inputType === 'number' ? String(wholeOnly ? Math.floor(value) : value) : experienceText(textValue);
  return {
    ok: true, text, target: { texts: [textValue], number: { value, unit: 'years' } },
    note: wholeOnly ? `Only accepts whole years, so ${value} becomes ${Math.floor(value)}` : undefined,
  };
}

function notice(days: string, field: FieldDescriptor): Resolved {
  const value = firstNumber(days);
  if (value === null) return missing();
  const label = normalize(`${field.label} ${field.placeholder}`);
  const number = { value, unit: 'days' as const };
  const texts = value === 0 ? ['Immediate', 'Immediately', 'Immediate joiner', 'Immediately available', '0 days'] : value === 30 ? ['30 days', '1 month'] : [`${value} days`];
  if (/\bmonths?\b/.test(label) && !/\bdays?\b/.test(label)) {
    if (value % 30) return manual('Asks for months, but your notice period is not a whole number of months');
    return { ok: true, text: String(value / 30), target: { texts, number } };
  }
  if (/\bweeks?\b/.test(label)) {
    if (value % 7) return manual('Asks for weeks, but your notice period is not a whole number of weeks');
    return { ok: true, text: String(value / 7), target: { texts, number } };
  }
  const digits = field.inputType === 'number' || /\b(in|no of|number of) days\b/.test(label);
  return { ok: true, text: digits ? String(value) : value === 0 ? 'Immediate' : `${value} days`, target: { texts, number } };
}

const plain = (text: string, ...alternatives: string[]): Resolved =>
  text ? { ok: true, text, target: { texts: [text, ...alternatives] } } : missing();

const listOf = (items: string[]): Resolved =>
  items.length ? { ok: true, text: items.join(', '), many: items, target: { texts: items } } : missing();

export function resolveValue(key: ProfileKey, p: Profile, field: FieldDescriptor, hints: PageHints): Resolved {
  const { personal, professional: work, compensation: pay, preferences: prefs, links } = p;
  const label = normalize(field.label);
  const current = p.experience.find((e) => e.current) ?? p.experience[0];
  const wantsPrevious = /\b(previous|last|former)\b/.test(label) && !/\b(current|present|recent)\b/.test(label);
  const job = hints.group === 'work'
    ? p.experience[hints.entry]
    : wantsPrevious ? p.experience.find((e) => !e.current) : current;
  const school = p.education[hints.group === 'education' ? hints.entry : 0];

  switch (key) {
    case 'firstName': return plain(personal.firstName);
    case 'middleName': return plain(personal.middleName);
    case 'lastName': return plain(personal.lastName);
    case 'preferredName': return plain(personal.preferredName || personal.firstName);
    case 'fullName': return plain(fullName(p));
    case 'email': return plain(personal.email);
    case 'phoneCountryCode': {
      const code = personal.phoneCountryCode.replace(/[^\d+]/g, '');
      const iso = COUNTRY_CODES[canonicalCountry(personal.country)];
      if (!code) return missing();
      const c = personal.country;
      return { ok: true, text: code, target: { search: [c, code].filter(Boolean), texts: c ? [`${c} (${code})`, `${c} ${code}`, `${code} ${c}`, `${iso} ${code}`, code, c] : [code] } };
    }
    case 'phone': {
      if (!personal.phone) return missing();
      const local = personal.phone.replace(/[^\d]/g, '');
      const localOnly = hints.hasCountryCode || field.autocomplete === 'tel-national' || field.inputType === 'number'
        || (field.maxLength > 0 && field.maxLength <= 10) || !personal.phoneCountryCode;
      return { ok: true, text: localOnly ? local : `${personal.phoneCountryCode} ${local}` };
    }
    case 'address': return plain(personal.address);
    case 'city': return plain(personal.city, personal.district);
    case 'district': return plain(personal.district);
    case 'state': return plain(personal.state);
    case 'country': return plain(personal.country, COUNTRY_CODES[canonicalCountry(personal.country)] ?? '');
    case 'postalCode': return plain(personal.postalCode);
    case 'location': {
      const text = locationText(p);
      if (!text) return missing();
      const short = [personal.city, personal.state, personal.country].filter(Boolean).join(', ');
      return { ok: true, text, target: { texts: [text, short, personal.city, personal.district], search: [personal.city, personal.district].filter(Boolean) } };
    }
    case 'preferredLocations': return listOf(prefs.preferredLocations);
    case 'designation': return hints.group === 'work' ? (job ? plain(job.title) : missing('No saved job for this entry')) : plain(work.designation || current?.title || '');
    case 'company': return job ? plain(job.company) : missing(hints.entry > 0 ? 'No saved job for this entry' : undefined);
    case 'jobLocation': return hints.group === 'work' ? plain(job?.location ?? '') : manual('Depends on the job');
    case 'responsibilities': return hints.group === 'work' ? plain(job?.responsibilities ?? '') : manual('Unclear what this refers to');
    case 'startDate':
    case 'endDate': {
      if (hints.group === 'work') {
        if (!job) return missing('No saved job for this entry');
        if (key === 'endDate' && job.current) return manual('This is your current job');
        return formatDate(key === 'startDate' ? job.startDate : job.endDate, field);
      }
      if (hints.group === 'education') return school ? formatDate(key === 'startDate' ? school.startYear : school.endYear, field) : missing('No saved education for this entry');
      return manual('Unclear which date this refers to');
    }
    case 'totalExperience': return years(work.totalExperience, field, hints);
    case 'relevantExperience': return years(work.relevantExperience, field, hints);
    case 'skills': return listOf(work.skills);
    case 'summary': return plain(work.summary);
    case 'currentCtc': return money(pay.currentCtc, pay.currency, field);
    case 'expectedCtc': return money(pay.expectedCtc, pay.currency, field);
    case 'noticePeriod': return notice(pay.noticePeriodDays, field);
    case 'availableFrom': return prefs.availableFrom ? formatDate(prefs.availableFrom, field) : missing();
    case 'degree': {
      if (!school?.degree) return missing();
      const texts = degreeTexts(school.degree, school.field);
      return { ok: true, text: texts[0], target: { texts, search: [texts.some((t) => /^bachelor/i.test(t)) ? 'Bachelor' : texts.some((t) => /^master/i.test(t)) ? 'Master' : '', school.degree].filter(Boolean) } };
    }
    case 'fieldOfStudy': return plain(school?.field ?? '');
    case 'college': return plain(school?.college ?? '');
    case 'graduationYear': return school?.endYear ? formatDate(school.endYear, field) : missing();
    case 'cgpa': {
      if (!school?.cgpa) return missing();
      if (/\bpercentage\b/.test(label) && !/gpa/.test(label) && school.cgpaScale !== '100') return manual('Asks for a percentage, but your profile has a CGPA');
      return plain(school.cgpa);
    }
    case 'portfolio': return plain(links.portfolio);
    case 'behance': return plain(links.behance);
    case 'linkedin': return plain(links.linkedin);
    case 'github': return plain(links.github);
    case 'dribbble': return plain(links.dribbble);
    case 'resumeLink': return links.resume ? plain(links.resume) : missing('Add a resume link in your profile, or paste one here');
    case 'otherLink': return plain(links.other || links.behance);
    case 'dateOfBirth': return personal.dateOfBirth ? formatDate(personal.dateOfBirth, field) : missing();
    case 'gender': return plain(personal.gender, ...(/^male$/i.test(personal.gender) ? ['Man', 'M'] : /^female$/i.test(personal.gender) ? ['Woman', 'F'] : []));
    case 'nationality': return plain(personal.nationality, ...(/^indian$/i.test(personal.nationality) ? ['India'] : []));
    case 'languages': return listOf(work.languages);
    case 'certifications': return listOf(work.certifications);
    case 'achievements': return work.achievements.length ? { ok: true, text: work.achievements.join('\n'), many: work.achievements } : missing();
    case 'workAuth':
    case 'sponsorship': {
      const authorized = prefs.workAuthCountries.map(canonicalCountry);
      if (/\b(and|or)\b.*\bsponsor/.test(label) && /\bauthori[sz]ed|eligible\b/.test(label)) return manual('Two questions in one, so it is left for you');
      if (!authorized.length && key === 'workAuth') return missing();
      const asked = countriesIn(label);
      const covered = asked.length > 0 && asked.every((c) => authorized.includes(c));
      if (key === 'workAuth') return covered ? plain('Yes') : manual(asked.length ? 'Asks about a country you have not listed' : 'Check which country this job is in');
      if (covered) return plain('No');
      if (asked.length) return manual('Asks about a country you have not listed');
      return prefs.needsSponsorship ? plain(prefs.needsSponsorship === 'yes' ? 'Yes' : 'No') : missing();
    }
    case 'relocate': {
      if (!prefs.openToRelocate) return missing();
      const value = plain(prefs.openToRelocate === 'yes' ? 'Yes' : 'No');
      // Being open to moving in general is not a promise to move to one particular city.
      return value.ok && /\brelocat(e|ing|ion) to\b/.test(label) ? { ...value, confirm: true, note: 'Names a specific place, so check it first' } : value;
    }
    case 'workMode': return plain(prefs.workMode);
    case 'resume':
    case 'coverLetterFile': return manual('Attach a file');
  }
}
