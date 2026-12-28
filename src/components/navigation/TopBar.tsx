import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  CircleHelp,
  Download,
  FileCode2,
  FileJson,
  FolderOpen,
  Image as ImageIcon,
  Palette,
  Redo2,
  Save,
  Settings,
  Undo2,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useUiStore } from '../../store/uiStore';
import { downloadText, safeFilename } from '../../utils/browser';
import { THEMES, useTheme } from '../../theme/themes';

function typeLabel(machineType: string | undefined): string {
  switch (machineType) {
    case 'dfa': return 'DFA';
    case 'nfa': return 'NFA';
    case 'enfa': return 'ε-NFA';
    case 'pda': return 'PDA';
    case 'tm': return 'Turing Machine';
    default: return 'Project';
  }
}

export function TopBar() {
  const page = useAppStore((s) => s.page);
  const setPage = useAppStore((s) => s.setPage);
  const current = useAppStore((s) => s.currentProject);
  const isDirty = useAppStore((s) => s.isDirty);
  const past = useAppStore((s) => s.past);
  const future = useAppStore((s) => s.future);
  const saveCurrent = useAppStore((s) => s.saveCurrent);
  const undo = useAppStore((s) => s.undo);
  const redo = useAppStore((s) => s.redo);
  const importProjectJSON = useAppStore((s) => s.importProjectJSON);
  const exportCurrentJSON = useAppStore((s) => s.exportCurrentJSON);

  const exportDiagram = useUiStore((s) => s.exportDiagram);
  const setHelpOpen = useUiStore((s) => s.setHelpOpen);
  const toast = useUiStore((s) => s.pushToast);

  const { theme, setTheme } = useTheme();
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);

  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setExportOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [exportOpen]);

  useEffect(() => {
    if (!themeOpen) return;
    const onDown = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) setThemeOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setThemeOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [themeOpen]);

  const goCurrent = () => {
    if (!current) {
      setPage('dashboard');
      return;
    }
    if (current.kind === 'automaton') setPage('designer');
    else if (current.kind === 'pda') setPage('pda');
    else setPage('turing');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('The file is too large. Project files must be under 2 MB.');
      const text = await file.text();
      const project = await importProjectJSON(text);
      setPage(project.kind === 'automaton' ? 'designer' : project.kind === 'pda' ? 'pda' : 'turing');
      toast(`Imported “${project.name}”. The file was validated before loading.`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'The project could not be imported.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const saveNow = async () => {
    if (!current) return;
    try {
      await saveCurrent();
      toast('Project saved locally.', 'success');
    } catch {
      toast('The project could not be saved to IndexedDB. Check browser storage permissions.', 'error');
    }
  };

  const exportJson = () => {
    const json = exportCurrentJSON();
    if (!json || !current) return;
    downloadText(`${safeFilename(current.name)}.toclab.json`, json, 'application/json;charset=utf-8');
    setExportOpen(false);
    toast('Project exported as a native JSON project file.', 'success');
  };

  const exportImage = async (format: 'png' | 'svg') => {
    setExportOpen(false);
    if (!exportDiagram) {
      toast('Diagram export is available in the Automata Designer workspace.', 'info');
      return;
    }
    await exportDiagram(format);
  };

  const canExportDiagram = page === 'designer' && current?.kind === 'automaton' && !!exportDiagram;

  return (
    <header className="topbar">
      <button className="brand" onClick={() => setPage('dashboard')} title="TOC LAB — Dashboard" aria-label="TOC LAB home">
        <span className="brand-mark">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="5.5" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.8" />
            <circle cx="18.5" cy="6" r="2.6" stroke="currentColor" strokeWidth="1.8" />
            <circle cx="18.5" cy="18" r="2.6" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8 11.2 16 6.7M8 12.8l8 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </span>
        <span className="brand-name">TOC<span> LAB</span></span>
      </button>

      <div className="topbar-project">
        {current ? (
          <>
            <button className="project-name-btn" onClick={goCurrent} title={`Open “${current.name}” in its workspace`}>{current.name}</button>
            <span className="badge blue">{typeLabel(current.machineType)}</span>
            <span className="save-state" title={isDirty ? 'Changes are saved automatically after a short pause' : 'All changes are stored locally in IndexedDB'}>
              <span className={`save-dot ${isDirty ? 'dirty' : ''}`} />
              {isDirty ? 'Saving…' : 'Saved'}
            </span>
          </>
        ) : (
          <span className="small muted" style={{ paddingLeft: 6 }}>No project open</span>
        )}
      </div>

      <div className="topbar-spacer" />

      <div className="topbar-actions">
        <button className="icon-btn" onClick={() => setPage('projects')} title="My Projects" aria-label="My Projects"><FolderOpen size={16} /></button>
        <div className="toolbar-sep" />
        <button className="icon-btn" onClick={undo} disabled={!current || past.length === 0} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={16} /></button>
        <button className="icon-btn" onClick={redo} disabled={!current || future.length === 0} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><Redo2 size={16} /></button>
        <div className="toolbar-sep" />
        <button className="icon-btn" onClick={() => fileRef.current?.click()} title="Import a project JSON file" aria-label="Import project"><Upload size={16} /></button>
        <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(e) => void handleImport(e.target.files?.[0])} aria-label="Choose project file to import" />

        <div style={{ position: 'relative' }} ref={menuRef}>
          <button className={`btn btn-sm ${exportOpen ? 'btn-primary' : ''}`} onClick={() => setExportOpen((v) => !v)} disabled={!current} title="Export project or diagram" aria-haspopup="menu" aria-expanded={exportOpen}>
            <Download size={14} /> <span className="hide-sm">Export</span> <ChevronDown size={12} />
          </button>
          {exportOpen ? (
            <div className="export-menu" role="menu">
              <div className="export-menu-label">Project</div>
              <button className="export-item" role="menuitem" onClick={exportJson}><FileJson size={15} /><div><strong>Native project JSON</strong><span>Complete machine, settings and metadata</span></div></button>
              <div className="export-menu-label">Diagram {canExportDiagram ? '' : '(open an automaton in Designer)'}</div>
              <button className="export-item" role="menuitem" disabled={!canExportDiagram} onClick={() => void exportImage('png')}><ImageIcon size={15} /><div><strong>PNG image</strong><span>Rendered from the current canvas</span></div></button>
              <button className="export-item" role="menuitem" disabled={!canExportDiagram} onClick={() => void exportImage('svg')}><FileCode2 size={15} /><div><strong>SVG vector</strong><span>Scalable diagram for documents</span></div></button>
              <div className="export-menu-note">Execution reports (HTML / PDF) are exported from Proof Studio.</div>
            </div>
          ) : null}
        </div>

        <button className="icon-btn" onClick={() => void saveNow()} disabled={!current} title="Save project (Ctrl+S)" aria-label="Save project"><Save size={16} /></button>
        <div className="toolbar-sep" />
        <div style={{ position: 'relative' }} ref={themeMenuRef}>
          <button className={`icon-btn ${themeOpen ? 'active' : ''}`} onClick={() => setThemeOpen((v) => !v)} title={`Colour theme — ${theme.name}`} aria-label="Choose colour theme" aria-haspopup="menu" aria-expanded={themeOpen}>
            <Palette size={16} />
          </button>
          {themeOpen ? (
            <div className="theme-menu" role="menu" aria-label="Colour themes">
              <div className="theme-menu-title">Colour theme</div>
              {THEMES.map((t) => {
                const selected = theme.id === t.id;
                return (
                  <button
                    key={t.id}
                    className={`theme-item ${selected ? 'active' : ''}`}
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => { setTheme(t.id); setThemeOpen(false); }}
                  >
                    <span className="theme-swatch" aria-hidden="true">
                      <span style={{ background: t.swatch[0] }} />
                      <span style={{ background: t.swatch[1] }} />
                      <span style={{ background: t.swatch[2] }} />
                      <span style={{ background: t.swatch[3] }} />
                    </span>
                    <span className="theme-item-text">
                      <strong>{t.name}</strong>
                      <small>{t.tagline}</small>
                    </span>
                    {selected ? <Check size={15} className="theme-check" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        <button className="icon-btn" onClick={() => setHelpOpen(true)} title="Help, shortcuts and documentation" aria-label="Help"><CircleHelp size={16} /></button>
        <button className={`icon-btn ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')} title="Settings" aria-label="Settings"><Settings size={16} /></button>
      </div>
    </header>
  );
}
