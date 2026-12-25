import { useMemo, useState } from 'react';
import {
  Binary,
  CircleDot,
  Copy,
  Cpu,
  FileJson,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Workflow,
} from 'lucide-react';
import type { PageId, Project } from '../types';
import { useAppStore } from '../store/appStore';
import { useUiStore } from '../store/uiStore';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { MACHINE_LABELS } from '../data/samples';
import { downloadText, safeFilename } from '../utils/browser';

function projectTarget(p: Project): PageId {
  return p.kind === 'automaton' ? 'designer' : p.kind === 'pda' ? 'pda' : 'turing';
}

function tone(p: Project): string {
  return p.kind === 'pda' ? 'purple' : p.kind === 'tm' ? 'green' : '';
}

export function ProjectsPage() {
  const projects = useAppStore((s) => s.projects);
  const current = useAppStore((s) => s.currentProject);
  const setPage = useAppStore((s) => s.setPage);
  const openProject = useAppStore((s) => s.openProject);
  const deleteProject = useAppStore((s) => s.deleteProject);
  const duplicateProject = useAppStore((s) => s.duplicateProject);
  const renameProject = useAppStore((s) => s.renameProject);
  const createAutomatonProject = useAppStore((s) => s.createAutomatonProject);
  const createProject = useAppStore((s) => s.createProject);
  const exportCurrentJSON = useAppStore((s) => s.exportCurrentJSON);
  const pushToast = useUiStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | 'automaton' | 'pda' | 'tm'>('all');
  const [toDelete, setToDelete] = useState<Project | null>(null);
  const [toRename, setToRename] = useState<Project | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => (kind === 'all' || p.kind === kind) && (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)));
  }, [projects, query, kind]);

  const open = async (p: Project) => {
    const ok = await openProject(p.id);
    if (ok) setPage(projectTarget(p));
  };

  const exportOne = async (p: Project) => {
    if (current?.id === p.id) {
      const json = exportCurrentJSON();
      if (json) downloadText(`${safeFilename(p.name)}.toclab.json`, json, 'application/json;charset=utf-8');
      pushToast('Project exported as a native JSON project file.', 'success');
      return;
    }
    const blob = JSON.stringify({ ...p, exportedBy: 'TOC LAB', schemaVersion: 1, exportedAt: new Date().toISOString() }, null, 2);
    downloadText(`${safeFilename(p.name)}.toclab.json`, blob, 'application/json;charset=utf-8');
    pushToast('Project exported as a native JSON project file.', 'success');
  };

  const newMachine = async (type: 'dfa' | 'nfa' | 'enfa') => {
    await createAutomatonProject(type, 'blank');
    setPage('designer');
  };

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><FolderOpen size={12} /> Local library</div>
            <h1 className="section-title">My Projects</h1>
            <p className="section-sub">Automata, pushdown automata and Turing machines, saved in this browser with IndexedDB.</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-sm btn-primary" onClick={() => void newMachine('dfa')}><Plus size={14} /> New DFA</button>
            <button className="btn btn-sm" onClick={() => void newMachine('nfa')}>New NFA</button>
            <button className="btn btn-sm" onClick={() => void newMachine('enfa')}>New ε-NFA</button>
            <button className="btn btn-sm" onClick={() => { void createProject({ kind: 'pda', machineType: 'pda', name: 'Untitled PDA' }).then(() => setPage('pda')); }}><Binary size={14} /> New PDA</button>
            <button className="btn btn-sm" onClick={() => { void createProject({ kind: 'tm', machineType: 'tm', name: 'Untitled TM' }).then(() => setPage('turing')); }}><Cpu size={14} /> New TM</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 9, color: 'var(--dim)' }} />
            <input className="field" style={{ paddingLeft: 32 }} placeholder="Search projects…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search projects" />
          </div>
          <div className="tabs">
            {(['all', 'automaton', 'pda', 'tm'] as const).map((k) => (
              <button key={k} className={`tab ${kind === k ? 'active' : ''}`} onClick={() => setKind(k)}>{k === 'all' ? 'All' : k === 'automaton' ? 'Automata' : k === 'pda' ? 'PDA' : 'Turing machines'}</button>
            ))}
          </div>
          <span className="small muted">{filtered.length} of {projects.length} projects</span>
        </div>

        {filtered.length === 0 ? (
          <div className="panel"><EmptyState icon={FolderOpen} title="No projects match">Change the filter or create a new machine.</EmptyState></div>
        ) : (
          <div className="projects-grid">
            {filtered.map((p) => (
              <div key={p.id} className={`project-card ${current?.id === p.id ? 'open' : ''}`}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <div className={`project-glyph ${tone(p)}`}>
                    {p.kind === 'pda' ? <Binary size={16} /> : p.kind === 'tm' ? <Cpu size={16} /> : p.machineType === 'dfa' ? <CircleDot size={16} /> : <Workflow size={16} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="strong" style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    <div className="tiny dim">{MACHINE_LABELS[p.machineType] ?? 'Machine'} · edited {new Date(p.updatedAt).toLocaleString()}</div>
                  </div>
                  {p.sample ? <span className="badge">sample</span> : null}
                </div>
                <p className="small muted" style={{ flex: 1 }}>{p.description || 'No description.'}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  <button className="btn btn-sm btn-primary" onClick={() => void open(p)}>Open</button>
                  <button className="icon-btn sm" title="Duplicate" aria-label="Duplicate project" onClick={() => { void duplicateProject(p.id).then((c) => { if (c) pushToast(`Duplicated as “${c.name}”.`, 'success'); }); }}><Copy size={14} /></button>
                  <button className="icon-btn sm" title="Rename" aria-label="Rename project" onClick={() => { setToRename(p); setRenameValue(p.name); }}><Pencil size={14} /></button>
                  <button className="icon-btn sm" title="Export JSON" aria-label="Export project JSON" onClick={() => void exportOne(p)}><FileJson size={14} /></button>
                  <div style={{ flex: 1 }} />
                  <span className="badge blue">{p.kind === 'automaton' ? (p.machineType === 'enfa' ? 'ε-NFA' : p.machineType.toUpperCase()) : p.kind === 'pda' ? 'PDA' : 'TM'}</span>
                  <button className="icon-btn sm danger" title="Delete" aria-label="Delete project" onClick={() => setToDelete(p)}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={!!toDelete}
        title="Delete project"
        onClose={() => setToDelete(null)}
        footer={
          <>
            <button className="btn" onClick={() => setToDelete(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => { if (toDelete) { const name = toDelete.name; void deleteProject(toDelete.id).then(() => pushToast(`Deleted “${name}”.`, 'info')); setToDelete(null); } }}>Delete project</button>
          </>
        }
      >
        <p style={{ margin: 0 }}>Delete <strong>{toDelete?.name}</strong>? This removes it from this browser. The action cannot be undone.</p>
      </Modal>

      <Modal
        open={!!toRename}
        title="Rename project"
        onClose={() => setToRename(null)}
        footer={
          <>
            <button className="btn" onClick={() => setToRename(null)}>Cancel</button>
            <button className="btn btn-primary" onClick={() => { if (toRename && renameValue.trim()) { void renameProject(toRename.id, renameValue).then(() => pushToast('Project renamed.', 'success')); setToRename(null); } }}>Save name</button>
          </>
        }
      >
        <label className="label" htmlFor="rename-project">Project name</label>
        <input id="rename-project" className="field" value={renameValue} maxLength={120} onChange={(e) => setRenameValue(e.target.value)} autoFocus />
      </Modal>
    </div>
  );
}
