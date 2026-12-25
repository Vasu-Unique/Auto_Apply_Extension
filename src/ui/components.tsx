import { X, type LucideIcon } from 'lucide-react';
import { useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';

const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');
export { cx };

const VARIANTS = {
  primary: 'bg-brand text-on-brand hover:bg-brand-deep border-transparent',
  secondary: 'bg-surface text-ink border-line hover:border-field',
  quiet: 'border-transparent text-soft hover:text-ink hover:bg-sunken',
  danger: 'border-transparent text-danger hover:bg-sunken',
};
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: keyof typeof VARIANTS; icon?: LucideIcon; size?: 'sm' | 'md' | 'lg' }
export function Button({ variant = 'secondary', icon: Icon, size = 'md', className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx('inline-flex shrink-0 items-center justify-center gap-2 rounded-full border font-semibold whitespace-nowrap transition-colors disabled:opacity-50',
        size === 'sm' ? 'h-7 px-2.5 text-xs' : size === 'lg' ? 'h-11 px-4 text-[15px]' : 'h-9 px-3.5', VARIANTS[variant], className)}
      {...rest}
    >
      {Icon && <Icon size={size === 'sm' ? 14 : 16} aria-hidden />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className, ...rest }: { icon: LucideIcon; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} title={label} {...rest}
      className={cx('grid size-8 shrink-0 place-items-center rounded-full text-soft transition-colors hover:bg-sunken hover:text-ink disabled:opacity-40', className)}>
      <Icon size={16} aria-hidden />
    </button>
  );
}

export const control = 'w-full rounded-lg border border-field bg-surface px-3 text-ink transition-colors hover:border-soft focus:border-ink focus:outline-2 focus:outline-offset-0 focus:outline-brand/30';

interface FieldProps { label: string; hint?: ReactNode; className?: string; children: (id: string, hintId: string | undefined) => ReactNode }
export function Field({ label, hint, className, children }: FieldProps) {
  const id = useId();
  return (
    <div className={cx('min-w-0', className)}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium">{label}</label>
      {children(id, hint ? `${id}-hint` : undefined)}
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-soft">{hint}</p>}
    </div>
  );
}

interface TextProps { label: string; value: string; onChange: (value: string) => void; hint?: ReactNode; type?: string; placeholder?: string; className?: string; rows?: number; inputMode?: 'decimal' | 'numeric' }
export function TextField({ label, value, onChange, hint, type = 'text', placeholder, className, rows, inputMode }: TextProps) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id, hintId) => rows
        ? <textarea id={id} aria-describedby={hintId} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cx(control, 'resize-y py-2 leading-relaxed')} />
        : <input id={id} aria-describedby={hintId} type={type} inputMode={inputMode} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cx(control, 'h-10')} />}
    </Field>
  );
}

export function SelectField({ label, value, onChange, options, hint, className }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; hint?: ReactNode; className?: string }) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id, hintId) => (
        <select id={id} aria-describedby={hintId} value={value} onChange={(e) => onChange(e.target.value)} className={cx(control, 'h-10')}>
          {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </select>
      )}
    </Field>
  );
}

/** A list of short entries. Enter or comma adds, Backspace on an empty box removes the last. */
export function TagField({ label, value, onChange, hint, placeholder, className, splitOnComma = true }: { label: string; value: string[]; onChange: (v: string[]) => void; hint?: ReactNode; placeholder?: string; className?: string; splitOnComma?: boolean }) {
  const [text, setText] = useState('');
  const add = () => {
    const next = (splitOnComma ? text.split(',') : [text]).map((t) => t.trim()).filter((t, i, all) => t && all.indexOf(t) === i && !value.includes(t));
    if (next.length) onChange([...value, ...next]);
    setText('');
  };
  return (
    <Field label={label} hint={hint} className={className}>
      {(id, hintId) => (
        <div className={cx(control, 'flex min-h-10 flex-wrap items-center gap-1.5 !px-1.5 py-1.5 focus-within:border-brand')}>
          {value.map((tag) => (
            <span key={tag} className="inline-flex max-w-full items-center gap-1 rounded-full bg-sunken py-1 pr-1.5 pl-2.5 text-[13px]">
              <span className="min-w-0 break-words">{tag}</span>
              <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((t) => t !== tag))} className="shrink-0 rounded p-0.5 text-soft hover:text-ink"><X size={12} aria-hidden /></button>
            </span>
          ))}
          <input id={id} aria-describedby={hintId} value={text} placeholder={value.length ? '' : placeholder} onBlur={add}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || (splitOnComma && e.key === ',')) { e.preventDefault(); add(); }
              if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
            }}
            className="h-7 min-w-24 flex-1 bg-transparent px-1.5 outline-none" />
        </div>
      )}
    </Field>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6 py-4">
      <div>
        <label htmlFor={id} className="font-medium">{label}</label>
        {hint && <p className="mt-0.5 max-w-prose text-[13px] text-soft">{hint}</p>}
      </div>
      <button id={id} type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition-colors', checked ? 'bg-done' : 'bg-field')}>
        <span className={cx('absolute top-0.5 left-0.5 size-5 rounded-full bg-surface shadow-sm transition-transform', checked && 'translate-x-4')} />
      </button>
    </div>
  );
}

export function Notice({ tone = 'warn', children, className }: { tone?: 'warn' | 'draft' | 'brand'; children: ReactNode; className?: string }) {
  const tones = { warn: 'bg-warn-wash text-warn', draft: 'bg-draft-wash text-draft', brand: 'bg-done-wash text-ink' };
  return <div role="status" className={cx('rounded-lg px-3 py-2.5 text-[13px]', tones[tone], className)}>{children}</div>;
}

export function Meter({ percent, label }: { percent: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-sunken">
      <div className="h-full rounded-full bg-done transition-[width]" style={{ width: `${percent}%` }} />
    </div>
  );
}

/** A word set on a green marker block. */
export const Highlight = ({ children }: { children: ReactNode }) => <span className="inline-block rounded-lg bg-done px-2.5 py-0.5 text-ink">{children}</span>;

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="16" className="fill-ink" />
      <rect x="9" y="9" width="14" height="4" rx="2" className="fill-done" />
      <path d="M8.5 20.5l3.6 3.4 7.4-7.6" fill="none" className="stroke-on-brand" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
