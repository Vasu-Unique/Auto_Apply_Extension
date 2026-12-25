import { ChevronDown, LocateFixed } from 'lucide-react';
import { useState } from 'react';
import { newId } from '../core/profile';
import type { AppData } from '../core/types';
import type { Update } from '../core/useAppData';
import type { PlanItem } from '../matching/planner';
import { saveToProfile } from '../matching/learn';
import type { PageSession } from '../session/usePage';
import { Button, IconButton, control, cx } from '../ui/components';

export type ReviewState = 'attention' | 'draft' | 'suggested' | 'ready' | 'filled' | 'existing';

export function stateOf(item: PlanItem, failures: Record<string, string>): ReviewState {
  if (item.status === 'missing' || (failures[item.id] && item.status !== 'filled')) return 'attention';
  return item.status as ReviewState;
}

const GROUPS: { state: ReviewState; title: string; dot: string; open: boolean }[] = [
  { state: 'attention', title: 'Needs you', dot: 'bg-orange', open: true },
  { state: 'draft', title: 'Drafts to review', dot: 'bg-blue', open: true },
  { state: 'suggested', title: 'Check before filling', dot: 'bg-yellow', open: true },
  { state: 'ready', title: 'Ready to fill', dot: 'ring-2 ring-inset ring-done', open: true },
  { state: 'filled', title: 'Filled', dot: 'bg-done', open: false },
  { state: 'existing', title: 'Already answered', dot: 'bg-field', open: false },
];

export function ReviewList({ page, data, update }: { page: PageSession; data: AppData; update: Update }) {
  return (
    <div className="space-y-2.5">
      {GROUPS.map(({ state, title, dot, open }) => {
        const items = page.plan.filter((i) => stateOf(i, page.failures) === state)
          .sort((a, b) => Number(b.field.required) - Number(a.field.required));
        if (!items.length) return null;
        return (
          <details key={state} open={open} className="group rounded-xl border border-line bg-surface">
            <summary className="flex list-none items-center gap-2 px-3.5 py-3 font-bold">
              <span className={cx('size-2.5 rounded-full', dot)} aria-hidden />
              <span className="flex-1">{title}</span>
              <span className="text-soft tabular-nums">{items.length}</span>
              <ChevronDown size={16} className="text-soft transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="divide-y divide-line border-t border-line">
              {items.map((item) => (
                <ReviewRow key={`${item.id}|${state}|${item.value}`} item={item} state={state} page={page} data={data} update={update} />
              ))}
            </ul>
          </details>
        );
      })}
      {data.settings.highlightFields && page.plan.some((i) => i.status === 'filled') && (
        <Button size="sm" variant="quiet" onClick={page.clearMarks}>Remove the outlines on the page</Button>
      )}
    </div>
  );
}

const byHand = (item: PlanItem) => ['unsupported', 'checkbox'].includes(item.field.kind) || (item.field.kind === 'file' && !item.resumeId);

function ReviewRow({ item, state, page, data, update }: { item: PlanItem; state: ReviewState; page: PageSession; data: AppData; update: Update }) {
  const { field } = item;
  const [value, setValue] = useState(item.value);
  const [editing, setEditing] = useState(state === 'attention' || state === 'draft');
  const [remember, setRemember] = useState(false);
  const label = field.label || field.placeholder || item.source || 'Unnamed field';
  const note = page.failures[item.id] && state !== 'filled' ? page.failures[item.id] : item.note;
  const options = field.options.filter((o) => o && !/^(select|choose|please select|-+)/i.test(o));
  const canEdit = !byHand(item) && field.kind !== 'file';
  const canSave = item.canRemember || !!item.key;

  const submit = async () => {
    const text = value.trim();
    if (!text && field.kind !== 'file') return;
    if (remember) {
      const updated = item.key ? saveToProfile(data.profile, item.key, text) : null;
      if (updated) update('profile', updated);
      else {
        const company = item.intent === 'whyCompany' || item.intent === 'coverLetter' ? page.job.company : '';
        update('answers', (list) => [
          ...list.filter((a) => a.question !== label || a.company !== company),
          { id: newId(), question: label, answer: text, company, updatedAt: Date.now() },
        ]);
      }
    }
    await page.fillOne(item, text);
  };

  return (
    <li className="px-3 py-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-3 text-[13px] font-medium break-words">{label}{field.required && <span className="ml-1 font-normal text-warn">Required</span>}</p>
          {!editing && item.value && <p className="mt-0.5 line-clamp-2 text-[13px] break-words text-soft">{item.value}</p>}
          {state === 'existing' && field.value !== item.value && <p className="mt-0.5 text-xs break-words text-soft">On the page: {field.value}</p>}
          {note && <p className={cx('mt-0.5 text-xs', state === 'attention' ? 'text-warn' : 'text-soft')}>{note}</p>}
        </div>
        <IconButton icon={LocateFixed} label={`Show "${label}" on the page`} onClick={() => page.reveal(item)} className="-mt-1 -mr-1.5" />
      </div>

      {editing && canEdit && (
        <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          {options.length > 0 && field.kind !== 'checkboxGroup' ? (
            <select aria-label={label} value={options.includes(value) ? value : ''} onChange={(e) => setValue(e.target.value)} className={cx(control, 'h-8 !px-2 text-[13px]')}>
              <option value="">Choose…</option>
              {options.map((o, i) => <option key={i}>{o}</option>)}
            </select>
          ) : field.kind === 'textarea' || field.kind === 'richtext' || item.intent ? (
            <>
              <textarea aria-label={label} rows={state === 'draft' ? 6 : 3} value={value} maxLength={field.maxLength || undefined} onChange={(e) => setValue(e.target.value)} className={cx(control, 'resize-y !px-2 py-1.5 text-[13px] leading-relaxed')} />
              {field.maxLength > 0 && <p className="text-right text-xs text-soft tabular-nums">{value.length} of {field.maxLength}</p>}
            </>
          ) : (
            <input aria-label={label} value={value} onChange={(e) => setValue(e.target.value)} placeholder={field.kind === 'checkboxGroup' ? 'Separate choices with commas' : field.placeholder} className={cx(control, 'h-8 !px-2 text-[13px]')} />
          )}
          <div className="flex items-center justify-between gap-2">
            {canSave ? (
              <label className="flex items-center gap-1.5 text-xs text-soft">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-brand" />
                Save for next time
              </label>
            ) : <span />}
            <Button size="sm" type="submit" variant={state === 'draft' ? 'primary' : 'secondary'} disabled={!value.trim() || !!page.busy}>{field.value ? 'Replace' : 'Fill'}</Button>
          </div>
        </form>
      )}

      {!editing && canEdit && (state === 'suggested' || (state === 'existing' && item.value && field.value !== item.value)) && (
        <div className="mt-2 flex gap-2">
          <Button size="sm" disabled={!!page.busy} onClick={() => void submit()}>{state === 'existing' ? 'Replace with this' : 'Fill this'}</Button>
          <Button size="sm" variant="quiet" onClick={() => setEditing(true)}>Edit</Button>
        </div>
      )}
      {!editing && canEdit && (state === 'ready' || state === 'filled') && (
        <Button size="sm" variant="quiet" className="mt-1 -ml-2.5" onClick={() => setEditing(true)}>Edit</Button>
      )}
      {field.kind === 'file' && item.resumeId && state !== 'filled' && state !== 'ready' && (
        <Button size="sm" className="mt-2" disabled={!!page.busy} onClick={() => void submit()}>{state === 'existing' ? 'Replace file' : 'Attach'}</Button>
      )}
    </li>
  );
}
