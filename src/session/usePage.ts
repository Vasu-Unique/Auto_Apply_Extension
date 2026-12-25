import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppData, JobContext } from '../core/types';
import { buildPlan, suggestPreset, type PlanItem } from '../matching/planner';
import { activeTabId, clearMarks, fillItems, readChoice, revealField, saveChoice, saveJob, scanTab, type PageScan } from './page';

/** Dependent questions (state after country, say) appear only once earlier ones are answered. */
const EXTRA_PASSES = 2;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function usePage(data: AppData) {
  const [scan, setScan] = useState<PageScan | null>(null);
  const [busy, setBusy] = useState<'scan' | 'fill' | null>('scan');
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [choice, setChoice] = useState<{ presetId?: string; resumeId?: string }>({});
  const filling = useRef(false);
  const latest = useRef(data);
  latest.current = data;

  const rescan = useCallback(async () => {
    if (filling.current) return;
    setBusy('scan');
    const tabId = await activeTabId();
    if (tabId === null) { setScan({ state: 'unavailable', reason: 'internal' }); setBusy(null); return; }
    const [next, saved] = await Promise.all([scanTab(tabId), readChoice(tabId)]);
    if (filling.current) return;
    setScan(next);
    setChoice(saved);
    setBusy(null);
  }, []);

  useEffect(() => {
    void rescan();
    let timer = 0;
    const soon = () => { clearTimeout(timer); timer = window.setTimeout(() => void rescan(), 300); };
    const onMessage = (message: { type?: string }, sender: chrome.runtime.MessageSender) => {
      if (message?.type === 'fields-changed' && sender.tab?.active) soon();
    };
    const onActivated = () => { setFailures({}); soon(); };
    const onUpdated = (_: number, change: { status?: string }, tab: chrome.tabs.Tab) => {
      if (tab.active && change.status === 'complete') { setFailures({}); soon(); }
    };
    chrome.runtime.onMessage.addListener(onMessage);
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    return () => {
      clearTimeout(timer);
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [rescan]);

  const job: JobContext = scan?.state === 'ok' ? scan.job : { title: '', company: '', description: '' };
  const pick = useCallback((source: AppData, forJob: JobContext) => {
    const preset = choice.presetId === 'none' ? null
      : source.presets.find((p) => p.id === choice.presetId) ?? suggestPreset(source.presets, forJob);
    const resume = source.resumes.find((r) => r.id === choice.resumeId) ?? source.resumes.find((r) => r.id === preset?.resumeId)
      ?? source.resumes.find((r) => r.primary) ?? source.resumes[0] ?? null;
    return { preset, resume };
  }, [choice]);
  const { preset, resume } = pick(data, job);

  const plan = useMemo(
    () => (scan?.state === 'ok' ? buildPlan({ fields: scan.fields, data, preset, job: scan.job, resumeId: resume?.id ?? null }) : []),
    [scan, data, preset, resume],
  );

  const run = async (items: PlanItem[], overwrite: boolean) => {
    if (scan?.state !== 'ok' || filling.current || !items.length) return;
    filling.current = true;
    setBusy('fill');
    const { tabId } = scan;
    try {
      const outcome = await fillItems(tabId, items, latest.current.resumes, { highlight: latest.current.settings.highlightFields, overwrite });
      setFailures((current) => {
        const next = { ...current };
        for (const [id, r] of outcome) if (r.ok) delete next[id]; else next[id] = r.reason;
        return next;
      });
      return outcome;
    } finally {
      const after = await scanTab(tabId);
      setScan(after);
      filling.current = false;
      setBusy(null);
    }
  };

  const fillReady = async () => {
    if (scan?.state !== 'ok') return;
    let items = plan.filter((i) => i.status === 'ready' && !failures[i.id]);
    const tried = new Set<string>();
    for (let pass = 0; pass <= EXTRA_PASSES && items.length; pass++) {
      items.forEach((i) => tried.add(i.id));
      await run(items, false);
      await wait(350);
      const next = await scanTab(scan.tabId);
      if (next.state !== 'ok') return;
      setScan(next);
      const source = latest.current;
      const chosen = pick(source, next.job);
      items = buildPlan({ fields: next.fields, data: source, preset: chosen.preset, job: next.job, resumeId: chosen.resume?.id ?? null })
        .filter((i) => i.status === 'ready' && !tried.has(i.id));
    }
  };

  const fillOne = (item: PlanItem, value: string) => {
    const exact = value === item.value;
    return run([{ ...item, value, target: exact ? item.target : { texts: [value] }, many: exact ? item.many : value.split(/\s*,\s*/) }], true);
  };

  const choose = (patch: { presetId?: string; resumeId?: string }) => {
    const next = { ...choice, ...patch };
    // A preset may name its own resume, so an earlier manual pick no longer applies.
    if ('presetId' in patch) delete next.resumeId;
    setChoice(next);
    if (scan?.state === 'ok') void saveChoice(scan.tabId, next);
  };

  const editJob = (next: JobContext) => {
    if (scan?.state !== 'ok') return;
    setScan({ ...scan, job: next });
    void saveJob(scan.tabId, next);
  };

  return {
    scan, busy, plan, failures, job, preset, resume, rescan, fillReady, fillOne, choose, editJob,
    reveal: (item: PlanItem) => { if (scan?.state === 'ok') revealField(scan.tabId, item); },
    clearMarks: () => { if (scan?.state === 'ok') clearMarks(scan.tabId); },
  };
}
export type PageSession = ReturnType<typeof usePage>;
