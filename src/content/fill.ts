import type { FillInstruction, FillResult, OptionTarget } from '../core/types';
import { normalize } from '../matching/normalize';
import { matchOption } from '../matching/options';
import { byIds, deepQuery, isVisible, squash, wait, waitFor } from './dom';
import { optionLabel } from './labels';
import { comboValue, currentValue, handles, isChosen, type Handle } from './scan';

const fire = (el: Element, type: string) => el.dispatchEvent(new Event(type, { bubbles: true, composed: true }));

/** Set through the native setter, so React and similar libraries notice the change. */
function setNative(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value);
}

function typeInto(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  setNative(el, value);
  el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: value }));
}

function press(el: Element) {
  const options = { bubbles: true, composed: true, cancelable: true, button: 0, view: window };
  el.dispatchEvent(new PointerEvent('pointerdown', { ...options, pointerType: 'mouse', isPrimary: true }));
  el.dispatchEvent(new MouseEvent('mousedown', options));
  el.dispatchEvent(new PointerEvent('pointerup', { ...options, pointerType: 'mouse', isPrimary: true }));
  el.dispatchEvent(new MouseEvent('mouseup', options));
  (el as HTMLElement).click();
}

/** The only things the extension ever clicks are choices. Anything able to submit a form is refused. */
const canSubmit = (el: Element) =>
  (el instanceof HTMLButtonElement && el.type === 'submit' && !!el.form && !el.matches('[aria-haspopup=listbox],[role=radio],[role=checkbox],[role=combobox]'))
  || (el instanceof HTMLInputElement && ['submit', 'image', 'reset'].includes(el.type));

class Problem extends Error {}

/** Some buttons default to type=submit even though they only open a list. Block the submit they would cause. */
async function withoutSubmitting<T>(work: () => Promise<T>): Promise<T> {
  const block = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
  window.addEventListener('submit', block, true);
  try { return await work(); } finally { window.removeEventListener('submit', block, true); }
}

export async function fillFields(instructions: FillInstruction[], highlight: boolean): Promise<FillResult[]> {
  const results: FillResult[] = [];
  await withoutSubmitting(async () => {
    for (const instruction of instructions) {
      const handle = handles.get(instruction.uid);
      const result: FillResult = { uid: instruction.uid, ok: false, value: '', reason: '' };
      results.push(result);
      if (!handle || !handle.elements[0].isConnected) { result.reason = 'The page changed. Scan again.'; continue; }
      if (currentValue(handle) && !instruction.overwrite) { result.reason = 'Already has a value.'; continue; }
      try {
        await fillOne(handle, instruction);
        await wait(20);
        const value = currentValue(handle);
        if (!value) throw new Problem('The page did not keep the value.');
        handle.filledValue = value;
        Object.assign(result, { ok: true, value });
        if (highlight) mark(handle, 'filled');
      } catch (error) {
        result.reason = error instanceof Problem ? error.message : 'This field could not be filled.';
        if (highlight) mark(handle, 'attention');
      }
    }
  });
  // Values some frameworks reset on blur of a neighbour are caught here rather than reported as done.
  await wait(60);
  for (const result of results) {
    const handle = handles.get(result.uid);
    if (!result.ok || !handle) continue;
    const value = currentValue(handle);
    if (value) { result.value = value; handle.filledValue = value; } else { result.ok = false; result.reason = 'The page did not keep the value.'; handle.filledValue = null; }
  }
  return results;
}

async function fillOne({ kind, elements }: Handle, { text, target, many, file }: FillInstruction) {
  const [el] = elements;
  switch (kind) {
    case 'text':
    case 'textarea': {
      const input = el as HTMLInputElement | HTMLTextAreaElement;
      input.focus({ preventScroll: true });
      typeInto(input, text);
      fire(input, 'change');
      input.blur();
      if (text && !input.value) throw new Problem(`The field rejected "${text}".`);
      return;
    }
    case 'richtext':
      el.focus({ preventScroll: true });
      getSelection()?.selectAllChildren(el);
      document.execCommand('insertText', false, text);
      el.blur();
      return;
    case 'select': {
      const select = el as HTMLSelectElement;
      const index = matchOption([...select.options].map((o) => squash(o.text)), target ?? { texts: [text] });
      if (index < 0) throw new Problem(`No option matches "${text}".`);
      setNative(select, select.options[index].value);
      if (select.selectedIndex !== index) select.selectedIndex = index;
      fire(select, 'input');
      fire(select, 'change');
      fire(select, 'blur');
      return;
    }
    case 'radio': {
      const index = matchOption(elements.map(optionLabel), target ?? { texts: [text] });
      if (index < 0) throw new Problem(`No option matches "${text}".`);
      if (canSubmit(elements[index])) throw new Problem('Choose this one yourself.');
      elements[index].click();
      return;
    }
    case 'checkboxGroup': {
      const wanted = (many ?? [text]).map(normalize);
      for (const box of elements) {
        if (wanted.includes(normalize(optionLabel(box))) && !isChosen(box) && !canSubmit(box)) { box.click(); await wait(10); }
      }
      return;
    }
    case 'combobox': return chooseFromList(el, target ?? { texts: [text] }, text);
    case 'file': {
      if (!file) throw new Problem('No file to attach.');
      const input = el as HTMLInputElement;
      const bytes = Uint8Array.from(atob(file.dataUrl.slice(file.dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], file.name, { type: file.type }));
      input.files = transfer.files;
      fire(input, 'input');
      fire(input, 'change');
      return;
    }
    default: throw new Problem('Choose this one yourself.');
  }
}

const OPTION = '[role=option],[role=menuitemradio]';

function openOptions(control: HTMLElement, before: Set<Element>): HTMLElement[] {
  const lists = [...byIds(control, 'aria-controls'), ...byIds(control, 'aria-owns')];
  const linked = lists.flatMap((l) => deepQuery(l, OPTION)).filter(isVisible);
  return linked.length ? linked : deepQuery(document, OPTION).filter((o) => !before.has(o) && isVisible(o));
}

async function chooseFromList(control: HTMLElement, target: OptionTarget, text: string) {
  const input = control instanceof HTMLInputElement ? control : null;
  const before = new Set<Element>(deepQuery(document, OPTION).filter(isVisible));
  const options = () => openOptions(control, before);
  const enabled = (o: Element) => o.getAttribute('aria-disabled') !== 'true';
  const pick = () => {
    const list = options().filter(enabled);
    const index = matchOption(list.map((o) => squash(o.textContent ?? '')), target);
    return index < 0 ? null : list[index];
  };

  control.scrollIntoView({ block: 'nearest' });
  control.focus({ preventScroll: true });
  press(control);
  await waitFor(() => options().length > 0, 700);
  let choice = pick();

  if (!choice && input && !input.readOnly) {
    // Long or remote lists only show matches once something is typed.
    const queries = [...new Set([...(target.search ?? []), text].filter((q) => q && q.length < 60))];
    for (const query of queries) {
      typeInto(input, query);
      choice = await waitFor(pick, 1800);
      if (choice) break;
    }
  }

  if (!choice) {
    if (input?.value) typeInto(input, '');
    control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, composed: true }));
    control.blur();
    throw new Problem(`No option matches "${text}".`);
  }
  const chosen = squash(choice.textContent ?? '');
  if (canSubmit(choice)) throw new Problem('Choose this one yourself.');
  press(choice);
  await waitFor(() => comboValue(control), 600);
  control.blur();
  const shown = normalize(comboValue(control));
  // Leftover typed text is not a selection.
  if (input && shown && !normalize(chosen).includes(shown) && !shown.includes(normalize(chosen))) {
    typeInto(input, '');
    throw new Problem('The page did not accept the choice.');
  }
}

// --- On-page marks -----------------------------------------------------------

const COLORS = { filled: '#46b563', attention: '#ff6637' };
const marked = new Map<HTMLElement, { original: string; handle: Handle }>();

function markTarget({ kind, elements }: Handle): HTMLElement[] {
  if (kind === 'radio' || kind === 'checkboxGroup') return elements.filter(isChosen).map((e) => (e.closest('label') as HTMLElement | null) ?? e);
  return elements.map((e) => (isVisible(e) ? e : e.parentElement ?? e));
}

function mark(handle: Handle, state: keyof typeof COLORS) {
  for (const el of markTarget(handle)) {
    if (!marked.has(el)) marked.set(el, { original: el.style.boxShadow, handle });
    el.style.boxShadow = `0 0 0 2px ${COLORS[state]}`;
  }
}

export function clearMarks() {
  for (const [el, { original }] of marked) el.style.boxShadow = original;
  marked.clear();
}

/** Drop outlines left on elements that now belong to another question. */
export function pruneMarks() {
  const live = [...handles.values()];
  for (const [el, { original, handle }] of marked) {
    if (live.some((h) => h.elements[0] === handle.elements[0] && h.label === handle.label)) continue;
    el.style.boxShadow = original;
    marked.delete(el);
  }
}

export function reveal(uid: string) {
  const handle = handles.get(uid);
  if (!handle) return;
  const el = isVisible(handle.elements[0]) ? handle.elements[0] : handle.elements[0].parentElement ?? handle.elements[0];
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.animate([{ outline: '3px solid #4468f0', outlineOffset: '3px' }, { outline: '3px solid transparent', outlineOffset: '8px' }], { duration: 1400, easing: 'ease-out' });
  }
}
