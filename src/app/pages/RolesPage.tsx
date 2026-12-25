import { Plus, Trash2 } from 'lucide-react';
import { emptyPreset } from '../../core/storage';
import type { RolePreset } from '../../core/types';
import { Button, IconButton, SelectField, TagField, TextField } from '../../ui/components';
import { PageTitle, type PageProps } from '../App';
import { amountHint } from './ProfilePage';

export function RolesPage({ data, update }: PageProps) {
  const { profile, presets, resumes } = data;
  const edit = (id: string, change: Partial<RolePreset>) => update('presets', (list) => list.map((p) => (p.id === id ? { ...p, ...change } : p)));
  return (
    <>
      <PageTitle title="Roles">Use different details for some applications, such as Product Designer or one company. Anything left blank comes from your profile.</PageTitle>
      <Button variant="primary" icon={Plus} onClick={() => update('presets', (list) => [...list, emptyPreset()])}>Add role</Button>
      <ul className="mt-5 space-y-5">
        {presets.map((p) => (
          <li key={p.id} className="rounded-2xl border border-line bg-surface p-6">
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{p.name || 'New role'}</h2><IconButton icon={Trash2} label={`Delete ${p.name || 'this role'}`} onClick={() => update('presets', (list) => list.filter((x) => x.id !== p.id))} /></div>
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              <TextField label="Name" placeholder="Product Designer" value={p.name} onChange={(name) => edit(p.id, { name })} />
              <TagField label="Choose it when the job mentions" placeholder="product designer" value={p.keywords} onChange={(keywords) => edit(p.id, { keywords })} hint="Checked against the job title and company name." />
              <TextField label="Designation" placeholder={profile.professional.designation} value={p.designation} onChange={(designation) => edit(p.id, { designation })} />
              <TextField label="Expected CTC" inputMode="numeric" placeholder={profile.compensation.expectedCtc} value={p.expectedCtc} onChange={(expectedCtc) => edit(p.id, { expectedCtc })} hint={amountHint(p.expectedCtc, profile.compensation.currency)} />
              <TextField label="Notice period in days" inputMode="numeric" placeholder={profile.compensation.noticePeriodDays} value={p.noticePeriodDays} onChange={(noticePeriodDays) => edit(p.id, { noticePeriodDays })} />
              <TagField label="Preferred locations" value={p.preferredLocations} onChange={(preferredLocations) => edit(p.id, { preferredLocations })} />
              <TextField label="Portfolio link" type="url" placeholder={profile.links.portfolio} value={p.portfolio} onChange={(portfolio) => edit(p.id, { portfolio })} />
              <SelectField label="Resume" value={p.resumeId} onChange={(resumeId) => edit(p.id, { resumeId })} options={[['', 'Default resume'], ...resumes.map((r): [string, string] => [r.id, r.label])]} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
