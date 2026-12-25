import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Select from 'react-select';
import AsyncSelect from 'react-select/async';

const opts = (list: string[]) => list.map((l) => ({ value: l, label: l }));
const STATES: Record<string, string[]> = { India: ['Karnataka', 'Kerala', 'Tamil Nadu'], Canada: ['Ontario'] };
const CITIES = ['Hosur, Tamil Nadu, India', 'Bhavnagar, Gujarat, India', 'Berlin, Germany'];

function App() {
  const [step, setStep] = useState(1);
  const [v, setV] = useState<Record<string, string>>({});
  const [file, setFile] = useState('');
  (window as any).values = { ...v, file };
  const set = (k: string) => (x: string) => setV((s) => ({ ...s, [k]: x }));
  const text = (k: string, label: string, extra = {}) => (
    <div className="field"><label htmlFor={k}>{label}</label><input id={k} value={v[k] ?? ''} onChange={(e) => set(k)(e.target.value)} {...extra} /></div>
  );
  const pick = (k: string, label: string, options: string[]) => (
    <div className="field"><label id={`${k}-l`} htmlFor={k}>{label}</label>
      <Select inputId={k} aria-labelledby={`${k}-l`} options={opts(options)} value={v[k] ? { value: v[k], label: v[k] } : null} onChange={(o) => set(k)(o?.value ?? '')} /></div>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); (window as any).submits = ((window as any).submits ?? 0) + 1; }}>
      <h1>Product Designer</h1>
      {step === 1 ? <>
        {text('first', 'First Name *')}{text('last', 'Last Name *')}{text('email', 'Email *', { type: 'email' })}
        {pick('code', 'Country code', ['United States (+1)', 'India (+91)', 'Indonesia (+62)'])}{text('phone', 'Phone')}
        {pick('country', 'Country', ['Canada', 'India'])}
        {v.country && <div><label htmlFor="state">State</label><select id="state" value={v.state ?? ''} onChange={(e) => set('state')(e.target.value)}><option value="">Select</option>{STATES[v.country].map((s) => <option key={s}>{s}</option>)}</select></div>}
        <div><label id="loc-l">Location (City)</label><AsyncSelect inputId="loc" aria-labelledby="loc-l" loadOptions={(q: string) => new Promise((r) => setTimeout(() => r(opts(CITIES.filter((c) => c.toLowerCase().includes(q.toLowerCase())))), 300))} onChange={(o: any) => set('loc')(o?.value ?? '')} /></div>
        <div role="group" aria-labelledby="rl"><div id="rl">Resume/CV *</div><button type="button">Attach</button><label style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }} htmlFor="resume">Attach</label><input id="resume" type="file" accept=".pdf,.docx" style={{ display: 'none' }} onChange={(e) => setFile(`${e.target.files?.[0]?.name}:${e.target.files?.[0]?.size}`)} />{file}</div>
        <button type="button" id="next" onClick={() => setStep(2)}>Next</button>
      </> : <>
        {text('years', 'How many years of experience do you have as a UI/UX designer?', { type: 'number' })}
        {text('portfolio', 'Portfolio URL')}{pick('auth', 'Are you legally authorized to work in India?', ['Yes', 'No'])}
        {pick('us', 'Are you legally authorized to work in the United States?', ['Yes', 'No'])}
        {text('ctc', 'What are your salary expectations?')}
        <button>Submit application</button>
      </>}
    </form>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
