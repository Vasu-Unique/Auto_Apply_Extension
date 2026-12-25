import type { NumberUnit, OptionTarget } from '../core/types';
import { containsWords, normalize } from './normalize';

const EMPTY_OPTION = /^(select|choose|please select|please choose|none|pick)\b|^$/;
export const isPlaceholderOption = (text: string) => /^[-–—.\s]*$/.test(text) || EMPTY_OPTION.test(normalize(text)) && normalize(text) !== 'none';

const DAYS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 };

/** Reads an option as a numeric range: "2-3 years", "Less than 15 days", "5+", "3 LPA to 5 LPA". */
export function parseRange(option: string, unit: NumberUnit): [number, number] | null {
  let text = option.toLowerCase().replace(/(\d),(?=\d)/g, '$1').replace(/[–—]/g, '-');
  if (unit === 'days' && /\b(immediate(ly)?|no notice|available now)\b/.test(text) && !/\d/.test(text)) return [0, 0];
  if (unit === 'years' && /\bfresher\b/.test(text) && !/\d/.test(text)) return [0, 0];
  const words: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6' };
  text = text.replace(/\b(one|two|three|four|five|six)\b/g, (w) => words[w]);

  const found = [...text.matchAll(/(\d+(?:\.\d+)?)\s*([a-z]*)/g)].map((m) => ({ n: Number(m[1]), suffix: m[2] }));
  if (!found.length || found.length > 2) return null;
  const last = found[found.length - 1].suffix;
  const scale = (suffix: string): number => {
    const s = suffix || last;
    if (unit === 'days') return DAYS[s.replace(/s$/, '')] ?? 1;
    if (unit === 'years') return /^(month|mo)/.test(s) ? 1 / 12 : 1;
    if (unit === 'months') return /^(year|yr)/.test(s) ? 12 : 1;
    if (unit === 'money') return /^(l|lpa|lac|lakh|lacs|lakhs)$/.test(s) ? 1e5 : /^(cr|crore|crores)$/.test(s) ? 1e7 : /^k$/.test(s) ? 1e3 : 1;
    return 1;
  };
  const values = found.map((f) => f.n * scale(f.suffix));
  if (values.length === 2) return values[0] <= values[1] ? [values[0], values[1]] : null;
  const [v] = values;
  if (/\b(less than|under|below|up ?to|within|at most|maximum|or less|or fewer|or below)\b|^\s*[<≤]/.test(text)) return [0, v];
  if (/\+|\b(more than|over|above|or more|at least|minimum|and above|or above|greater)\b|^\s*[>≥]/.test(text)) return [v, Infinity];
  return [v, v];
}

/** Index of the option that says the same thing as the target, or -1 when none clearly does. */
export function matchOption(options: string[], target: OptionTarget): number {
  const normalized = options.map((o) => (isPlaceholderOption(o) ? '' : normalize(o)));
  const wanted = target.texts.map(normalize).filter(Boolean);

  for (const w of wanted) {
    const exact = normalized.indexOf(w);
    if (exact >= 0) return exact;
  }

  if (target.number) {
    const { value, unit } = target.number;
    let best = -1;
    let bestSpan = Infinity;
    options.forEach((option, i) => {
      if (!normalized[i]) return;
      const range = parseRange(option, unit);
      if (!range || value < range[0] || value > range[1]) return;
      const span = range[1] === Infinity ? 1e12 - range[0] : range[1] - range[0];
      if (span < bestSpan || best < 0) { best = i; bestSpan = span; }
    });
    // "2", "3" with a value of 2.5: round down, never up.
    if (best < 0) {
      let floor = -1;
      options.forEach((option, i) => {
        const range = normalized[i] ? parseRange(option, unit) : null;
        if (range && range[0] === range[1] && range[0] <= value && value - range[0] < 1 && range[0] > floor) { floor = range[0]; best = i; }
      });
    }
    return best;
  }

  for (const w of wanted) {
    const isYesNo = w === 'yes' || w === 'no';
    const hits = normalized
      .map((o, i) => ({ o, i }))
      .filter(({ o }) => o && (isYesNo ? o.startsWith(`${w} `) : containsWords(o, w) || (o.length >= w.length * 0.6 && containsWords(w, o))));
    if (hits.length === 1) return hits[0].i;
    if (hits.length > 1 && !isYesNo) {
      // Prefer the option that adds the fewest extra words, if that is unambiguous.
      const ranked = hits.sort((a, b) => Math.abs(a.o.length - w.length) - Math.abs(b.o.length - w.length));
      if (Math.abs(ranked[0].o.length - w.length) < Math.abs(ranked[1].o.length - w.length)) return ranked[0].i;
    }
  }
  return -1;
}
