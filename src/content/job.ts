import type { JobContext } from '../core/types';
import { squash } from './dom';

const meta = (property: string) =>
  document.querySelector<HTMLMetaElement>(`meta[property="${property}"],meta[name="${property}"]`)?.content.trim() ?? '';

function fromStructuredData(): Partial<JobContext> {
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const parsed = JSON.parse(script.textContent ?? '');
      const nodes = [parsed].flat().flatMap((n) => (Array.isArray(n?.['@graph']) ? n['@graph'] : [n]));
      const job = nodes.find((n) => [n?.['@type']].flat().includes('JobPosting'));
      if (job) {
        const html = new DOMParser().parseFromString(String(job.description ?? ''), 'text/html');
        const org = job.hiringOrganization;
        return { title: String(job.title ?? ''), company: String((typeof org === 'string' ? org : org?.name) ?? ''), description: squash(html.body.textContent ?? '') };
      }
    } catch { /* Malformed data on the page; fall through to visible text. */ }
  }
  return {};
}

/** Google Forms names only the form, such as "Lead Designer Application". */
function readGoogleForm(): JobContext {
  const name = squash(meta('og:title') || document.title.replace(/ - Google Forms$/, ''));
  const [, role = name, company = ''] = name.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i) ?? [];
  const title = squash(role.replace(/\b(job|employment|candidate|recruitment)?\s*(application|registration)( form)?\b|\bform\b/gi, ' ').replace(/^[\s\-–|:]+|[\s\-–|:]+$/g, '')).replace(/^for (the )?/i, '');
  return { title: title.slice(0, 120), company: company.replace(/\b(application|form)\b/gi, '').trim().slice(0, 80), description: squash(meta('og:description')).slice(0, 12000) };
}

/** Job title, company and description as far as the page states them. Empty strings when it does not. */
export function readJob(): JobContext {
  if (location.hostname === 'docs.google.com' || document.querySelector('meta[property="og:site_name"][content="Google Docs"]')) return readGoogleForm();
  const data = fromStructuredData();
  const pageTitle = squash(meta('og:title') || document.title);
  const applied = pageTitle.match(/^(?:job application for|apply (?:for|to)|application for)\s+(.+?)\s+(?:at|@)\s+(.+?)(?:\s*[|–-].*)?$/i)
    ?? pageTitle.match(/^(.+?)\s+(?:at|@)\s+([^|–-]+)/i);
  const h1 = squash(document.querySelector('h1')?.textContent ?? '');
  const headline = /\b(apply|application|sign in|log ?in|welcome|careers?|jobs?|personal|my information|thank)\b/i.test(h1) ? '' : h1;

  let description = data.description ?? '';
  if (!description) {
    const blocks = [...document.querySelectorAll<HTMLElement>('article,section,main,[class*="description" i],[id*="description" i]')]
      .filter((b) => /\b(responsibilities|requirements|qualifications|what you.ll do|about the role|who you are|must have)\b/i.test(b.textContent ?? ''))
      .map((b) => squash(b.innerText)).filter((t) => t.length > 200)
      .sort((a, b) => a.length - b.length);
    description = blocks[0] ?? '';
  }
  return {
    title: (data.title || applied?.[1] || headline).slice(0, 120),
    company: (data.company || applied?.[2] || meta('og:site_name')).replace(/\s+(careers|jobs)$/i, '').trim().slice(0, 80),
    description: description.slice(0, 12000),
  };
}
