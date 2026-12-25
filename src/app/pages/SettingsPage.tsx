import { Download, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { SEED_PROFILE } from '../../core/profile';
import { createBackup, parseBackup, restoreBackup } from '../../core/storage';
import type { Settings } from '../../core/types';
import { Button, Notice, Toggle } from '../../ui/components';
import { PageTitle, type PageProps } from '../App';

const TOGGLES: [keyof Settings, string, string][] = [
  ['attachResume', 'Attach my resume', 'Adds the chosen PDF when the form has a resume upload.'],
  ['autoFillSavedAnswers', 'Fill saved answers', 'Fills answers from your library in the same click. When off, each one waits for you.'],
  ['answersEnabled', 'Draft written answers', 'Suggests answers to questions such as “Tell us about yourself”. Drafts always wait for you.'],
  ['fillSuggested', 'Fill less certain matches', 'Also fills fields SmartApply is only fairly sure about. Saves clicks, but check the form more closely.'],
  ['highlightFields', 'Outline fields on the page', 'Green for filled, orange for the ones that did not work.'],
];

export function SettingsPage({ data, update }: PageProps) {
  const [withFiles, setWithFiles] = useState(true);
  const [pending, setPending] = useState<ReturnType<typeof parseBackup> | null>(null);
  const [message, setMessage] = useState<{ tone: 'brand' | 'warn'; text: string } | null>(null);
  const [resetting, setResetting] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const save = async () => {
    const blob = new Blob([await createBackup(data, withFiles)], { type: 'application/json' });
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `smartapply-${new Date().toISOString().slice(0, 10)}.json` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };
  const open = async (file: File | undefined) => {
    setMessage(null);
    if (!file) return;
    try { setPending(parseBackup(await file.text())); } catch (e) { setMessage({ tone: 'warn', text: (e as Error).message }); }
  };
  const restore = async () => {
    if (!pending) return;
    try {
      await restoreBackup(pending);
      location.reload();
    } catch (e) { setMessage({ tone: 'warn', text: `The import stopped: ${(e as Error).message}` }); }
  };

  return (
    <>
      <PageTitle title="Settings" />
      <section className="rounded-2xl border border-line bg-surface px-6 py-2">
        <h2 className="sr-only">Autofill</h2>
        <div className="divide-y divide-line">
          {TOGGLES.map(([key, label, hint]) => <Toggle key={key} label={label} hint={hint} checked={data.settings[key]} onChange={(v) => update('settings', (s) => ({ ...s, [key]: v }))} />)}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold">Export and import</h2>
        <p className="mt-1 max-w-prose text-soft">Removing the extension deletes your data, so keep a copy. The file is not encrypted and holds your personal details.</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
          <Button icon={Download} onClick={() => void save()}>Export</Button>
          <Button icon={Upload} onClick={() => picker.current?.click()}>Import</Button>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-brand" checked={withFiles} onChange={(e) => setWithFiles(e.target.checked)} />Include resume files</label>
          <input ref={picker} type="file" accept="application/json,.json" hidden aria-label="Import file" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        {pending && (
          <Notice className="mt-4">
            <p>This replaces your current {Object.keys(pending.data).map((k) => ({ profile: 'profile', settings: 'settings', presets: 'roles', answers: 'answers', resumes: 'resumes' })[k]).join(', ')}.</p>
            <div className="mt-2 flex gap-2"><Button size="sm" onClick={() => void restore()}>Replace my data</Button><Button size="sm" variant="quiet" onClick={() => setPending(null)}>Cancel</Button></div>
          </Notice>
        )}
        {message && <Notice tone={message.tone} className="mt-4">{message.text}</Notice>}
      </section>

      <section className="mt-5 rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-lg font-bold">Privacy</h2>
        <p className="mt-1 max-w-prose text-soft">Your data stays in Chrome on this computer. SmartApply has no server and sends nothing anywhere. It reads a page only after you click its icon there, and a value reaches a site only when you fill it into that site’s form.</p>
        <div className="mt-4">
          {resetting
            ? <div className="flex flex-wrap items-center gap-2"><span>Reset your profile to the starting details?</span><Button size="sm" variant="danger" onClick={() => { update('profile', SEED_PROFILE); setResetting(false); setMessage({ tone: 'brand', text: 'Profile reset.' }); }}>Reset profile</Button><Button size="sm" variant="quiet" onClick={() => setResetting(false)}>Keep it</Button></div>
            : <Button variant="danger" className="-ml-3.5" onClick={() => setResetting(true)}>Reset profile</Button>}
        </div>
      </section>
    </>
  );
}
