import { byIds, closest, parentOf, readText, squash } from './dom';

export const CONTROL =
  'input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]),textarea,select,[contenteditable=true],[role=combobox],[role=radiogroup],[role=radio],[role=checkbox],[role=listbox][aria-expanded],button[aria-haspopup=listbox]';

const tidy = (text: string) => squash(text).replace(/\s*[*✱]+\s*/g, ' ').trim().slice(0, 600);

function labelElements(el: Element): Element[] {
  const labels = [...((el as HTMLInputElement).labels ?? [])] as Element[];
  if (!labels.length && el.id) {
    const root = el.getRootNode() as Document | ShadowRoot;
    labels.push(...root.querySelectorAll(`label[for="${CSS.escape(el.id)}"]`));
  }
  return labels;
}

/**
 * Forms built as a list of questions (Google Forms) give each question its own list item with a heading.
 * Returns that heading, but only while every control in the item belongs to this one question.
 */
export function questionHeading(controls: Element[]): Element | null {
  for (let item = closest(controls[0], '[role=listitem]'); item; item = parentOf(item) && closest(parentOf(item)!, '[role=listitem]')) {
    const heading = item.querySelector('[role=heading]');
    if (!heading) continue;
    const others = [...item.querySelectorAll(CONTROL)].filter((c) => !controls.some((m) => m === c || c.contains(m) || m.contains(c)) && !isOtherBox(c));
    return others.length ? null : heading;
  }
  return null;
}
export const questionLabel = (controls: Element[]) => { const h = questionHeading(controls); return h ? tidy(readText(h)) : ''; };

/** The write-in box beside an "Other" choice. */
export const isOtherBox = (el: Element) => /^other( response)?:?$/i.test(squash(el.getAttribute('aria-label') ?? '')) && el.matches('input');

/** The label tied to this exact control by markup. */
export function ownLabel(el: Element): string {
  // Dropdown buttons often list themselves in aria-labelledby; that part is the value, not the label.
  const labelled = byIds(el, 'aria-labelledby').filter((n) => n !== el && !n.contains(el)).map((n) => readText(n)).join(' ');
  if (squash(labelled)) return tidy(labelled);
  const label = labelElements(el).map((l) => readText(l)).filter(Boolean).join(' ');
  if (label) return tidy(label);
  return tidy(el.getAttribute('aria-label') ?? '');
}

/**
 * Text placed next to the control with no markup linking the two. Climbs only while the container still
 * belongs to these controls alone, so a neighbour's label is never borrowed.
 */
export function nearbyLabel(controls: Element[]): string {
  const first = controls[0];
  const mine = (node: Element) => [...node.querySelectorAll(CONTROL)].every((c) => controls.some((m) => m === c || m.contains(c) || c.contains(m)));
  let node: Element = first;
  for (let depth = 0; depth < 7; depth++) {
    for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) {
      if (prev.matches(CONTROL) || prev.querySelector(CONTROL)) break;
      if (prev.matches('script,style,br,hr,button')) continue;
      const text = readText(prev);
      if (text) return tidy(text);
    }
    const parent = parentOf(node);
    if (!parent || parent.matches('form,body,main,section > form')) break;
    if (!mine(parent)) {
      // Loose text directly before the control, as in "Name: <input> Email: <input>"
      const before = node.previousSibling;
      return before?.nodeType === Node.TEXT_NODE ? tidy(before.textContent ?? '') : '';
    }
    const text = readText(parent, node);
    if (text) return tidy(text);
    node = parent;
  }
  return '';
}

export function groupLabel(controls: Element[]): string {
  const group = closest(controls[0], '[role=radiogroup],[role=group],fieldset');
  if (group && controls.every((c) => group.contains(c))) {
    const labelled = ownLabel(group);
    if (labelled) return labelled;
    const legend = group.querySelector('legend');
    if (legend && readText(legend)) return tidy(readText(legend));
  }
  // Start from the smallest box holding every option, then look above it.
  let box: Element | null = controls[0];
  while (box && !controls.every((c) => box!.contains(c))) box = parentOf(box);
  if (!box) return '';
  const firstOption = controls[0].closest('label') ?? controls[0];
  let inside = readText(box, firstOption);
  const firstLabel = optionLabel(controls[0]);
  if (inside === firstLabel) inside = '';
  return inside ? tidy(inside) : nearbyLabel([box, ...controls]);
}

export function optionLabel(el: Element): string {
  const own = ownLabel(el);
  if (own) return own;
  if (el.matches('[role=radio],[role=checkbox],button')) { const text = readText(el); if (text) return tidy(text); }
  for (let next: Node | null = el.nextSibling; next; next = next.nextSibling) {
    if (next instanceof Element && next.matches(CONTROL)) break;
    const text = next instanceof Element ? readText(next) : squash(next.textContent ?? '');
    if (text) return tidy(text);
  }
  return tidy((el as HTMLInputElement).value ?? '');
}

export const describedBy = (el: Element) => byIds(el, 'aria-describedby').map((n) => readText(n)).join(' ').slice(0, 300);
