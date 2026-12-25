import { useEffect } from 'react';
import { useAppStore } from './store/appStore';
import { useUiStore } from './store/uiStore';
import { TopBar } from './components/navigation/TopBar';
import { NavRail } from './components/navigation/NavRail';
import { Toasts } from './components/common/Toasts';
import { HelpModal } from './components/common/HelpModal';
import { ErrorBoundary } from './modules/designer/DesignerErrorBoundary';
import { DesignerPage } from './modules/designer/DesignerPage';
import { ProofStudioPage } from './proof-studio/ProofStudioPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ConversionLabPage } from './pages/ConversionLabPage';
import { RegexLabPage } from './pages/RegexLabPage';
import { GrammarLabPage } from './pages/GrammarLabPage';
import { PDALabPage } from './pages/PDALabPage';
import { TuringLabPage } from './pages/TuringLabPage';
import { LearningCenterPage } from './pages/LearningCenterPage';
import { ChallengesPage } from './pages/ChallengesPage';

function PageView() {
  const page = useAppStore((s) => s.page);
  switch (page) {
    case 'designer': return <DesignerPage />;
    case 'proof': return <ProofStudioPage />;
    case 'dashboard': return <DashboardPage />;
    case 'projects': return <ProjectsPage />;
    case 'settings': return <SettingsPage />;
    case 'conversions': return <ConversionLabPage />;
    case 'regex': return <RegexLabPage />;
    case 'grammar': return <GrammarLabPage />;
    case 'pda': return <PDALabPage />;
    case 'turing': return <TuringLabPage />;
    case 'learn': return <LearningCenterPage />;
    case 'challenges': return <ChallengesPage />;
    default: return <DashboardPage />;
  }
}

export default function App() {
  const page = useAppStore((s) => s.page);
  const loadLibrary = useAppStore((s) => s.loadLibrary);
  const libraryReady = useAppStore((s) => s.libraryReady);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  // Autosave: wait for a short pause after a change, then write to IndexedDB.
  useEffect(() => {
    let timer: number | undefined;
    const unsubscribe = useAppStore.subscribe((state, previous) => {
      if (state.currentProject === previous.currentProject && state.isDirty === previous.isDirty) return;
      if (!state.isDirty || !state.currentProject) return;
      if (!useUiStore.getState().settings.autosave) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void useAppStore.getState().saveCurrent().catch(() => undefined);
      }, 650);
    });
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  // Global keyboard shortcuts: Ctrl+S, Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (key === 's') {
        e.preventDefault();
        const app = useAppStore.getState();
        if (!app.currentProject) return;
        app.saveCurrent().then(() => useUiStore.getState().pushToast('Project saved locally.', 'success')).catch(() => useUiStore.getState().pushToast('The project could not be saved.', 'error'));
        return;
      }
      if (typing) return;
      if (key === 'z' && !e.shiftKey) {
        if (!useAppStore.getState().currentProject) return;
        e.preventDefault();
        useAppStore.getState().undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if (!useAppStore.getState().currentProject) return;
        e.preventDefault();
        useAppStore.getState().redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app-shell">
      <TopBar />
      <div className="app-body">
        <NavRail />
        <main className="app-main">
          <ErrorBoundary key={page}>
            {libraryReady ? <PageView /> : <div className="empty-state"><p>Loading your local workspace…</p></div>}
          </ErrorBoundary>
        </main>
      </div>
      <Toasts />
      <HelpModal />
    </div>
  );
}
