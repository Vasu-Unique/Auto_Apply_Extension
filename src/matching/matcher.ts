import type { FieldDescriptor } from '../core/types';
import { NEVER, OTHER_PERSON, PERSONAL_CHOICE, RULES, type ProfileKey, type Rule } from './dictionary';
import { keyWords, normalize } from './normalize';

export interface Match { key: ProfileKey; score: number }
export type Classification =
  | { type: 'match'; match: Match }
  | { type: 'ignore' }
  | { type: 'manual'; reason: string }
  | { type: 'unknown' };

/** At or above: filled in one click. Between the two: shown as a suggestion. */
export const CONFIDENT = 0.75;
export const POSSIBLE = 0.5;

function scoreText(rule: Rule, text: string, attribute = false): number {
  if (!text || rule.not?.test(text)) return 0;
  const phrase = keyWords(text).join(' ');
  if (rule.phrases?.some((p) => p === phrase || p === text)) return 1;
  if (!rule.pattern?.test(text)) return 0;
  const words = text.split(' ').length;
  if (attribute || words <= 9) return 0.9;
  if (rule.sentence) return 0.85;
  return words <= 16 ? 0.78 : 0.55;
}

/** "Years of experience with React" asks about one skill, not about the total. */
export function asksAboutOneSkill(label: string, designation: string): boolean {
  const match = label.match(/\bexperience\b.*?\b(?:in|with|using|as|on|of|working|designing|building|managing)\b\s+(.+)$/)
    ?? label.match(/\b(?:years?|yrs?|months?) of (.+?) experience\b/);
  if (!match) return false;
  const known = [...normalize(designation).split(' '), 'total', 'overall', 'work', 'working', 'professional', 'full', 'time',
    'fulltime', 'industry', 'years', 'year', 'yrs', 'months', 'month', 'and', 'or', 'a', 'an', 'the', 'this', 'similar', 'role',
    'field', 'your', 'in', 'as', 'of', 'do', 'you', 'have', 'numbers', 'number', 'only'];
  return match[1].split(' ').some((w) => !known.some((k) => k === w || (w.length > 3 && k.startsWith(w))));
}

const lastPart = (text: string) => normalize(text.replace(/[[\]_.:-]+/g, ' '));

export function classify(field: FieldDescriptor, designation = ''): Classification {
  const label = normalize(field.label);
  const placeholder = normalize(field.placeholder);
  const visible = label || placeholder;
  const names = [field.automationId, field.name, field.htmlId].map(lastPart).filter(Boolean);
  const section = normalize(field.section);

  if (NEVER.test(visible) || field.autocomplete === 'one-time-code') return { type: 'ignore' };
  if (OTHER_PERSON.test(visible) || (OTHER_PERSON.test(section) && section.split(' ').length <= 6)) {
    return { type: 'manual', reason: 'This is about someone else, so it is left for you.' };
  }
  if (field.kind !== 'file' && PERSONAL_CHOICE.test(visible)) {
    return { type: 'manual', reason: 'Only you can answer this one.' };
  }

  let best: Match | null = null;
  for (const rule of RULES) {
    const fileRule = rule.key === 'resume' || rule.key === 'coverLetterFile';
    if (fileRule !== (field.kind === 'file')) continue;

    const byLabel = scoreText(rule, label);
    const byPlaceholder = scoreText(rule, placeholder) * (label ? 0.7 : 0.9);
    const byName = Math.max(0, ...names.map((n) => scoreText(rule, n, true)));
    const byAutocomplete = rule.autocomplete?.includes(field.autocomplete) ? 0.95 : 0;
    // A readable label that says something else outranks the field's internal name.
    const nameWeight = !visible ? 0.9 : byLabel ? 1 : 0.65;
    let score = Math.max(byLabel, byPlaceholder, byName * nameWeight, byLabel || !label ? byAutocomplete : byAutocomplete * 0.75);
    if (rule.key === 'email' && field.inputType === 'email' && !label) score = Math.max(score, 0.85);
    if (rule.key === 'phone' && field.inputType === 'tel' && !label) score = Math.max(score, 0.85);
    if (rule.key === 'totalExperience' && asksAboutOneSkill(label, designation)) continue;
    // "If you answered Other above..." may not apply at all.
    if (/^if (you|located|not|other|yes|no|applicable)\b/.test(label)) score *= 0.65;
    if (score > (best?.score ?? 0)) best = { key: rule.key, score };
  }
  if (field.kind === 'file') {
    if (best) return { type: 'match', match: best };
    if (/image|video|audio/.test(field.accept) && !/pdf|doc/.test(field.accept)) return { type: 'manual', reason: 'Asks for an image or media file.' };
    return { type: 'unknown' };
  }
  return best && best.score >= POSSIBLE ? { type: 'match', match: best } : { type: 'unknown' };
}
