import { Pencil } from 'lucide-react';
import { useState } from 'react';
import type { JobContext } from '../core/types';
import { Button, IconButton, TextField } from '../ui/components';

export function JobDetails({ job, host, onChange }: { job: JobContext; host: string; onChange: (job: JobContext) => void }) {
  const [draft, setDraft] = useState<JobContext | null>(null);
  if (draft) {
    return (
      <form className="space-y-3 rounded-xl border border-line bg-surface p-3" onSubmit={(e) => { e.preventDefault(); onChange(draft); setDraft(null); }}>
        <TextField label="Job title" value={draft.title} onChange={(title) => setDraft({ ...draft, title })} />
        <TextField label="Company" value={draft.company} onChange={(company) => setDraft({ ...draft, company })} />
        <TextField label="Job description" rows={4} value={draft.description} onChange={(description) => setDraft({ ...draft, description })} hint="Paste it here if the form page does not show it. Drafts use it." />
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={() => setDraft(null)}>Cancel</Button>
          <Button variant="primary" type="submit">Use these details</Button>
        </div>
      </form>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{job.title || job.company || host}</p>
        <p className="truncate text-[13px] text-soft">{[job.title && job.company, host].filter((t) => t && t !== (job.title || job.company || host)).join(', ') || 'Job details not found on this page'}</p>
      </div>
      <IconButton icon={Pencil} label="Edit job details" onClick={() => setDraft(job)} />
    </div>
  );
}
