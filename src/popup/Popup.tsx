import { ArrowRight, LayoutDashboard, PanelRightOpen, RefreshCw } from 'lucide-react';
import { profileCompletion } from '../core/profile';
import type { AppData } from '../core/types';
import { useAppData, type Update } from '../core/useAppData';
import { askForAccess } from '../session/page';
import { usePage } from '../session/usePage';
import { Button, IconButton, Logo, Meter, Notice, control, cx } from '../ui/components';
import { FieldStrip } from './FieldStrip';
import { JobDetails } from './JobDetails';
import { ReviewList, stateOf } from './ReviewList';

const inPanel = new URLSearchParams(location.search).get('view') === 'panel';
const openApp = (page: string) => {
  void chrome.tabs.create({ url: chrome.runtime.getURL(`app.html#${page}`) });
  if (!inPanel) window.close();
};

export function Popup() {
  const { data, update, error } = useAppData();
  if (!data) return <p role="status" className="p-5 text-soft">{error || 'Loading your profile…'}</p>;
  return <Main data={data} update={update} error={error} />;
}

function Main({ data, update, error }: { data: AppData; update: Update; error: string }) {
  const page = usePage(data);
  const { scan, busy, plan, failures } = page;
  const completion = profileCompletion(data.profile);
  const states = plan.map((item) => stateOf(item, failures));
  const count = (state: string) => states.filter((s) => s === state).length;
  const ready = count('ready');
  const filled = count('filled');
  const todo = count('attention') + count('draft') + count('suggested');

  const openPanel = async () => {
    if (scan?.state !== 'ok') return;
    await chrome.sidePanel.open({ tabId: scan.tabId });
    window.close();
  };

  return (
    <div className={`flex flex-col ${inPanel ? 'h-screen' : 'h-[600px]'}`}>
      <header className="flex items-center gap-2 bg-sunken px-4 pt-3 pb-1">
        <Logo />
        <span className="flex-1 text-base font-bold tracking-tight">SmartApply</span>
        <IconButton icon={RefreshCw} label="Scan this page again" onClick={() => void page.rescan()} disabled={!!busy} className={busy === 'scan' ? '[&_svg]:animate-spin' : ''} />
        {!inPanel && <IconButton icon={PanelRightOpen} label="Keep open beside the page" onClick={() => void openPanel()} disabled={scan?.state !== 'ok'} />}
        <IconButton icon={LayoutDashboard} label="Open dashboard" onClick={() => openApp('dashboard')} />
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {error && <Notice className="mb-3">{error}</Notice>}
        {!scan ? <p role="status" className="py-10 text-center text-soft">Looking for application questions…</p>
          : scan.state === 'unavailable' ? <Unavailable reason={scan.reason} />
          : (
            <>
              <div className="scalloped relative -mx-4 mb-8 bg-sunken px-4 pt-2 pb-2 [--scallop-count:9] [--scallop:var(--color-sunken)]">
              <JobDetails key={`${scan.host}|${page.job.title}|${page.job.company}`} job={page.job} host={scan.host} onChange={page.editJob} />
              {scan.blockedOrigins.length > 0 && <EmbeddedForm origins={scan.blockedOrigins} onGranted={() => void page.rescan()} />}
              {plan.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="font-medium">No application questions on this page</p>
                  <p className="mx-auto mt-1 max-w-64 text-[13px] text-soft">Open the application form itself, then scan again. If it opens in a new step, SmartApply picks it up by itself.</p>
                </div>
              ) : (
                  <section aria-label="Autofill" className="mt-3">
                    <div className="flex items-baseline justify-between">
                      <h1 className="text-xl font-bold">{plan.length} {plan.length === 1 ? 'question' : 'questions'} found</h1>
                      <p className="text-[13px] text-soft">{filled > 0 ? `${filled} filled` : ''}{filled > 0 && todo > 0 ? ', ' : ''}{todo > 0 ? `${todo} for you` : ''}</p>
                    </div>
                    <FieldStrip plan={plan} states={states} onPick={page.reveal} />
                    <Pickers data={data} page={page} />
                    <Button variant="primary" size="lg" className="group mt-3.5 !h-12 w-full !pr-1.5 !pl-5 disabled:bg-brand-deep" disabled={!ready || !!busy} onClick={() => void page.fillReady()}>
                      <span className="flex-1 text-left">{busy === 'fill' ? 'Filling…' : ready ? `Autofill ${ready} ${ready === 1 ? 'field' : 'fields'}` : filled ? 'Nothing left to autofill' : 'Nothing to autofill yet'}</span>
                      <span className="grid size-9 place-items-center rounded-full bg-surface text-ink transition-transform group-enabled:group-hover:translate-x-0.5"><ArrowRight size={17} aria-hidden /></span>
                    </Button>
                    <p className="mt-2.5 text-center text-xs text-soft">You check and submit. SmartApply never does.</p>
                  </section>
              )}
              </div>
              {plan.length > 0 && <ReviewList page={page} data={data} update={update} />}
            </>
          )}
      </main>

      <footer className="border-t border-line bg-surface px-4 pt-3 pb-2">
        <button type="button" onClick={() => openApp('profile')} className="block w-full text-left">
          <span className="mb-1.5 flex justify-between text-xs"><span className="text-soft">Profile completion</span><span className="font-medium tabular-nums">{completion.percent}%</span></span>
          <Meter percent={completion.percent} label="Profile completion" />
        </button>
        <nav aria-label="SmartApply pages" className="mt-1.5 -mx-2 flex justify-between">
          {[['profile', 'Profile'], ['resumes', 'Resumes'], ['answers', 'Answers'], ['roles', 'Roles'], ['settings', 'Settings']].map(([id, name]) => (
            <Button key={id} variant="quiet" size="sm" className="!px-2" onClick={() => openApp(id)}>{name}</Button>
          ))}
        </nav>
      </footer>
    </div>
  );
}

function Pickers({ data, page }: { data: AppData; page: ReturnType<typeof usePage> }) {
  if (!data.presets.length && data.resumes.length < 2) return null;
  const select = cx(control, 'h-8 !px-2 text-[13px]');
  return (
    <div className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-[13px]">
      {data.presets.length > 0 && (
        <>
          <label htmlFor="preset" className="text-soft">Role</label>
          <select id="preset" className={select} value={page.preset?.id ?? 'none'} onChange={(e) => page.choose({ presetId: e.target.value })}>
            <option value="none">Profile values</option>
            {data.presets.map((p) => <option key={p.id} value={p.id}>{p.name || 'Untitled role'}</option>)}
          </select>
        </>
      )}
      {data.resumes.length > 1 && (
        <>
          <label htmlFor="resume" className="text-soft">Resume</label>
          <select id="resume" className={select} value={page.resume?.id ?? ''} onChange={(e) => page.choose({ resumeId: e.target.value })}>
            {data.resumes.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </>
      )}
    </div>
  );
}

function EmbeddedForm({ origins, onGranted }: { origins: string[]; onGranted: () => void }) {
  const names = origins.map((o) => new URL(o).host).join(', ');
  return (
    <Notice className="mt-3">
      <p>Part of this page comes from <strong className="break-all">{names}</strong>. If the form is in there, SmartApply needs your permission to read it.</p>
      <Button size="sm" className="mt-2" onClick={() => void askForAccess(origins).then((ok) => ok && onGranted())}>Allow on this site</Button>
    </Notice>
  );
}

function Unavailable({ reason }: { reason: 'internal' | 'permission' }) {
  return (
    <div className="px-2 py-10 text-center">
      <p className="font-medium">{reason === 'internal' ? 'Open a job application to begin' : 'SmartApply is not active on this page'}</p>
      <p className="mx-auto mt-1 max-w-64 text-[13px] text-soft">
        {reason === 'internal' ? 'Chrome does not let extensions work on its own pages or the Web Store.' : 'Click the SmartApply icon in the toolbar while you are on this page. It can only see pages where you do that.'}
      </p>
    </div>
  );
}
