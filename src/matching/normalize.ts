/** Lower-case words only. "B.Sc." -> "bsc", "firstName" -> "first name", "CTC (in LPA)*" -> "ctc in lpa" */
export function normalize(text: string): string {
  return text
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/whats\s?app/gi, 'whatsapp')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/\be-mail/g, 'email')
    .replace(/(?<=[a-z])\.(?=[a-z])/g, '')
    .replace(/&/g, ' and ')
    .replace(/(\d)[,](?=\d)/g, '$1')
    .replace(/[^\p{L}\p{N}.+]+/gu, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FILLER = new Set([
  'please', 'kindly', 'enter', 'provide', 'select', 'choose', 'type', 'mention', 'specify', 'share', 'state', 'add', 'your',
  'the', 'a', 'an', 'what', 'whats', 'is', 'are', 'you', 'required', 'optional', 'here', 'candidate', 'candidates', 'applicant',
  'applicants', 'my', 'do', 'have', 'if', 'any',
]);

/** Words that carry meaning in a field label. */
export function keyWords(normalized: string): string[] {
  const words = normalized.split(' ').filter(Boolean);
  const kept = words.filter((w) => !FILLER.has(w));
  return kept.length ? kept : words;
}

export function similarity(a: string, b: string): number {
  const x = new Set(keyWords(normalize(a)));
  const y = new Set(keyWords(normalize(b)));
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const word of x) if (y.has(word)) shared++;
  return (2 * shared) / (x.size + y.size);
}

/** `needle` appears in `haystack` as whole words. Both normalized. */
export const containsWords = (haystack: string, needle: string) => !!needle && ` ${haystack} `.includes(` ${needle} `);
