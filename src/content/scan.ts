import type { FieldDescriptor, FieldKind, FrameScan } from '../core/types';
import { closest, deepQuery, isVisible, parentOf, readText, squash, walk } from './dom';
import { readJob } from './job';
import { CONTROL, describedBy, groupLabel, isOtherBox, nearbyLabel, optionLabel, ownLabel, questionLabel } from './labels';

/** Live elements behind each descriptor. They stay in the page; only descriptors leave. */
export interface Handle { kind: FieldKind; elements: HTMLElement[]; label: string; filledValue: string | null }

export const handles = new Map<string, Handle>();
const ids = new WeakMap<Element, string>();
let counter = 0;

function register(kind: FieldKind, elements: HTMLElement[], label: string): string {
  let uid = ids.get(elements[0]);
  // Frameworks reuse one element for a different question on the next step; treat that as a new field.
  if (uid && handles.get(uid)?.label !== label) { handles.delete(uid); uid = undefined; }
  if (!uid) { uid = `f${++counter}`; ids.set(elements[0], uid); }
  handles.set(uid, { kind, elements, label, filledValue: handles.get(uid)?.filledValue ?? null });
  return uid;
}

const TEXT_TYPES = new Set(['text', 'email', 'tel', 'url', 'number', 'date', 'month', '']);
const SEARCHABLE = '[role=search],form[role=search],nav,[role=navigation],footer,[role=dialog][aria-label*=cookie i]';

/** Radios and checkboxes are often drawn by their label while the input itself is invisible. */
const choiceVisible = (el: HTMLElement) =>
  isVisible(el) || [...((el as HTMLInputElement).labels ?? [])].some(isVisible) || (!!el.parentElement && isVisible(el.parentElement) && !closest(el, '[aria-hidden=true]'));

function fileVisible(el: HTMLElement): boolean {
  let node: Element | null = el;
  for (let i = 0; node && i < 6; i++, node = parentOf(node)) if (isVisible(node)) return true;
  return false;
}

/** A collapsed dropdown drawn as a listbox that keeps its choices inside itself, as in Google Forms. */
const isListDropdown = (el: Element) => el.matches('[role=listbox][aria-expanded]') && !el.matches('[aria-multiselectable=true]') && !!el.querySelector('[role=option]');
const listOptions = (el: Element) => [...el.querySelectorAll('[role=option]')].filter((o) => o.getAttribute('data-value') !== '');

export function comboValue(el: HTMLElement): string {
  if (isListDropdown(el)) return squash(listOptions(el).find((o) => o.getAttribute('aria-selected') === 'true')?.textContent ?? '');
  if (el instanceof HTMLInputElement && el.value) return el.value;
  if (el instanceof HTMLButtonElement) {
    const text = squash(el.textContent ?? '');
    return /^(select|choose|please select|--)/i.test(text) ? '' : text;
  }
  // Libraries such as react-select show the choice in a sibling of the input.
  let node = parentOf(el);
  for (let i = 0; node && i < 4; i++, node = parentOf(node)) {
    const shown = node.querySelectorAll('[class*="single-value" i],[class*="singleValue" i],[class*="multi-value__label" i],[class*="multiValue" i]');
    if (shown.length) return [...shown].map((s) => squash(s.textContent ?? '')).join(', ');
    if (node.querySelectorAll('input:not([type=hidden]),select,textarea').length > 1) break;
  }
  return el instanceof HTMLInputElement ? '' : squash(readText(el)).replace(/^(select|choose)\b.*/i, '');
}

const selectedText = (el: HTMLSelectElement) => {
  const option = el.selectedOptions[0];
  if (!option || !option.value || el.selectedIndex < 0) return '';
  const text = squash(option.text);
  return /^(select|choose|please|--|-)/i.test(text) ? '' : text;
};

export function currentValue({ kind, elements }: Pick<Handle, 'kind' | 'elements'>): string {
  const [el] = elements;
  switch (kind) {
    case 'select': return el instanceof HTMLSelectElement ? selectedText(el) : '';
    case 'combobox': return comboValue(el);
    case 'radio':
    case 'checkboxGroup':
    case 'checkbox': return elements.filter(isChosen).map(optionLabel).join(', ');
    case 'file': return [...((el as HTMLInputElement).files ?? [])].map((f) => f.name).join(', ');
    case 'richtext': return squash(el.textContent ?? '');
    default: return (el as HTMLInputElement).value ?? '';
  }
}

export const isChosen = (el: Element) =>
  el instanceof HTMLInputElement ? el.checked : el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-pressed') === 'true';

export function scanFields(): FieldDescriptor[] {
  const fields: FieldDescriptor[] = [];
  const taken = new Set<Element>();
  let heading = '';

  const add = (kind: FieldKind, elements: HTMLElement[], found: string, options: string[] = []) => {
    // A lone checkbox is named by its own text, not by the question above it.
    const label = (kind !== 'checkbox' && questionLabel(elements)) || found;
    elements.forEach((e) => taken.add(e));
    const [el] = elements;
    const input = el as HTMLInputElement;
    const uid = register(kind, elements, label);
    const value = currentValue({ kind, elements });
    const handle = handles.get(uid)!;
    const legend = closest(el, 'fieldset')?.querySelector('legend');
    const legendText = legend ? squash(readText(legend)) : '';
    const testId = ['data-automation-id', 'data-qa', 'data-testid', 'data-field'].map((a) => el.getAttribute(a)).find(Boolean) ?? '';
    fields.push({
      uid, kind, label, options, value,
      inputType: el instanceof HTMLInputElement ? el.type : '',
      placeholder: input.placeholder ?? el.getAttribute('aria-placeholder') ?? '',
      description: describedBy(el),
      section: legendText && legendText !== label ? `${legendText}` : heading,
      name: input.name ?? '',
      htmlId: /\d{4,}|^:|^[a-z]?\d+$|^react-select/i.test(el.id) ? '' : el.id,
      automationId: testId,
      autocomplete: (el.getAttribute('autocomplete') ?? '').split(/\s+/).pop()!.toLowerCase(),
      required: input.required || el.getAttribute('aria-required') === 'true' || elements.some((e) => (e as HTMLInputElement).required),
      accept: input.accept ?? '',
      maxLength: Math.max(0, input.maxLength ?? 0),
      step: input.step ?? '',
      filledByUs: handle.filledValue !== null && value !== '' && handle.filledValue === value,
    });
  };
  const labelFor = (el: HTMLElement) => ownLabel(el) || nearbyLabel([el]);

  for (const node of walk(document)) {
    if (/^H[1-6]$/.test(node.tagName) || node.getAttribute('role') === 'heading') {
      // A heading that names one question is not a section title.
      const item = closest(node, '[role=listitem]');
      if (item?.querySelector(CONTROL)) continue;
      if (isVisible(node)) heading = squash(readText(node)).slice(0, 120);
      continue;
    }
    if (!(node instanceof HTMLElement) || taken.has(node)) continue;
    const el = node;
    const tag = el.tagName;
    const role = el.getAttribute('role');
    const isInput = el instanceof HTMLInputElement;
    if (!isInput && tag !== 'TEXTAREA' && tag !== 'SELECT' && !role && !el.isContentEditable && tag !== 'BUTTON') continue;
    if ((el as HTMLInputElement).disabled || el.getAttribute('aria-disabled') === 'true') continue;
    if (closest(el, SEARCHABLE)) continue;

    if (isInput && el.type === 'file') {
      if (fileVisible(el)) add('file', [el], fileLabel(el));
      continue;
    }

    if ((isInput && el.type === 'radio') || role === 'radio') {
      const group = radioGroup(el).filter((r) => !taken.has(r));
      group.forEach((r) => taken.add(r));
      if (group.some(choiceVisible)) add('radio', group, groupLabel(group), group.map(optionLabel));
      continue;
    }

    if ((isInput && el.type === 'checkbox') || role === 'checkbox') {
      if (!choiceVisible(el)) { taken.add(el); continue; }
      const group = checkboxGroup(el).filter((c) => !taken.has(c));
      if (group.length > 1) add('checkboxGroup', group, groupLabel(group), group.map(optionLabel));
      else add('checkbox', [el], optionLabel(el), []);
      continue;
    }

    if (el instanceof HTMLSelectElement) {
      if (isVisible(el)) add(el.multiple ? 'unsupported' : 'select', [el], labelFor(el), [...el.options].map((o) => squash(o.text)));
      continue;
    }

    if (role === 'listbox' && isListDropdown(el)) {
      if (isVisible(el)) add('combobox', [el], labelFor(el), [...new Set(listOptions(el).map((o) => squash(o.textContent ?? '')))]);
      continue;
    }
    // Google Forms opens Google Drive for uploads, which only the person can use.
    if (role === 'button' && /^add file$/i.test(el.getAttribute('aria-label') ?? squash(el.textContent ?? ''))) {
      if (isVisible(el)) add('unsupported', [el], ownLabel(el));
      continue;
    }

    const popup = el.getAttribute('aria-haspopup');
    if (role === 'combobox' || (tag === 'BUTTON' && popup === 'listbox') || (isInput && popup === 'listbox')) {
      // Older markup puts the role on a wrapper around the real input.
      const inner = !isInput ? el.querySelector<HTMLInputElement>('input:not([type=hidden])') : null;
      const control = inner ?? el;
      if (taken.has(control)) continue;
      taken.add(el);
      if (isVisible(control) || isVisible(el) || (control.parentElement && isVisible(control.parentElement))) add('combobox', [control], ownLabel(control) || ownLabel(el) || nearbyLabel([control, el]));
      continue;
    }

    if (el.isContentEditable) {
      if (el.getAttribute('contenteditable') === 'false' || (el.parentElement?.isContentEditable)) continue;
      if (isVisible(el)) add('richtext', [el], labelFor(el));
      continue;
    }

    if (role === 'spinbutton' && isVisible(el)) { add('unsupported', [el], labelFor(el)); continue; }

    if ((isInput && TEXT_TYPES.has(el.type)) || el instanceof HTMLTextAreaElement) {
      const input = el as HTMLInputElement | HTMLTextAreaElement;
      if (!isVisible(input) || closest(input, '[aria-hidden=true]') || isOtherBox(input)) continue;
      const label = labelFor(input);
      if (/\b(leave (this )?(field )?(blank|empty)|do not fill)\b/i.test(label)) continue;
      add(input.readOnly ? 'unsupported' : tag === 'TEXTAREA' ? 'textarea' : 'text', [input], label);
    }
  }
  return fields;
}

const FILE_BUTTON = /^(attach|upload|choose|browse|select|add|drop|drag|or)\b.{0,60}$/i;
/** Upload widgets label themselves "Attach"; the useful name sits further out. */
function fileLabel(el: HTMLElement): string {
  const own = ownLabel(el);
  if (own && !(FILE_BUTTON.test(own) && !/resume|cv|cover/i.test(own))) return own;
  let node: Element | null = el;
  for (let i = 0; node && i < 6; i++) {
    const group = parentOf(node);
    if (!group || group.matches('form,body') || group.querySelectorAll('input[type=file]').length > 1) break;
    const labelled = ownLabel(group) || readText(group, node);
    if (labelled && /resume|\bcv\b|cover|portfolio|transcript|photo|document|certificate/i.test(labelled)) return labelled.slice(0, 200);
    node = group;
  }
  return own || nearbyLabel([el]);
}

function radioGroup(el: HTMLElement): HTMLElement[] {
  if (el instanceof HTMLInputElement) {
    const scope = el.form ?? (el.getRootNode() as Document | ShadowRoot);
    if (!el.name) {
      const box = closest(el, '[role=radiogroup],fieldset');
      return box ? deepQuery(box, 'input[type=radio]') : [el];
    }
    return [...scope.querySelectorAll<HTMLInputElement>('input[type=radio]')].filter((r) => r.name === el.name);
  }
  const box = closest(el, '[role=radiogroup]');
  return box ? deepQuery(box, '[role=radio]') : [el];
}

function checkboxGroup(el: HTMLElement): HTMLElement[] {
  if (el instanceof HTMLInputElement && el.name) {
    const scope = el.form ?? (el.getRootNode() as Document | ShadowRoot);
    const same = [...scope.querySelectorAll<HTMLInputElement>('input[type=checkbox]')].filter((c) => c.name === el.name);
    if (same.length > 1) return same;
  }
  const box = closest(el, 'fieldset,[role=group],[role=list]');
  if (!box || box.querySelector('[role=heading]') || box.querySelector('input:not([type=checkbox]):not([type=hidden]):not([aria-label^=Other]),select,textarea')) return [el];
  const all = deepQuery(box, 'input[type=checkbox],[role=checkbox]');
  return all.length > 1 ? all : [el];
}

export function scanFrame(): FrameScan {
  const childFrameOrigins = deepQuery(document, 'iframe')
    .filter((f) => { const r = f.getBoundingClientRect(); return r.width > 250 && r.height > 200 && isVisible(f); })
    .map((f) => { try { return new URL((f as HTMLIFrameElement).src).origin; } catch { return ''; } })
    .filter((o) => /^https?:/.test(o) && o !== location.origin);
  return { url: location.href, fields: scanFields(), job: readJob(), childFrameOrigins: [...new Set(childFrameOrigins)] };
}
