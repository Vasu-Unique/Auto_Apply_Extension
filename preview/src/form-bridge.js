// Lets index.html run SmartApply's page script inside the practice form.
addEventListener('message', async ({ source, data }) => {
  if (source !== parent || data?.sa !== 'run') return;
  const value = await window.__smartapply[data.action](...data.args);
  parent.postMessage({ sa: 'ran', id: data.id, value }, '*');
});
// A practice form goes nowhere: say so instead of sending.
addEventListener('submit', (e) => {
  e.preventDefault();
  const note = document.getElementById('sent') ?? Object.assign(document.createElement('p'), { id: 'sent' });
  note.textContent = 'You pressed submit. This is a practice form, so nothing was sent.';
  note.setAttribute('role', 'status');
  e.target.append(note);
});
