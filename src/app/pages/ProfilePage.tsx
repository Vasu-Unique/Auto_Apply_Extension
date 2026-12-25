import { Plus, Trash2 } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { emptyEducation, emptyExperience, firstNumber, type ProfileSection } from '../../core/profile';
import type { Profile, YesNo } from '../../core/types';
import { Button, IconButton, SelectField, TagField, TextField } from '../../ui/components';
import { PageTitle, type PageProps } from '../App';

const SECTIONS: [ProfileSection, string][] = [
  ['personal', 'Personal'], ['work', 'Professional'], ['experience', 'Work history'], ['education', 'Education'],
  ['salary', 'Salary and preferences'], ['links', 'Links'], ['story', 'In your words'],
];

function Section({ id, title, hint, action, children }: { id: ProfileSection; title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={`section-${id}`} className="scroll-mt-16 rounded-2xl border border-line bg-surface p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div><h2 className="text-lg font-bold">{title}</h2>{hint && <p className="mt-1 max-w-prose text-[13px] text-soft">{hint}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}
const Grid = ({ children }: { children: ReactNode }) => <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">{children}</div>;

const YES_NO: [string, string][] = [['', 'Not set'], ['yes', 'Yes'], ['no', 'No']];

export function amountHint(amount: string, currency: string): string {
  const n = firstNumber(amount);
  if (n === null) return 'Per year, in full. For example 450000.';
  if (currency !== 'INR') return `${n.toLocaleString('en')} ${currency} per year`;
  const lakhs = `${Math.round(n / 1000) / 100} LPA`;
  return n < 10000 ? `That is ${n} rupees per year. Enter the full amount, such as 450000 for 4.5 LPA.` : `₹${n.toLocaleString('en-IN')} per year, or ${lakhs}`;
}

export function ProfilePage({ data, update }: PageProps) {
  const p = data.profile;
  const patch = <K extends keyof Profile>(group: K, change: Partial<Profile[K]>) =>
    update('profile', (current) => ({ ...current, [group]: { ...current[group], ...change } }));
  /** Bind one text value of a profile group to an input. */
  const bind = <K extends 'personal' | 'professional' | 'compensation' | 'preferences' | 'links'>(group: K, key: keyof Profile[K]) => ({
    value: p[group][key] as string,
    onChange: (value: string) => patch(group, { [key]: value } as Partial<Profile[K]>),
  });
  const bindList = <K extends 'professional' | 'preferences'>(group: K, key: keyof Profile[K]) => ({
    value: p[group][key] as string[],
    onChange: (value: string[]) => patch(group, { [key]: value } as Partial<Profile[K]>),
  });
  const editList = <K extends 'education' | 'experience'>(group: K, id: string, change: Partial<Profile[K][number]>) =>
    update('profile', (current) => ({ ...current, [group]: (current[group] as { id: string }[]).map((e) => (e.id === id ? { ...e, ...change } : e)) }));
  const remove = (group: 'education' | 'experience', id: string) =>
    update('profile', (current) => ({ ...current, [group]: (current[group] as { id: string }[]).filter((e) => e.id !== id) }));

  useEffect(() => {
    const jump = () => { const id = location.hash.split('/')[1]; if (id) document.getElementById(`section-${id}`)?.scrollIntoView(); };
    jump();
    addEventListener('hashchange', jump);
    return () => removeEventListener('hashchange', jump);
  }, []);

  return (
    <>
      <PageTitle title="Profile">Changes save as you type, on this computer only. Leave anything blank that you would rather answer yourself.</PageTitle>
      <nav aria-label="Profile sections" className="sticky top-0 z-10 -mx-2 mb-5 flex gap-1 overflow-x-auto bg-canvas/95 px-2 py-2 backdrop-blur">
        {SECTIONS.map(([id, name]) => <a key={id} href={`#profile/${id}`} className="shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium text-soft hover:bg-sunken hover:text-ink">{name}</a>)}
      </nav>

      <div className="space-y-5">
        <Section id="personal" title="Personal">
          <Grid>
            <TextField label="First name" {...bind('personal', 'firstName')} />
            <TextField label="Last name" {...bind('personal', 'lastName')} />
            <TextField label="Middle name" {...bind('personal', 'middleName')} />
            <TextField label="Preferred name" {...bind('personal', 'preferredName')} hint="Your first name is used if this is blank." />
            <TextField label="Email" type="email" {...bind('personal', 'email')} />
            <div className="grid grid-cols-[92px_1fr] gap-3">
              <TextField label="Code" placeholder="+91" {...bind('personal', 'phoneCountryCode')} />
              <TextField label="Phone" type="tel" {...bind('personal', 'phone')} hint="Without the country code." />
            </div>
            <TextField label="Address" className="sm:col-span-2" {...bind('personal', 'address')} />
            <TextField label="City or town" {...bind('personal', 'city')} />
            <TextField label="District" {...bind('personal', 'district')} />
            <TextField label="State" {...bind('personal', 'state')} />
            <TextField label="Country" {...bind('personal', 'country')} />
            <TextField label="PIN code" inputMode="numeric" {...bind('personal', 'postalCode')} />
            <TextField label="Date of birth" type="date" {...bind('personal', 'dateOfBirth')} />
            <TextField label="Gender" {...bind('personal', 'gender')} hint="Filled only if you add it here." />
            <TextField label="Nationality" {...bind('personal', 'nationality')} />
          </Grid>
        </Section>

        <Section id="work" title="Professional">
          <Grid>
            <TextField label="Current designation" {...bind('professional', 'designation')} />
            <TextField label="Total experience in years" placeholder="2.5+" {...bind('professional', 'totalExperience')} />
            <TextField label="Relevant experience in years" {...bind('professional', 'relevantExperience')} hint="Only used where a form asks for it separately." />
            <TagField label="Languages" placeholder="Tamil, English" {...bindList('professional', 'languages')} />
            <TagField label="Skills and tools" className="sm:col-span-2" {...bindList('professional', 'skills')} hint="Press Enter after each one. Drafts only mention skills listed here." />
          </Grid>
        </Section>

        <Section id="experience" title="Work history" hint="Newest first. Forms with several job entries are filled in this order."
          action={<Button icon={Plus} onClick={() => update('profile', (c) => ({ ...c, experience: [...c.experience, emptyExperience()] }))}>Add job</Button>}>
          {!p.experience.length && <p className="text-soft">No jobs yet. Your current company is taken from here.</p>}
          <div className="divide-y divide-line">
            {p.experience.map((e) => (
              <div key={e.id} className="py-6 first:pt-0 last:pb-0">
                <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">{e.title || e.company ? [e.title, e.company].filter(Boolean).join(', ') : 'New job'}</h3><IconButton icon={Trash2} label={`Remove ${e.company || 'this job'}`} onClick={() => remove('experience', e.id)} /></div>
                <Grid>
                  <TextField label="Company" value={e.company} onChange={(company) => editList('experience', e.id, { company })} />
                  <TextField label="Designation" value={e.title} onChange={(title) => editList('experience', e.id, { title })} />
                  <TextField label="Start" type="month" value={e.startDate} onChange={(startDate) => editList('experience', e.id, { startDate })} />
                  {e.current ? <div /> : <TextField label="End" type="month" value={e.endDate} onChange={(endDate) => editList('experience', e.id, { endDate })} />}
                  <TextField label="Location" value={e.location} onChange={(location) => editList('experience', e.id, { location })} />
                  <label className="flex items-center gap-2 self-end pb-2.5"><input type="checkbox" className="size-4 accent-brand" checked={e.current} onChange={(ev) => editList('experience', e.id, { current: ev.target.checked, endDate: '' })} />I work here now</label>
                  <TextField label="Responsibilities" rows={4} className="sm:col-span-2" value={e.responsibilities} onChange={(responsibilities) => editList('experience', e.id, { responsibilities })} hint="Write in the past or present tense, as you would on your resume. Drafts reuse this text." />
                </Grid>
              </div>
            ))}
          </div>
        </Section>

        <Section id="education" title="Education" hint="Highest or most recent first."
          action={<Button icon={Plus} onClick={() => update('profile', (c) => ({ ...c, education: [...c.education, emptyEducation()] }))}>Add education</Button>}>
          {!p.education.length && <p className="text-soft">No education added yet.</p>}
          <div className="divide-y divide-line">
            {p.education.map((e) => (
              <div key={e.id} className="py-6 first:pt-0 last:pb-0">
                <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">{[e.degree, e.field].filter(Boolean).join(' ') || 'New entry'}</h3><IconButton icon={Trash2} label={`Remove ${e.college || 'this entry'}`} onClick={() => remove('education', e.id)} /></div>
                <Grid>
                  <TextField label="Degree" value={e.degree} onChange={(degree) => editList('education', e.id, { degree })} />
                  <TextField label="Field of study" value={e.field} onChange={(field) => editList('education', e.id, { field })} />
                  <TextField label="College" className="sm:col-span-2" value={e.college} onChange={(college) => editList('education', e.id, { college })} />
                  <TextField label="Start year" inputMode="numeric" value={e.startYear} onChange={(startYear) => editList('education', e.id, { startYear })} />
                  <TextField label="Graduation year" inputMode="numeric" value={e.endYear} onChange={(endYear) => editList('education', e.id, { endYear })} />
                  <TextField label="CGPA or percentage" inputMode="decimal" value={e.cgpa} onChange={(cgpa) => editList('education', e.id, { cgpa })} />
                  <SelectField label="Out of" value={e.cgpaScale} onChange={(cgpaScale) => editList('education', e.id, { cgpaScale })} options={[['10', '10'], ['4', '4'], ['100', '100 (percentage)']]} />
                </Grid>
              </div>
            ))}
          </div>
        </Section>

        <Section id="salary" title="Salary and preferences" hint="Forms that ask in LPA or per month get the converted amount.">
          <Grid>
            <TextField label="Current CTC" inputMode="numeric" {...bind('compensation', 'currentCtc')} hint={amountHint(p.compensation.currentCtc, p.compensation.currency)} />
            <TextField label="Expected CTC" inputMode="numeric" {...bind('compensation', 'expectedCtc')} hint={amountHint(p.compensation.expectedCtc, p.compensation.currency)} />
            <SelectField label="Currency" {...bind('compensation', 'currency')} options={['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'CAD', 'AUD'].map((c) => [c, c])} />
            <TextField label="Notice period in days" inputMode="numeric" {...bind('compensation', 'noticePeriodDays')} hint="Enter 0 if you can join immediately." />
            <TagField label="Preferred locations" {...bindList('preferences', 'preferredLocations')} />
            <TextField label="Preferred work mode" placeholder="Remote, hybrid or on-site" {...bind('preferences', 'workMode')} />
            <SelectField label="Open to relocating" value={p.preferences.openToRelocate} onChange={(v) => patch('preferences', { openToRelocate: v as YesNo })} options={YES_NO} />
            <TextField label="Available from" type="date" {...bind('preferences', 'availableFrom')} />
            <TagField label="Countries you may work in without a visa" {...bindList('preferences', 'workAuthCountries')} hint="Work permission questions about other countries are left to you." />
            <SelectField label="Need visa sponsorship elsewhere" value={p.preferences.needsSponsorship} onChange={(v) => patch('preferences', { needsSponsorship: v as YesNo })} options={YES_NO} />
          </Grid>
        </Section>

        <Section id="links" title="Links">
          <Grid>
            <TextField label="Portfolio" type="url" {...bind('links', 'portfolio')} />
            <TextField label="Behance" type="url" {...bind('links', 'behance')} />
            <TextField label="LinkedIn" type="url" {...bind('links', 'linkedin')} />
            <TextField label="Dribbble" type="url" {...bind('links', 'dribbble')} />
            <TextField label="GitHub" type="url" {...bind('links', 'github')} />
            <TextField label="Resume link" type="url" {...bind('links', 'resume')} hint="A shared link, for Google Forms and others that ask for a URL. Let anyone with the link view it." />
            <TextField label="Other link" type="url" {...bind('links', 'other')} />
          </Grid>
        </Section>

        <Section id="story" title="In your words" hint="Drafted answers use these sentences as you write them, so use the first person and full sentences.">
          <div className="space-y-4">
            <TextField label="Professional summary" rows={3} {...bind('professional', 'summary')} />
            <TextField label="Career goals" rows={3} {...bind('professional', 'careerObjective')} />
            <TextField label="What you look for in your next company" rows={2} {...bind('professional', 'lookingFor')} />
            <TextField label="Why you are changing jobs" rows={2} {...bind('professional', 'reasonForChange')} />
            <TagField label="Strengths" {...bindList('professional', 'strengths')} />
            <TagField label="Achievements" splitOnComma={false} {...bindList('professional', 'achievements')} hint="One per entry, biggest first. Press Enter after each." />
            <TagField label="Certifications" splitOnComma={false} {...bindList('professional', 'certifications')} />
          </div>
        </Section>
      </div>
    </>
  );
}
