import { experienceText, fullName } from '../core/profile';
import type { JobContext, Profile } from '../core/types';
import { containsWords, normalize } from '../matching/normalize';
import type { Intent } from './intents';

export interface Draft {
  /** Empty when the profile does not hold enough to answer honestly. */
  text: string;
  /** What the user should add to get a (better) answer. */
  needs: string[];
}

const sentence = (text: string) => {
  const t = text.trim();
  return !t ? '' : /[.!?]$/.test(t) ? t : `${t}.`;
};
const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const article = (word: string) => (/^(a|e|i|o)/i.test(word) || /^(UX|HR|MB)/.test(word) ? 'an' : 'a');
const joinParts = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');

/** The user's own skills that this job description names. */
export function sharedSkills(profile: Profile, job: JobContext): string[] {
  const description = normalize(`${job.title} ${job.description}`);
  return profile.professional.skills.filter((skill) => containsWords(description, normalize(skill)));
}

/**
 * Builds an answer only from saved facts and the job page. Nothing is guessed: when a question needs a fact
 * the profile does not have, `needs` says which one.
 */
export function draftAnswer(intent: Intent, p: Profile, job: JobContext, maxLength = 0): Draft {
  const work = p.professional;
  const role = work.designation;
  const years = experienceText(work.totalExperience);
  const shared = sharedSkills(p, job);
  const skills = (shared.length >= 2 ? shared : work.skills).slice(0, 5);
  const jobs = p.experience.filter((e) => e.company && e.title);
  const school = p.education.find((e) => e.degree && e.college);
  const company = job.company;
  const theRole = job.title ? `the ${job.title} role` : 'this role';

  const intro = role && sentence(`I'm ${article(role)} ${role}${years ? ` with ${years} of experience` : ''}`);
  const skillLine = skills.length > 0 && `My work covers ${list(skills)}.`;
  const schoolLine = school && `I hold a ${[school.degree, school.field].filter(Boolean).join(' ')} degree from ${school.college}${school.endYear ? ` (${school.endYear})` : ''}.`;
  const portfolioLine = p.links.portfolio && `You can see my work at ${p.links.portfolio}`;
  const fitLine = shared.length > 0 && `The description asks for ${list(shared.slice(0, 5))}, which I already use in my work.`;
  const history = jobs.slice(0, 3).map((e) =>
    joinParts(`${e.current ? 'I currently work' : 'I worked'} as ${article(e.title)} ${e.title} at ${e.company}.`, sentence(e.responsibilities.replace(/\s*\n+\s*[-•*]?\s*/g, '; ').replace(/^[-•*]\s*/, '')))).join(' ');

  const needs: string[] = [];
  let text = '';
  if (!role) needs.push('your designation');

  switch (intent) {
    case 'about':
      text = joinParts(intro, sentence(work.summary) || skillLine, schoolLine, sentence(work.careerObjective), portfolioLine);
      break;
    case 'experience':
      if (!jobs.length) needs.push('at least one job in your work history');
      text = joinParts(intro, history || skillLine, history && skillLine, portfolioLine);
      break;
    case 'whyHire':
      text = joinParts(intro, fitLine || skillLine, work.strengths.length > 0 && `My strengths are ${list(work.strengths.slice(0, 4))}.`, work.achievements[0] && sentence(`One result I'm proud of: ${work.achievements[0]}`), portfolioLine);
      break;
    case 'whyCompany':
      if (!work.lookingFor) needs.push('what you look for in your next company');
      if (!company) needs.push('the company name');
      text = company ? joinParts(`I'd like to join ${company} because ${theRole} matches the work I do${role ? ` as ${article(role)} ${role}` : ''}.`, fitLine || skillLine, sentence(work.lookingFor), sentence(work.careerObjective)) : '';
      break;
    case 'goals':
      if (!work.careerObjective) needs.push('your career goals');
      text = sentence(work.careerObjective);
      break;
    case 'strengths':
      if (!work.strengths.length) needs.push('your strengths');
      text = work.strengths.length ? joinParts(`My main strengths are ${list(work.strengths)}.`, skillLine) : '';
      break;
    case 'whyChange':
      if (!work.reasonForChange) needs.push('your reason for changing jobs');
      text = sentence(work.reasonForChange);
      break;
    case 'achievement':
      if (!work.achievements.length) needs.push('an achievement');
      text = sentence(work.achievements[0] ?? '');
      break;
    case 'coverLetter':
      if (!company) needs.push('the company name');
      text = intro ? [
        `Dear ${company ? `${company} hiring team` : 'hiring team'},`,
        joinParts(`I'm applying for ${theRole}${company ? ` at ${company}` : ''}.`, intro, fitLine || skillLine),
        joinParts(history, work.achievements[0] && sentence(`One result I'm proud of: ${work.achievements[0]}`), schoolLine),
        joinParts(sentence(work.lookingFor), portfolioLine),
        `Regards,\n${fullName(p)}`,
      ].filter(Boolean).join('\n\n') : '';
      break;
  }
  return { text: fitLength(text, maxLength), needs };
}

/** Drops whole sentences from the end until the answer fits. */
export function fitLength(text: string, maxLength: number): string {
  if (maxLength <= 0 || text.length <= maxLength) return text;
  const parts = text.match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]*\s*/g) ?? [];
  let out = '';
  for (const part of parts) {
    if ((out + part).trimEnd().length > maxLength) break;
    out += part;
  }
  return out.trim();
}
