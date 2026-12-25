type Root = Document | ShadowRoot;

const shadowOf = (el: Element): ShadowRoot | null => {
  if (!(el instanceof HTMLElement)) return null;
  // Content scripts may read closed roots too; many ATS design systems use them.
  try { return chrome.dom?.openOrClosedShadowRoot(el) ?? el.shadowRoot; } catch { return el.shadowRoot; }
};

/** Every element in reading order, including those inside shadow roots. */
export function* walk(root: Root | Element): Generator<Element> {
  for (const el of root.children) {
    yield el;
    const shadow = shadowOf(el);
    if (shadow) yield* walk(shadow);
    yield* walk(el);
  }
}

export function deepQuery(root: Root | Element, selector: string): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (const el of walk(root)) if (el.matches(selector)) found.push(el as HTMLElement);
  return found;
}

/** Parent, stepping out of shadow roots to their host. */
export function parentOf(el: Element): Element | null {
  if (el.parentElement) return el.parentElement;
  const root = el.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

export function closest(el: Element, selector: string): Element | null {
  for (let node: Element | null = el; node; node = parentOf(node)) if (node.matches(selector)) return node;
  return null;
}

export const contains = (ancestor: Element, el: Element) => {
  for (let node: Element | null = el; node; node = parentOf(node)) if (node === ancestor) return true;
  return false;
};

export function isVisible(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return false;
  // Parked off-screen is how forms hide trap fields from people.
  if (rect.right + window.scrollX < 0 || rect.bottom + window.scrollY < 0) return false;
  return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}

export const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

const SKIP_TEXT = 'script,style,noscript,svg,select,textarea,button,option,[role=listbox],[role=option],[aria-hidden=true]';

/** Text a person would read inside `el`, without control contents. Stops at `until`. */
export function readText(el: Element, until?: Element): string {
  let text = '';
  let stopped = false;
  const visit = (node: Node) => {
    if (stopped) return;
    if (node === until) { stopped = true; return; }
    if (node.nodeType === Node.TEXT_NODE) { text += node.textContent; return; }
    if (!(node instanceof Element)) return;
    if (node !== el && node.matches(SKIP_TEXT)) {
      if (until && contains(node, until)) stopped = true;
      return;
    }
    text += ' ';
    const shadow = shadowOf(node);
    if (shadow) shadow.childNodes.forEach(visit);
    if (node instanceof HTMLSlotElement && node.assignedNodes().length) node.assignedNodes().forEach(visit);
    else if (!shadow) node.childNodes.forEach(visit);
    else if (until && contains(node, until)) node.childNodes.forEach(visit);
    text += ' ';
  };
  visit(el);
  return squash(text);
}

export function byIds(el: Element, attribute: string): Element[] {
  const root = el.getRootNode() as Root;
  return (el.getAttribute(attribute) ?? '').split(/\s+/).filter(Boolean)
    .map((id) => root.getElementById?.(id) ?? null).filter((n): n is HTMLElement => !!n);
}

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function waitFor<T>(check: () => T | null | undefined | false, timeout: number): Promise<T | null> {
  const end = performance.now() + timeout;
  for (;;) {
    const value = check();
    if (value) return value;
    if (performance.now() > end) return null;
    await wait(40);
  }
}
