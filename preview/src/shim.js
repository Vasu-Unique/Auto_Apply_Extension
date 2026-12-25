// Stands in for Chrome's extension functions when the interface runs as an ordinary web page.
// Every call is passed to the page that holds the frames (index.html).
(() => {
  let next = 0;
  const waiting = new Map();
  const events = { changed: new Set(), message: new Set() };
  const call = (method, ...args) => new Promise((resolve) => {
    waiting.set(++next, resolve);
    parent.postMessage({ sa: 'call', id: next, method, args }, '*');
  });
  addEventListener('message', ({ source, data }) => {
    if (source !== parent || !data?.sa) return;
    if (data.sa === 'reply') { waiting.get(data.id)?.(data.value); waiting.delete(data.id); }
    if (data.sa === 'changed') for (const f of events.changed) f(data.changes, 'local');
    if (data.sa === 'event') for (const f of events.message) f(data.message, { tab: { active: true } });
    if (data.sa === 'goto') location.hash = data.hash;
  });
  const event = (set = new Set()) => ({ addListener: (f) => set.add(f), removeListener: (f) => set.delete(f) });
  const area = (name) => ({
    get: (keys) => call('get', name, keys ?? null),
    set: (items) => call('set', name, items),
    remove: (keys) => call('remove', name, keys),
    setAccessLevel: async () => {},
  });
  const ACTIONS = ['scan', 'fill', 'reveal', 'clearMarks'];
  globalThis.chrome = {
    storage: { local: area('local'), session: area('session'), onChanged: event(events.changed) },
    runtime: { getURL: (path) => path, onMessage: event(events.message), sendMessage: (m) => call('announce', m) },
    tabs: {
      query: async () => [{ id: 1, active: true }],
      create: ({ url }) => call('open', url.split('#')[1] ?? ''),
      onActivated: event(), onUpdated: event(),
    },
    scripting: {
      async executeScript({ func, args = [] }) {
        if (!func) return [];
        const action = ACTIONS.find((a) => String(func).includes(`.${a}(`));
        return [{ frameId: 0, result: await call('page', action, args) }];
      },
    },
    permissions: { request: async () => false },
    commands: { getAll: async () => [] },
    sidePanel: { open: async () => {} },
  };
  parent.postMessage({ sa: 'ready' }, '*');
})();
