import {
  ArrowLeftRight,
  Binary,
  Cpu,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  ListTree,
  Regex,
  Settings,
  Sparkles,
  Trophy,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { PageId } from '../../types';
import { useAppStore } from '../../store/appStore';

interface NavEntry {
  page: PageId;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
}

const WORKSPACE: NavEntry[] = [
  { page: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { page: 'designer', label: 'Automata Designer', icon: Workflow },
  { page: 'proof', label: 'Proof Studio', icon: Sparkles },
  { page: 'learn', label: 'Learning Center', icon: GraduationCap },
  { page: 'challenges', label: 'Challenges', icon: Trophy },
];

const LABS: NavEntry[] = [
  { page: 'conversions', label: 'Conversion Lab', shortLabel: 'Conversions', icon: ArrowLeftRight },
  { page: 'regex', label: 'Regular Expressions', shortLabel: 'Regex', icon: Regex },
  { page: 'grammar', label: 'Grammar Lab', icon: ListTree },
  { page: 'pda', label: 'Pushdown Automata Lab', shortLabel: 'PDA Lab', icon: Binary },
  { page: 'turing', label: 'Turing Machine Lab', shortLabel: 'Turing Lab', icon: Cpu },
];

const LIBRARY: NavEntry[] = [
  { page: 'projects', label: 'My Projects', icon: FolderOpen },
  { page: 'settings', label: 'Settings', icon: Settings },
];

function NavButton({ entry, active, onClick }: { entry: NavEntry; active: boolean; onClick: () => void }) {
  const Icon = entry.icon;
  return (
    <button className={`nav-item ${active ? 'active' : ''}`} onClick={onClick} aria-label={entry.label} aria-current={active ? 'page' : undefined}>
      <Icon size={18} strokeWidth={1.8} />
      <span className="nav-label">{entry.shortLabel ?? entry.label}</span>
      <span className="tip">{entry.label}</span>
    </button>
  );
}

function NavGroup({ title, entries, page, setPage }: { title: string; entries: NavEntry[]; page: PageId; setPage: (p: PageId) => void }) {
  return (
    <div className="nav-group">
      <div className="nav-group-title">{title}</div>
      {entries.map((e) => <NavButton key={e.page} entry={e} active={page === e.page} onClick={() => setPage(e.page)} />)}
    </div>
  );
}

export function NavRail() {
  const page = useAppStore((s) => s.page);
  const setPage = useAppStore((s) => s.setPage);
  return (
    <nav className="nav-rail" aria-label="Main navigation">
      <NavGroup title="Workspace" entries={WORKSPACE} page={page} setPage={setPage} />
      <NavGroup title="Lab tools" entries={LABS} page={page} setPage={setPage} />
      <NavGroup title="Library" entries={LIBRARY} page={page} setPage={setPage} />
    </nav>
  );
}
