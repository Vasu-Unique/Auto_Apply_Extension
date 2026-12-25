import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { draftAnswer, sharedSkills } from '../../answers/generator';
import { INTENT_NAMES, detectIntent, type Intent } from '../../answers/intents';
import { newId } from '../../core/profile';
import type { JobContext, SavedAnswer } from '../../core/types';
import { Button, IconButton, Notice, SelectField, TextField } from '../../ui/components';
import { PageTitle, type PageProps } from '../App';

const CUSTOM = 'custom';

export function AnswersPage({ data, update }: PageProps) {
  const [intent, setIntent] = useState<Intent | typeof CUSTOM>('about');
  const [custom, setCustom] = useState('');
  const [job, setJob] = useState<JobContext>({ title: '', company: '', description: '' });
  const [draft, setDraft] = useState<{ question: string; text: string; needs: string[]; company: string } | null>(null);
  const [copied, setCopied] = useState('');
  const shared = sharedSkills(data.profile, job);

  const write = () => {
    const question = intent === CUSTOM ? custom.trim() : INTENT_NAMES[intent];
    const kind = intent === CUSTOM ? detectIntent(custom) : intent;
    const result = kind ? draftAnswer(kind, data.profile, job) : { text: '', needs: [] };
    setDraft({ question, ...result, company: kind === 'whyCompany' || kind === 'coverLetter' ? job.company : '' });
  };
  const save = () => {
    if (!draft?.text.trim()) return;
    update('answers', (list) => [{ id: newId(), question: draft.question, answer: draft.text.trim(), company: draft.company, updatedAt: Date.now() }, ...list]);
    setDraft(null);
  };
  const edit = (id: string, change: Partial<SavedAnswer>) => update('answers', (list) => list.map((a) => (a.id === id ? { ...a, ...change, updatedAt: Date.now() } : a)));
  const copy = async (a: SavedAnswer) => { await navigator.clipboard.writeText(a.answer); setCopied(a.id); setTimeout(() => setCopied(''), 1500); };

  return (
    <>
      <PageTitle title="Answers">Drafts are put together on this computer from your profile and the job description. They leave out anything you have not saved.</PageTitle>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="mb-4 text-lg font-bold">Write an answer</h2>
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <SelectField label="Question" className="sm:col-span-2" value={intent} onChange={(v) => { setIntent(v as Intent); setDraft(null); }}
            options={[...Object.entries(INTENT_NAMES), [CUSTOM, 'Another question…']] as [string, string][]} />
          {intent === CUSTOM && <TextField label="The question as the form asks it" className="sm:col-span-2" value={custom} onChange={setCustom} />}
          <TextField label="Company" value={job.company} onChange={(company) => setJob({ ...job, company })} />
          <TextField label="Job title" value={job.title} onChange={(title) => setJob({ ...job, title })} />
          <TextField label="Job description" rows={4} className="sm:col-span-2" value={job.description} onChange={(description) => setJob({ ...job, description })}
            hint={job.description ? (shared.length ? `Mentions these skills of yours: ${shared.join(', ')}` : 'None of your saved skills are named in it.') : 'Optional. Paste it to bring forward the skills it asks for.'} />
        </div>
        <Button variant="primary" className="mt-5" disabled={intent === CUSTOM && !custom.trim()} onClick={write}>Write draft</Button>

        {draft && (
          <div className="mt-6 border-t border-line pt-5">
            {!draft.text && (
              <Notice className="mb-4">{draft.needs.length
                ? <>Your profile does not have {draft.needs.join(' or ')}. <a className="font-medium underline" href="#profile/story">Add it</a>, or write the answer here.</>
                : 'This question needs your own words. Write it once and SmartApply will reuse it.'}</Notice>
            )}
            <TextField label={draft.question} rows={7} value={draft.text} onChange={(text) => setDraft({ ...draft, text })}
              hint={draft.text && draft.needs.length ? `This would be better with ${draft.needs.join(' and ')}.` : undefined} />
            <div className="mt-3 flex gap-2"><Button variant="primary" disabled={!draft.text.trim()} onClick={save}>Save answer</Button><Button variant="quiet" onClick={() => setDraft(null)}>Discard</Button></div>
          </div>
        )}
      </section>

      <div className="mt-9 mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold">Saved answers</h2>
        <Button icon={Plus} onClick={() => update('answers', (list) => [{ id: newId(), question: '', answer: '', company: '', updatedAt: Date.now() }, ...list])}>Add your own</Button>
      </div>
      {!data.answers.length && <p className="text-soft">Nothing saved yet. Answers you save here, or with Save for next time in the popup, fill in when a form asks the same thing.</p>}
      <ul className="space-y-3">
        {data.answers.map((a) => (
          <li key={a.id} className="rounded-2xl border border-line bg-surface p-5">
            <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
              <TextField label="Question" value={a.question} onChange={(question) => edit(a.id, { question })} />
              <TextField label="Only for company" placeholder="Any" value={a.company} onChange={(company) => edit(a.id, { company })} />
              <TextField label="Answer" rows={a.answer.length > 80 ? 5 : 2} className="sm:col-span-2" value={a.answer} onChange={(answer) => edit(a.id, { answer })} />
            </div>
            <div className="mt-2 flex justify-end">
              <IconButton icon={copied === a.id ? Check : Copy} label={copied === a.id ? 'Copied' : 'Copy answer'} onClick={() => void copy(a)} />
              <IconButton icon={Trash2} label="Delete answer" onClick={() => update('answers', (list) => list.filter((x) => x.id !== a.id))} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
