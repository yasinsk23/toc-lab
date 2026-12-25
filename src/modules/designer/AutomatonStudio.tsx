import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CircleDot,
  FileCode2,
  GitBranch,
  Image as ImageIcon,
  Magnet,
  Maximize,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import type { PageId } from '../../types';
import { hasErrors, pairKey, validateAutomaton } from '../../engine/automata';
import { useAppStore } from '../../store/appStore';
import { useUiStore } from '../../store/uiStore';
import { uid } from '../../data/samples';
import { AutomatonCanvas } from '../../components/workspace/AutomatonCanvas';
import { Inspector } from '../../components/workspace/Inspector';
import { SimulationConsole } from '../../components/simulation/SimulationConsole';
import { EmptyState } from '../../components/common/EmptyState';
import { AddTransitionDialog } from './AddTransitionDialog';

function nextStateName(names: Set<string>, base = 'q'): string {
  let i = 0;
  while (names.has(`${base}${i}`)) i += 1;
  return `${base}${i}`;
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function AutomatonStudio({ showLibraryToggle = false }: { showLibraryToggle?: boolean }) {
  const current = useAppStore((s) => s.currentProject);
  const updateCurrent = useAppStore((s) => s.updateCurrent);
  const checkpoint = useAppStore((s) => s.checkpoint);
  const undo = useAppStore((s) => s.undo);
  const redo = useAppStore((s) => s.redo);
  const past = useAppStore((s) => s.past);
  const future = useAppStore((s) => s.future);
  const setPage = useAppStore((s) => s.setPage);
  const createAutomatonProject = useAppStore((s) => s.createAutomatonProject);

  const libraryOpen = useUiStore((s) => s.libraryOpen);
  const inspectorOpen = useUiStore((s) => s.inspectorOpen);
  const gridSnap = useUiStore((s) => s.settings.gridSnap);
  const toggleLibrary = useUiStore((s) => s.toggleLibrary);
  const toggleInspector = useUiStore((s) => s.toggleInspector);
  const setSetting = useUiStore((s) => s.setSetting);
  const openTransitionDialog = useUiStore((s) => s.openTransitionDialog);
  const exportDiagram = useUiStore((s) => s.exportDiagram);
  const fitCanvas = useUiStore((s) => s.fitCanvas);
  const pushToast = useUiStore((s) => s.pushToast);

  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedEdgeKeys, setSelectedEdgeKeys] = useState<string[]>([]);

  const project = current && current.kind === 'automaton' ? current : null;
  const machine = project?.automaton;
  const type = project?.machineType === 'nfa' || project?.machineType === 'enfa' ? project.machineType : 'dfa';
  const projectId = project?.id;

  useEffect(() => {
    setSelectedNodeIds([]);
    setSelectedEdgeKeys([]);
  }, [projectId]);

  // Drop selection entries that no longer exist after undo, redo or deletion.
  useEffect(() => {
    if (!machine) return;
    setSelectedNodeIds((prev) => {
      const next = prev.filter((id) => machine.states.some((s) => s.id === id));
      return next.length === prev.length ? prev : next;
    });
    setSelectedEdgeKeys((prev) => {
      const next = prev.filter((key) => machine.transitions.some((t) => pairKey(t.source, t.target) === key));
      return next.length === prev.length ? prev : next;
    });
  }, [machine]);

  const handleSelectionChange = useCallback((nodeIds: string[], edgeKeys: string[]) => {
    setSelectedNodeIds((prev) => (sameList(prev, nodeIds) ? prev : nodeIds));
    setSelectedEdgeKeys((prev) => (sameList(prev, edgeKeys) ? prev : edgeKeys));
  }, []);

  const addStateAt = useCallback(
    (x: number, y: number) => {
      const latest = useAppStore.getState().currentProject;
      const latestMachine = latest?.kind === 'automaton' ? latest.automaton : undefined;
      if (!latest || !latestMachine) return;
      const id = uid('q');
      const name = nextStateName(new Set(latestMachine.states.map((s) => s.name)));
      const makeInitial = !latestMachine.states.some((s) => s.isInitial);
      updateCurrent((draft) => {
        if (!draft.automaton) return;
        draft.automaton.states.push({ id, name, x, y, isInitial: makeInitial, isAccepting: false });
      });
      setSelectedNodeIds([id]);
      setSelectedEdgeKeys([]);
    },
    [updateCurrent],
  );

  const addStateFromToolbar = useCallback(() => {
    if (!machine) return;
    const n = machine.states.length;
    addStateAt(110 + (n % 4) * 140, 90 + Math.floor(n / 4) * 120);
  }, [machine, addStateAt]);

  const handleNodesMove = useCallback(
    (updates: { id: string; x: number; y: number }[]) => {
      const latest = useAppStore.getState().currentProject;
      const latestMachine = latest?.kind === 'automaton' ? latest.automaton : undefined;
      if (!latestMachine) return;
      const changed = updates.filter((u) => {
        const s = latestMachine.states.find((x) => x.id === u.id);
        if (!s) return false;
        return Math.abs(s.x - u.x) > 0.01 || Math.abs(s.y - u.y) > 0.01;
      });
      if (changed.length === 0) return;
      updateCurrent((draft) => {
        if (!draft.automaton) return;
        for (const u of changed) {
          const s = draft.automaton.states.find((x) => x.id === u.id);
          if (s) {
            s.x = gridSnap ? Math.round(u.x / 20) * 20 : u.x;
            s.y = gridSnap ? Math.round(u.y / 20) * 20 : u.y;
          }
        }
      }, { history: false });
    },
    [gridSnap, updateCurrent],
  );

  const handleConnectNodes = useCallback(
    (source: string, target: string) => {
      openTransitionDialog(source, target);
    },
    [openTransitionDialog],
  );

  const handleSelectEdge = useCallback((key: string | null) => {
    if (!key) {
      setSelectedEdgeKeys([]);
      return;
    }
    setSelectedNodeIds([]);
    setSelectedEdgeKeys([key]);
  }, []);

  const deleteSelection = useCallback(() => {
    if (selectedNodeIds.length === 0 && selectedEdgeKeys.length === 0) return;
    const nodeCount = selectedNodeIds.length;
    const edgeCount = selectedEdgeKeys.length;
    updateCurrent((draft) => {
      if (!draft.automaton) return;
      const ids = new Set(selectedNodeIds);
      const keys = new Set(selectedEdgeKeys);
      draft.automaton.states = draft.automaton.states.filter((s) => !ids.has(s.id));
      draft.automaton.transitions = draft.automaton.transitions.filter(
        (t) => !ids.has(t.source) && !ids.has(t.target) && !keys.has(pairKey(t.source, t.target)),
      );
    });
    setSelectedNodeIds([]);
    setSelectedEdgeKeys([]);
    pushToast(`${nodeCount ? `${nodeCount} state${nodeCount === 1 ? '' : 's'}` : ''}${nodeCount && edgeCount ? ' and ' : ''}${edgeCount ? `${edgeCount} edge${edgeCount === 1 ? '' : 's'}` : ''} deleted.`, 'info');
  }, [selectedNodeIds, selectedEdgeKeys, updateCurrent, pushToast]);

  // Keyboard shortcuts owned by the workspace: Delete / Backspace, F to fit, Esc to clear.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (!useAppStore.getState().currentProject || useAppStore.getState().currentProject?.kind !== 'automaton') return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeIds.length === 0 && selectedEdgeKeys.length === 0) return;
        e.preventDefault();
        deleteSelection();
      } else if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        useUiStore.getState().fitCanvas?.();
      } else if (e.key === 'Escape') {
        setSelectedNodeIds([]);
        setSelectedEdgeKeys([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNodeIds, selectedEdgeKeys, deleteSelection]);

  const handleCanvasError = useCallback((message: string) => pushToast(message, 'error'), [pushToast]);

  const fitKey = useMemo(() => (machine ? `${projectId}:${machine.states.map((s) => s.id).join(',')}` : 'none'), [machine, projectId]);

  if (!project || !machine) {
    const quick = (typeArg: 'dfa' | 'nfa' | 'enfa') => {
      void createAutomatonProject(typeArg, 'sample').then(() => setPage('designer'));
    };
    return (
      <div className="studio">
        <div className="canvas-column">
          <EmptyState
            icon={CircleDot}
            title="No automaton project is open"
            action={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button className="btn btn-primary" onClick={() => quick('dfa')}><Plus size={14} /> New DFA</button>
                <button className="btn" onClick={() => quick('nfa')}>New NFA</button>
                <button className="btn" onClick={() => quick('enfa')}>New ε-NFA</button>
                <button className="btn btn-ghost" onClick={() => setPage('projects')}>Open a project</button>
              </div>
            }
          >
            Create a DFA, NFA, or ε-NFA project to start designing. You can also open one of the sample machines from My Projects.
          </EmptyState>
        </div>
      </div>
    );
  }

  const issues = validateAutomaton(machine, type);
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const invalid = hasErrors(issues);
  const typeLabel = type === 'dfa' ? 'DFA' : type === 'nfa' ? 'NFA' : 'ε-NFA';
  const selectEdge = (key: string) => {
    setSelectedNodeIds([]);
    setSelectedEdgeKeys([key]);
  };

  return (
    <div className="studio">
      <div className="canvas-column">
        <div className="canvas-toolbar">
          {showLibraryToggle ? (
            <button className={`icon-btn ${libraryOpen ? 'active' : ''}`} onClick={toggleLibrary} title="Show or hide component library" aria-label="Toggle component library"><PanelLeft size={15} /></button>
          ) : null}
          <button className="btn btn-sm btn-primary" onClick={addStateFromToolbar} title="Add a new state to the canvas"><Plus size={14} /> Add state</button>
          <button className="btn btn-sm" onClick={() => openTransitionDialog(selectedNodeIds.length === 1 ? selectedNodeIds[0] : null)} title="Add a directed transition (source, target, symbol)"><GitBranch size={14} /> Add transition</button>
          <div className="toolbar-sep" />
          <button className="icon-btn" onClick={undo} disabled={past.length === 0} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={15} /></button>
          <button className="icon-btn" onClick={redo} disabled={future.length === 0} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><Redo2 size={15} /></button>
          <div className="toolbar-sep" />
          <button className="icon-btn" onClick={() => fitCanvas?.()} title="Fit machine to screen (F)" aria-label="Fit to screen"><Maximize size={15} /></button>
          <button className={`icon-btn ${gridSnap ? 'active' : ''}`} onClick={() => setSetting('gridSnap', !gridSnap)} title={`Snap to grid: ${gridSnap ? 'on' : 'off'}`} aria-label="Toggle snap to grid"><Magnet size={15} /></button>
          <div className="toolbar-sep" />
          <button className="icon-btn" onClick={() => void exportDiagram?.('png')} disabled={!exportDiagram} title="Export diagram as PNG" aria-label="Export PNG"><ImageIcon size={15} /></button>
          <button className="icon-btn" onClick={() => void exportDiagram?.('svg')} disabled={!exportDiagram} title="Export diagram as SVG" aria-label="Export SVG"><FileCode2 size={15} /></button>
          <div className="toolbar-sep" />
          <button className={`icon-btn ${inspectorOpen ? 'active' : ''}`} onClick={toggleInspector} title="Show or hide properties inspector" aria-label="Toggle inspector"><PanelRight size={15} /></button>
          <div style={{ flex: 1 }} />
          <span className="badge blue" title="Machine type">{typeLabel}</span>
          <span className="tiny muted hide-sm" style={{ whiteSpace: 'nowrap' }}>{machine.states.length} states · {machine.transitions.length} transitions</span>
          <span className={`badge ${invalid ? 'red' : warnings ? 'amber' : 'green'}`} title={invalid ? 'Fix validation errors before simulation' : warnings ? 'Machine is valid but has warnings' : 'Machine is valid and complete'}>
            {invalid ? <AlertTriangle size={11} /> : <ShieldCheck size={11} />}
            {invalid ? (errors === 1 ? '1 error' : `${errors} errors`) : warnings ? (warnings === 1 ? '1 warning' : `${warnings} warnings`) : 'Valid'}
          </span>
        </div>

        <AutomatonCanvas
          machine={machine}
          machineType={type}
          editable
          projectId={project.id}
          selectedNodeIds={selectedNodeIds}
          selectedEdgeKeys={selectedEdgeKeys}
          fitKey={fitKey}
          exportName={project.name}
          showMiniMap={useUiStore.getState().settings.showMiniMap}
          onSelectionChange={handleSelectionChange}
          onDragStart={checkpoint}
          onNodesMove={handleNodesMove}
          onConnectNodes={handleConnectNodes}
          onAddStateAt={addStateAt}
          onSelectEdge={handleSelectEdge}
          onCanvasError={handleCanvasError}
        />
        <SimulationConsole />
      </div>

      {inspectorOpen ? (
        <Inspector
          machine={machine}
          type={type}
          selectedNodeIds={selectedNodeIds}
          selectedEdgeKeys={selectedEdgeKeys}
          onSelectionChange={handleSelectionChange}
        />
      ) : null}

      <AddTransitionDialog onCreated={selectEdge} />
    </div>
  );
}
