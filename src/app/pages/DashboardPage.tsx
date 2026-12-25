import { Check, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fullName, profileCompletion } from '../../core/profile';
import { Highlight, cx } from '../../ui/components';
import type { PageProps } from '../App';

export function DashboardPage({ data }: PageProps) {
  const { percent, missing } = profileCompletion(data.profile);
  const primary = data.resumes.find((r) => r.primary) ?? data.resumes[0];
  const [shortcut, setShortcut] = useState('');
  useEffect(() => { void chrome.commands.getAll().then((all) => setShortcut(all.find((c) => c.name === '_execute_action')?.shortcut ?? '')); }, []);
  const blocks = [
    { href: '#profile', value: `${percent}%`, name: 'Profile complete', tone: 'bg-blue text-white [--scallop:var(--color-blue)]', scalloped: true },
    { href: '#resumes', value: data.resumes.length, name: primary ? `${data.resumes.length === 1 ? 'Resume' : 'Resumes'}, ${primary.label} by default` : 'Resumes. Add a PDF to attach it', tone: 'bg-done' },
    { href: '#answers', value: data.answers.length, name: data.answers.length === 1 ? 'Saved answer' : 'Saved answers', tone: 'bg-orange' },
    { href: '#roles', value: data.presets.length, name: data.presets.length === 1 ? 'Role with its own details' : 'Roles with their own details', tone: 'bg-yellow [--scallop:var(--color-yellow)]', scalloped: true },
  ];
  return (
    <>
      <section className="scalloped relative -mx-5 -mt-8 mb-16 bg-sunken px-5 pt-12 pb-6 text-center [--scallop-count:7] [--scallop-depth:44px] [--scallop:var(--color-sunken)] md:-mx-10 md:-mt-10 md:pt-16">
        <h1 className="text-4xl leading-[1.25] font-bold md:text-5xl md:leading-[1.25]">
          {fullName(data.profile) || 'Your profile'}{data.profile.professional.designation && <><br /><Highlight>{data.profile.professional.designation}</Highlight></>}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-soft">Open a job application, click SmartApply in the toolbar, and your saved details fill the form.</p>
      </section>

      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {blocks.map(({ href, value, name, tone, scalloped }) => (
          <li key={href} className={scalloped ? 'pb-4' : ''}>
            <a href={href} className={cx('relative flex h-full min-h-32 flex-col justify-between p-4 transition-transform hover:-translate-y-0.5', scalloped ? 'scalloped rounded-t-2xl [--scallop-count:4] [--scallop-depth:17px]' : 'rounded-2xl', tone)}>
              <span className="text-[40px] leading-none font-bold tracking-tight tabular-nums">{value}</span>
              <span className="text-[13px] leading-snug font-semibold break-words">{name}</span>
            </a>
          </li>
        ))}
      </ul>

      {missing.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl font-bold">Forms often ask for these</h2>
          <p className="mt-1 mb-4 text-soft">They are still blank in your profile.</p>
          <ul className="flex flex-wrap gap-2.5">
            {missing.map(({ label, section }) => (
              <li key={label}>
                <a href={`#profile/${section}`} className="flex items-center gap-2 rounded-xl border border-dashed border-blue bg-draft-wash py-2 pr-4 pl-2 font-semibold transition-colors hover:bg-blue/20">
                  <span className="grid size-6 place-items-center rounded-full bg-blue text-white"><Plus size={14} aria-hidden /></span>{label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10 max-w-prose">
        <h2 className="mb-4 text-2xl font-bold">To fill an application</h2>
        <ol className="space-y-3">
          {['Open the application form in Chrome.', `Click the SmartApply icon in the toolbar${shortcut && `, or press ${shortcut}`}.`, 'Choose Autofill, then go through anything listed under Needs you.', 'Check the form and submit it yourself. SmartApply never does that for you.'].map((step) => (
            <li key={step} className="flex gap-3"><span className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-orange"><Check size={12} strokeWidth={3} aria-hidden /></span>{step}</li>
          ))}
        </ol>
      </section>
    </>
  );
}
