import { Eye, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { newId } from '../../core/profile';
import { deleteResumeFile, loadResumeFile, saveResumeFile } from '../../core/storage';
import type { ResumeMeta } from '../../core/types';
import { Button, IconButton, Notice, control, cx } from '../../ui/components';
import { PageTitle, type PageProps } from '../App';

const MAX_BYTES = 10 * 1024 * 1024;
const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result as string);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});
const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export function ResumesPage({ data, update }: PageProps) {
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const resumes = data.resumes;

  const add = async (files: Iterable<File>) => {
    setError('');
    for (const file of files) {
      const header = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
      if (header !== '%PDF-') { setError(`${file.name} is not a PDF. Save it as a PDF and add it again.`); continue; }
      if (file.size > MAX_BYTES) { setError(`${file.name} is over 10 MB. Most portals reject files that large.`); continue; }
      const id = newId();
      try { await saveResumeFile(id, await readAsDataUrl(file)); } catch { setError(`${file.name} could not be saved.`); continue; }
      update('resumes', (list) => [...list, {
        id, label: file.name.replace(/\.pdf$/i, ''), fileName: file.name, mimeType: 'application/pdf', size: file.size, addedAt: Date.now(), primary: list.length === 0,
      }]);
    }
  };
  const edit = (id: string, change: Partial<ResumeMeta>) => update('resumes', (list) => list.map((r) => (r.id === id ? { ...r, ...change } : r)));
  const makePrimary = (id: string) => update('resumes', (list) => list.map((r) => ({ ...r, primary: r.id === id })));
  const remove = (resume: ResumeMeta) => {
    void deleteResumeFile(resume.id);
    update('resumes', (list) => {
      const rest = list.filter((r) => r.id !== resume.id);
      return resume.primary && rest[0] ? [{ ...rest[0], primary: true }, ...rest.slice(1)] : rest;
    });
    update('presets', (list) => list.map((p) => (p.resumeId === resume.id ? { ...p, resumeId: '' } : p)));
  };
  const preview = async (resume: ResumeMeta) => {
    const url = await loadResumeFile(resume.id);
    if (!url) { setError(`The file for ${resume.label} is missing. Remove it and add it again.`); return; }
    const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    window.open(URL.createObjectURL(new Blob([bytes], { type: resume.mimeType })), '_blank');
  };

  return (
    <>
      <PageTitle title="Resumes">Keep one PDF per kind of role. The default is attached unless you choose another in the popup or link one to a role.</PageTitle>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }}
        className={cx('flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed px-6 py-6 transition-colors', over ? 'border-blue bg-blue/20' : 'border-blue bg-draft-wash')}>
        <div><p className="font-medium">Drop a PDF here</p><p className="text-[13px] text-soft">Up to 10 MB. The portal sees the file name, so name it well.</p></div>
        <Button variant="primary" icon={Upload} onClick={() => picker.current?.click()}>Add resume</Button>
        <input ref={picker} type="file" accept="application/pdf,.pdf" multiple hidden aria-label="Resume files" onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ''; }} />
      </div>
      {error && <Notice className="mt-4">{error}</Notice>}
      {resumes.length > 0 && (
        <ul className="mt-5 divide-y divide-line rounded-2xl border border-line bg-surface">
          {resumes.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4">
              <div className="min-w-48 flex-1">
                <input aria-label="Resume name" value={r.label} onChange={(e) => edit(r.id, { label: e.target.value })} className={cx(control, 'h-9 font-medium')} />
                <p className="mt-1 truncate text-xs text-soft">{r.fileName}, {size(r.size)}</p>
              </div>
              <label className="flex items-center gap-2 text-[13px]"><input type="radio" name="primary" checked={r.primary} onChange={() => makePrimary(r.id)} className="size-4 accent-brand" />Default</label>
              <div className="flex"><IconButton icon={Eye} label={`Open ${r.label}`} onClick={() => void preview(r)} /><IconButton icon={Trash2} label={`Delete ${r.label}`} onClick={() => remove(r)} /></div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
