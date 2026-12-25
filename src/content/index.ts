import type { FillInstruction } from '../core/types';
import { clearMarks, fillFields, pruneMarks, reveal } from './fill';
import { scanFrame } from './scan';

/** Runs only after the user opens SmartApply on a page. Holds no profile data. */
const api = {
  scan: () => { const result = scanFrame(); pruneMarks(); return result; },
  fill: (instructions: FillInstruction[], highlight: boolean) => fillFields(instructions, highlight),
  reveal,
  clearMarks,
};
export type PageApi = typeof api;

declare global { interface Window { __smartapply?: PageApi } }

if (!window.__smartapply) {
  window.__smartapply = api;
  // Tell an open popup or side panel when a new step or question appears.
  let timer = 0;
  const signature = () => {
    const controls = document.querySelectorAll('input,select,textarea,[role=combobox],[role=radiogroup],[role=listbox][aria-expanded]');
    return `${location.href}|${[...controls].filter((c) => c.checkVisibility()).map((c) => c.id || c.getAttribute('name') || c.getAttribute('aria-labelledby') || c.tagName).join()}`;
  };
  let known = signature();
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const next = signature();
      if (next === known) return;
      known = next;
      // Rejects when no SmartApply window is open, or after the extension reloads.
      try { chrome.runtime.sendMessage({ type: 'fields-changed' }).catch(() => {}); } catch { /* extension reloaded */ }
    }, 350);
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
}
