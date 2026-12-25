import { DEFAULT_SETTINGS, EMPTY_PROFILE, SEED_PROFILE, emptyEducation, emptyExperience, newId } from './profile';
import type { AppData, Profile, ResumeMeta, RolePreset, SavedAnswer } from './types';

/**
 * All data lives in chrome.storage.local on this computer. The background worker restricts that area to
 * extension pages, so scripts running inside web pages cannot read it.
 */

const writerId = newId();
interface Envelope<T> { value: T; writer: string }

export const DEFAULT_DATA: AppData = {
  profile: SEED_PROFILE, settings: DEFAULT_SETTINGS, presets: [], answers: [], resumes: [],
};

const emptyPreset = (): RolePreset => ({
  id: newId(), name: '', keywords: [], designation: '', expectedCtc: '', noticePeriodDays: '', preferredLocations: [],
  portfolio: '', resumeId: '',
});
const emptyAnswer = (): SavedAnswer => ({ id: newId(), question: '', answer: '', company: '', updatedAt: Date.now() });
const emptyResume = (): ResumeMeta => ({
  id: newId(), label: '', fileName: '', mimeType: 'application/pdf', size: 0, addedAt: Date.now(), primary: false,
});
export { emptyPreset, emptyAnswer };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Keep only known keys with the expected type; anything else falls back to the template's value. */
function shape<T>(template: T, input: unknown): T {
  if (Array.isArray(template)) {
    return (Array.isArray(input) ? input.filter((v) => typeof v === 'string') : template) as T;
  }
  if (isRecord(template)) {
    const source = isRecord(input) ? input : {};
    return Object.fromEntries(
      Object.entries(template).map(([key, value]) => [key, key in source ? shape(value, source[key]) : value]),
    ) as T;
  }
  return (typeof input === typeof template ? input : template) as T;
}

const list = <T,>(input: unknown, make: () => T): T[] =>
  Array.isArray(input) ? input.filter(isRecord).map((item) => shape(make(), item)) : [];

export function cleanProfile(input: unknown): Profile {
  const source = isRecord(input) ? input : {};
  return {
    ...shape({ ...EMPTY_PROFILE, education: [], experience: [] } as Profile, source),
    education: list(source.education, emptyEducation),
    experience: list(source.experience, emptyExperience),
  };
}

const CLEAN: { [K in keyof AppData]: (input: unknown) => AppData[K] } = {
  profile: cleanProfile,
  settings: (input) => shape(DEFAULT_SETTINGS, input),
  presets: (input) => list(input, emptyPreset),
  answers: (input) => list(input, emptyAnswer),
  resumes: (input) => list(input, emptyResume),
};
const KEYS = Object.keys(CLEAN) as (keyof AppData)[];

export async function loadData(): Promise<AppData> {
  const stored = await chrome.storage.local.get(KEYS);
  const data = { ...DEFAULT_DATA };
  for (const key of KEYS) {
    const envelope = stored[key] as Envelope<unknown> | undefined;
    if (envelope) Object.assign(data, { [key]: CLEAN[key](envelope.value) });
  }
  return data;
}

export async function saveData<K extends keyof AppData>(key: K, value: AppData[K]) {
  await chrome.storage.local.set({ [key]: { value, writer: writerId } satisfies Envelope<AppData[K]> });
}

/** Calls back when another extension page changes stored data. */
export function onDataChanged(callback: (patch: Partial<AppData>) => void) {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area !== 'local') return;
    const patch: Partial<AppData> = {};
    for (const key of KEYS) {
      const next = changes[key]?.newValue as Envelope<unknown> | undefined;
      if (next && next.writer !== writerId) Object.assign(patch, { [key]: CLEAN[key](next.value) });
    }
    if (Object.keys(patch).length) callback(patch);
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

// --- Resume files -----------------------------------------------------------

const fileKey = (id: string) => `resumeFile:${id}`;

export const saveResumeFile = (id: string, dataUrl: string) => chrome.storage.local.set({ [fileKey(id)]: dataUrl });
export const deleteResumeFile = (id: string) => chrome.storage.local.remove(fileKey(id));
export async function loadResumeFile(id: string): Promise<string | null> {
  const key = fileKey(id);
  return ((await chrome.storage.local.get(key))[key] as string | undefined) ?? null;
}

// --- Backup -----------------------------------------------------------------

interface Backup extends AppData { app: 'smartapply'; version: 1; exportedAt: string; files?: Record<string, string> }

export async function createBackup(data: AppData, includeFiles: boolean): Promise<string> {
  const backup: Backup = { app: 'smartapply', version: 1, exportedAt: new Date().toISOString(), ...data };
  if (includeFiles) {
    backup.files = {};
    for (const { id } of data.resumes) {
      const file = await loadResumeFile(id);
      if (file) backup.files[id] = file;
    }
  } else {
    backup.resumes = [];
  }
  return JSON.stringify(backup, null, 2);
}

/** Validates a backup. Nothing is stored until `restoreBackup`. */
export function parseBackup(text: string): { data: Partial<AppData>; files: Record<string, string> } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  if (!isRecord(raw) || raw.app !== 'smartapply') throw new Error('This is not a SmartApply export.');
  if (raw.version !== 1) throw new Error('This export was made by a newer version of SmartApply.');
  const files = Object.fromEntries(
    Object.entries(isRecord(raw.files) ? raw.files : {})
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].startsWith('data:')),
  );
  const data: Partial<AppData> = {};
  for (const key of KEYS) if (key in raw) Object.assign(data, { [key]: CLEAN[key](raw[key]) });
  // An export without files says nothing about resumes, so keep the ones already here.
  if (data.resumes) data.resumes = data.resumes.filter((r) => files[r.id]);
  if (!data.resumes?.length) delete data.resumes;
  return { data, files };
}

export async function restoreBackup({ data, files }: ReturnType<typeof parseBackup>) {
  if (data.resumes) {
    const old = await loadData();
    for (const r of old.resumes) if (!files[r.id]) await deleteResumeFile(r.id);
    for (const r of data.resumes) await saveResumeFile(r.id, files[r.id]);
  }
  for (const key of KEYS) if (data[key]) await saveData(key, data[key] as never);
}
