import { FileText, LayoutDashboard, MessageSquareText, Settings2, SlidersHorizontal, UserRound, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import type { AppData } from '../core/types';
import { useAppData, type Update } from '../core/useAppData';
import { Logo, Notice, cx } from '../ui/components';
import { AnswersPage } from './pages/AnswersPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResumesPage } from './pages/ResumesPage';
import { RolesPage } from './pages/RolesPage';
import { SettingsPage } from './pages/SettingsPage';

export interface PageProps { data: AppData; update: Update }

const PAGES: { id: string; name: string; icon: LucideIcon; view: ComponentType<PageProps> }[] = [
  { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard, view: DashboardPage },
  { id: 'profile', name: 'Profile', icon: UserRound, view: ProfilePage },
  { id: 'resumes', name: 'Resumes', icon: FileText, view: ResumesPage },
  { id: 'answers', name: 'Answers', icon: MessageSquareText, view: AnswersPage },
  { id: 'roles', name: 'Roles', icon: SlidersHorizontal, view: RolesPage },
  { id: 'settings', name: 'Settings', icon: Settings2, view: SettingsPage },
];

const currentPage = () => location.hash.slice(1).split('/')[0];

export function App() {
  const { data, update, error } = useAppData();
  const [id, setId] = useState(currentPage);
  useEffect(() => {
    const onHash = () => { setId(currentPage()); window.scrollTo(0, 0); };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const page = PAGES.find((p) => p.id === id) ?? PAGES[0];
  useEffect(() => { document.title = `${page.name} | SmartApply`; }, [page]);
  const View = page.view;

  return (
    <div className="min-h-screen md:grid md:grid-cols-[220px_1fr]">
      <aside className="border-b border-line bg-surface md:sticky md:top-0 md:h-screen md:border-r md:border-b-0">
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-4 text-lg font-bold tracking-tight"><Logo size={28} />SmartApply</div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">
          {PAGES.map(({ id: pageId, name, icon: Icon }) => (
            <a key={pageId} href={`#${pageId}`} aria-current={pageId === page.id ? 'page' : undefined}
              className={cx('flex shrink-0 items-center gap-2.5 rounded-full px-3.5 py-2 font-semibold transition-colors', pageId === page.id ? 'bg-ink text-on-brand' : 'text-soft hover:bg-sunken hover:text-ink')}>
              <Icon size={17} aria-hidden />{name}
            </a>
          ))}
        </nav>
      </aside>
      <main className="mx-auto w-full max-w-4xl px-5 py-8 md:px-10 md:py-10">
        {error && <Notice className="mb-6">{error}</Notice>}
        {data ? <View data={data} update={update} /> : !error && <p role="status" className="text-soft">Loading your profile…</p>}
      </main>
    </div>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-7">
      <h1 className="text-[34px] leading-tight font-bold">{title}</h1>
      {children && <p className="mt-1.5 max-w-prose text-soft">{children}</p>}
    </div>
  );
}
