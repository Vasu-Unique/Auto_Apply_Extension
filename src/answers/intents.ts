import { normalize } from '../matching/normalize';

export type Intent =
  | 'about' | 'whyHire' | 'whyCompany' | 'experience' | 'goals' | 'strengths' | 'whyChange' | 'achievement' | 'coverLetter';

export const INTENT_NAMES: Record<Intent, string> = {
  about: 'Tell us about yourself',
  whyHire: 'Why should we hire you?',
  whyCompany: 'Why do you want to join our company?',
  experience: 'Describe your previous experience',
  goals: 'What are your career goals?',
  strengths: 'What are your strengths?',
  whyChange: 'Why are you looking for a job change?',
  achievement: 'Describe your biggest achievement',
  coverLetter: 'Cover letter',
};

const PATTERNS: [Intent, RegExp][] = [
  ['coverLetter', /\bcover letter\b|\bcovering letter\b|\bmessage to (the )?(hiring|recruit)/],
  ['whyChange', /\bwhy\b.*\b(leav(e|ing)|chang(e|ing)|switch(ing)?|looking for a (new|job)|quit)\b|\breasons? (for|of) (leaving|(job )?change|looking)\b|\blooking for a (job )?change\b/],
  ['whyHire', /\bwhy should we (hire|choose|consider|select)\b|\b(what|why)\b.*\b(suitable|right|good|great|best|ideal|strong)\b.*\b(fit|candidate|person|position|role|job)\b|\bwhat makes you (a|an|the|unique|different|stand|suited|qualified)\b|\bwhy (are you|you are) (a|the|suited|qualified)\b|\bwhy you\b$/],
  ['whyCompany', /\bwhy\b.*\b(join|work (at|for|with|here)|interested|want|apply|applying|excite[sd]?|us|company|role|position)\b|\bwhat (interests|excites|attracts|draws|motivates|attracted|interested)\b.*|\binterest(ed)? in (joining|working|this|our|the)\b/],
  ['achievement', /\b(biggest|greatest|proud|proudest|significant|best|notable)\b.*\b(achievements?|accomplishments?|work|project)\b|\bdescribe\b.*\bachievements?\b/],
  ['strengths', /\bstrengths?\b(?!.*weakness)|\bwhat are you good at\b/],
  ['goals', /\bcareer (goals?|objectives?|aspirations?|plans?)\b|\bwhere do you see yourself\b|\b(long|short) term goals?\b/],
  ['about', /\b(about|introduce) (yourself|you|me|urself)\b|\bbrief (introduction|intro|bio)\b|\bshort bio\b|^(bio|about|introduction)$/],
  ['experience', /\b(describe|tell|share|explain|summari[sz]e|briefly|outline)\b.*\b((previous|work|past|professional|relevant|prior|your|overall) )+experience\b/],
];

/** Which common question is being asked, or null when it is something more specific. */
export function detectIntent(question: string): Intent | null {
  const text = normalize(question);
  if (text.split(' ').length > 24) return null;
  const hit = PATTERNS.find(([, re]) => re.test(text));
  if (!hit) return null;
  // "Describe your experience with design tokens" needs a specific answer a template cannot give honestly.
  if (hit[0] === 'experience' && /\bexperience\b.*\b(with|using|in|working|building|designing|leading|managing)\b/.test(text)) return null;
  return hit[0];
}
