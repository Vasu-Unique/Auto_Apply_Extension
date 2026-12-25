import { loadResumeFile } from '../core/storage';
import type { FillInstruction, FillResult, FrameScan, JobContext, ResumeMeta } from '../core/types';
import type { FrameField, PlanItem } from '../matching/planner';

/** Everything that touches the open web page goes through here. */

export type PageScan =
  | { state: 'ok'; tabId: number; host: string; fields: FrameField[]; job: JobContext; blockedOrigins: string[] }
  | { state: 'unavailable'; reason: 'internal' | 'permission' };

const EMPTY_JOB: JobContext = { title: '', company: '', description: '' };

export async function activeTabId(): Promise<number | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

export async function scanTab(tabId: number): Promise<PageScan> {
  let frames: { frameId: number; scan: FrameScan }[];
  try {
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['content.js'] });
    const results = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () => window.__smartapply?.scan() });
    frames = results.flatMap((r) => (r.result ? [{ frameId: r.frameId, scan: r.result as FrameScan }] : []));
  } catch (error) {
    const message = String(error);
    return { state: 'unavailable', reason: /cannot be scripted|chrome:\/\/|chrome-extension:\/\/|extensions gallery|webstore|cannot access a/i.test(message) && !/must request permission/i.test(message) ? 'internal' : 'permission' };
  }
  const top = frames.find((f) => f.frameId === 0);
  if (!top) return { state: 'unavailable', reason: 'permission' };

  const reached = new Set(frames.map((f) => new URL(f.scan.url === 'about:blank' || f.scan.url === 'about:srcdoc' ? top.scan.url : f.scan.url).origin));
  const blockedOrigins = [...new Set(frames.flatMap((f) => f.scan.childFrameOrigins))].filter((o) => o.startsWith('https:') && !reached.has(o));
  const job = await rememberJob(tabId, frames.map((f) => f.scan.job));
  return {
    state: 'ok', tabId, host: new URL(top.scan.url).host, job, blockedOrigins,
    fields: frames.flatMap(({ frameId, scan }) => scan.fields.map((field) => ({ frameId, field }))),
  };
}

/** Application steps often drop the job description, so keep the fullest one seen in this tab. */
async function rememberJob(tabId: number, found: JobContext[]): Promise<JobContext> {
  const key = `job:${tabId}`;
  const stored = (await chrome.storage.session.get(key))[key] as { job: JobContext; edited: boolean } | undefined;
  if (stored?.edited) return stored.job;
  const merged = { ...EMPTY_JOB };
  for (const job of [...found, stored?.job ?? EMPTY_JOB]) {
    merged.title ||= job.title;
    merged.company ||= job.company;
    if (job.description.length > merged.description.length) merged.description = job.description;
  }
  // A different employer means a different application: forget the earlier page.
  const now = found.find((j) => j.company)?.company;
  if (stored && now && stored.job.company && now !== stored.job.company) {
    merged.description = found.map((j) => j.description).sort((a, b) => b.length - a.length)[0] ?? '';
    merged.title = found.find((j) => j.title)?.title ?? '';
  }
  await chrome.storage.session.set({ [key]: { job: merged, edited: false } });
  return merged;
}

export const saveJob = (tabId: number, job: JobContext) => chrome.storage.session.set({ [`job:${tabId}`]: { job, edited: true } });

export async function readChoice(tabId: number) {
  const key = `choice:${tabId}`;
  return ((await chrome.storage.session.get(key))[key] ?? {}) as { presetId?: string; resumeId?: string };
}
export const saveChoice = (tabId: number, choice: { presetId?: string; resumeId?: string }) => chrome.storage.session.set({ [`choice:${tabId}`]: choice });

export async function fillItems(tabId: number, items: PlanItem[], resumes: ResumeMeta[], options: { highlight: boolean; overwrite: boolean }) {
  const byFrame = Map.groupBy(items, (item) => item.frameId);
  const outcome = new Map<string, FillResult>();
  for (const [frameId, group] of byFrame) {
    const instructions: FillInstruction[] = [];
    for (const item of group) {
      const instruction: FillInstruction = { uid: item.field.uid, text: item.value, overwrite: options.overwrite };
      if (item.target) instruction.target = item.target;
      if (item.many) instruction.many = item.many;
      if (item.resumeId) {
        const meta = resumes.find((r) => r.id === item.resumeId);
        const dataUrl = meta && (await loadResumeFile(meta.id));
        if (meta && dataUrl) instruction.file = { name: meta.fileName, type: meta.mimeType, dataUrl };
      }
      instructions.push(instruction);
    }
    try {
      const [result] = await chrome.scripting.executeScript({
        target: { tabId, frameIds: [frameId] },
        func: (list: FillInstruction[], highlight: boolean) => window.__smartapply?.fill(list, highlight),
        args: [instructions, options.highlight],
      });
      for (const r of (result?.result ?? []) as FillResult[]) outcome.set(`${frameId}:${r.uid}`, r);
    } catch {
      for (const i of group) outcome.set(i.id, { uid: i.field.uid, ok: false, value: '', reason: 'The page moved on before this was filled.' });
    }
  }
  return outcome;
}

export function revealField(tabId: number, item: PlanItem) {
  void chrome.scripting.executeScript({
    target: { tabId, frameIds: [item.frameId] }, func: (uid: string) => window.__smartapply?.reveal(uid), args: [item.field.uid],
  }).catch(() => {});
}
export function clearMarks(tabId: number) {
  void chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () => window.__smartapply?.clearMarks() }).catch(() => {});
}
export const askForAccess = (origins: string[]) => chrome.permissions.request({ origins: origins.map((o) => `${o}/*`) });
