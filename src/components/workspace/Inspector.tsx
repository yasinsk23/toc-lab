import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Copy,
  Flag,
  Info,
  Plus,
  PlayCircle,
  Trash2,
  X,
} from 'lucide-react';
import { EPSILON, EMPTY_SET, type Automaton, type AutomatonState, type MachineType } from '../../types';
import { hasErrors, pairKey, transitionLabel, validateAutomaton } from '../../engine/automata';
import { useAppStore } from '../../store/appStore';
import { useUiStore } from '../../store/uiStore';
import { uid } from '../../data/samples';

const TYPE_LABELS: Record<MachineType, string> = { dfa: 'DFA', nfa: 'NFA', enfa: 'ε-NFA' };

function nextStateName(machine: Automaton, base = 'q'): string {
  const names = new Set(machine.states.map((s) => s.name));
  let i = 0;
  while (names.has(`${base}${i}`)) i += 1;
  return `${base}${i}`;
}

function uniqueName(machine: Automaton, base: string): string {
  const names = new Set(machine.states.map((s) => s.name));
  let candidate = `${base}_copy`;
  let i = 2;
  while (names.has(candidate)) candidate = `${base}_copy${i++}`;
  return candidate;
}

export function ValidationIssues({ machine, type, compact = false }: { machine: Automaton; type: MachineType; compact?: boolean }) {
  const issues = validateAutomaton(machine, type);
  if (issues.length === 0) {
    return (
      <div className="issue-row info" style={{ borderColor: 'color-mix(in srgb, var(--green) 28%, transparent)', background: 'var(--green-soft)' }}>
        <PlayCircle size={13} color="var(--green)" />
        <span>Valid {TYPE_LABELS[type]}. No structural problems were found.</span>
      </div>
    );
  }
  return (
    <>
      {!compact ? (
        <div className="small muted" style={{ marginBottom: 7 }}>
          {issues.filter((i) => i.severity === 'error').length} error(s), {issues.filter((i) => i.severity === 'warning').length} warning(s)
        </div>
      ) : null}
      {issues.map((issue, i) => {
        const Icon = issue.severity === 'error' ? AlertCircle : issue.severity === 'warning' ? AlertTriangle : Info;
        const color = issue.severity === 'error' ? 'var(--accent)' : issue.severity === 'warning' ? 'var(--amber)' : 'var(--red)';
        return (
          <div key={`${issue.code}-${i}`} className={`issue-row ${issue.severity}`} title={issue.code}>
            <Icon size={13} color={color} />
            <span>{issue.message}</span>
          </div>
        );
      })}
    </>
  );
}

function StateInspector({
  machine,
  state,
  onSelectionChange,
}: {
  machine: Automaton;
  state: AutomatonState;
  onSelectionChange: (nodes: string[], edges: string[]) => void;
}) {
  const updateCurrent = useAppStore((s) => s.updateCurrent);
  const toast = useUiStore((s) => s.pushToast);
  const otherInitial = machine.states.find((s) => s.isInitial && s.id !== state.id);
  const incoming = machine.transitions.filter((t) => t.target === state.id);
  const outgoing = machine.transitions.filter((t) => t.source === state.id);
  const nameOf = (id: string) => machine.states.find((s) => s.id === id)?.name ?? id;

  const updateState = (patch: Partial<AutomatonState>) => {
    updateCurrent((draft) => {
      const target = draft.automaton?.states.find((s) => s.id === state.id);
      if (target) Object.assign(target, patch);
    });
  };

  const setInitial = (value: boolean) => {
    updateCurrent((draft) => {
      if (!draft.automaton) return;
      for (const s of draft.automaton.states) s.isInitial = value ? s.id === state.id : s.isInitial && s.id !== state.id;
    });
  };

  const remove = () => {
    updateCurrent((draft) => {
      if (!draft.automaton) return;
      draft.automaton.states = draft.automaton.states.filter((s) => s.id !== state.id);
      draft.automaton.transitions = draft.automaton.transitions.filter((t) => t.source !== state.id && t.target !== state.id);
    });
    onSelectionChange([], []);
    toast(`State ${state.name} deleted.`, 'info');
  };

  const duplicate = () => {
    const newId = uid('q');
    updateCurrent((draft) => {
      if (!draft.automaton) return;
      const source = draft.automaton.states.find((s) => s.id === state.id);
      if (!source) return;
      draft.automaton.states.push({
        ...source,
        id: newId,
        name: uniqueName(draft.automaton, source.name),
        x: source.x + 60,
        y: source.y + 60,
        isInitial: false,
      });
    });
    onSelectionChange([newId], []);
    toast('State duplicated. Initial status is not copied, so the machine keeps one initial state.', 'success');
  };

  return (
    <>
      <div className="inspector-card">
        <h4><span className="badge purple">State</span><span className="mono" style={{ color: 'var(--accent)' }}>{state.name}</span></h4>
        <div className="form-row">
          <label className="label" htmlFor="state-name">State name</label>
          <input id="state-name" className="field mono" value={state.name} maxLength={32} onChange={(e) => updateState({ name: e.target.value })} spellCheck={false} />
        </div>
        <label className="check-row" style={{ marginBottom: 8 }}>
          <input type="checkbox" checked={state.isAccepting} onChange={(e) => updateState({ isAccepting: e.target.checked })} />
          <Flag size={13} color="var(--accent)" /> Accepting / final state
        </label>
        <label className="check-row">
          <input type="checkbox" checked={state.isInitial} onChange={(e) => setInitial(e.target.checked)} />
          <PlayCircle size={13} color="var(--text)" /> Initial state
        </label>
        {otherInitial && !state.isInitial ? (
          <div className="tiny muted" style={{ marginTop: 7 }}>The current initial state is {otherInitial.name}. Marking this state as initial moves the start marker.</div>
        ) : null}
      </div>

      <div className="inspector-card">
        <h4>Geometry & summary</h4>
        <div className="kv"><span className="k">Position</span><span className="v">x {Math.round(state.x)} · y {Math.round(state.y)}</span></div>
        <div className="kv"><span className="k">Outgoing</span><span className="v">{outgoing.length}</span></div>
        <div className="kv"><span className="k">Incoming</span><span className="v">{incoming.length}</span></div>
      </div>

      <div className="inspector-card">
        <h4>Connected transitions</h4>
        {outgoing.length === 0 && incoming.length === 0 ? <div className="small muted">No transitions touch this state yet.</div> : null}
        {outgoing.slice(0, 8).map((t) => (
          <div key={t.id} className="kv"><span className="k">out · <span className="mono">{t.symbol}</span></span><span className="v">→ {nameOf(t.target)}</span></div>
        ))}
        {outgoing.length > 8 ? <div className="tiny dim" style={{ marginTop: 4 }}>+ {outgoing.length - 8} more outgoing</div> : null}
        {incoming.slice(0, 8).map((t) => (
          <div key={t.id} className="kv"><span className="k">in · <span className="mono">{t.symbol}</span></span><span className="v">{nameOf(t.source)} →</span></div>
        ))}
        {incoming.length > 8 ? <div className="tiny dim" style={{ marginTop: 4 }}>+ {incoming.length - 8} more incoming</div> : null}
      </div>

      <div style={{ display: 'flex', gap: 7 }}>
        <button className="btn btn-sm" style={{ flex: 1 }} onClick={duplicate}><Copy size={13} /> Duplicate</button>
        <button className="btn btn-sm btn-danger" style={{ flex: 1 }} onClick={remove}><Trash2 size={13} /> Delete</button>
      </div>
    </>
  );
}

function EdgeInspector({
  machine,
  type,
  edgeKey,
  onSelectionChange,
}: {
  machine: Automaton;
  type: MachineType;
  edgeKey: string;
  onSelectionChange: (nodes: string[], edges: string[]) => void;
}) {
  const updateCurrent = useAppStore((s) => s.updateCurrent);
  const toast = useUiStore((s) => s.pushToast);
  const [newSymbol, setNewSymbol] = useState('');
  const [source, target] = edgeKey.split('→');
  const transitions = machine.transitions.filter((t) => t.source === source && t.target === target);
  if (transitions.length === 0) return null;
  const sourceState = machine.states.find((s) => s.id === source);
  const targetState = machine.states.find((s) => s.id === target);
  const symbols = transitionLabel(transitions).replace(/, /g, ',').split(',');
  const symbolOptions = [...machine.alphabet, ...(type === 'enfa' ? [EPSILON] : [])];

  const moveEdge = (newSource: string, newTarget: string) => {
    if (newSource === source && newTarget === target) return;
    const newKey = pairKey(newSource, newTarget);
    let skipped = 0;
    updateCurrent((draft) => {
      const m = draft.automaton;
      if (!m) return;
      const moving = m.transitions.filter((t) => t.source === source && t.target === target);
      const movingIds = new Set(moving.map((t) => t.id));
      const existing = new Set(m.transitions.filter((t) => !movingIds.has(t.id) && t.source === newSource && t.target === newTarget).map((t) => t.symbol));
      const kept: typeof m.transitions = [];
      for (const t of moving) {
        if (existing.has(t.symbol)) {
          skipped += 1;
          continue;
        }
        existing.add(t.symbol);
        kept.push({ ...t, source: newSource, target: newTarget });
      }
      m.transitions = [...m.transitions.filter((t) => !movingIds.has(t.id)), ...kept];
    });
    onSelectionChange([], [newKey]);
    if (skipped > 0) toast(`${skipped} duplicate transition${skipped === 1 ? '' : 's'} were not moved.`, 'info');
  };

  const removeSymbol = (symbol: string) => {
    updateCurrent((draft) => {
      if (!draft.automaton) return;
      draft.automaton.transitions = draft.automaton.transitions.filter((t) => !(t.source === source && t.target === target && t.symbol === symbol));
    });
    const remaining = transitions.filter((t) => t.symbol !== symbol);
    if (remaining.length === 0) onSelectionChange([], []);
  };

  const addSymbol = () => {
    const symbol = newSymbol.trim();
    if (symbol.length !== 1) {
      toast('Enter exactly one input symbol.', 'error');
      return;
    }
    if (symbol === EPSILON) {
      if (type !== 'enfa') {
        toast('ε-transitions are only allowed in an ε-NFA. Switch the machine type first.', 'error');
        return;
      }
    } else if (!machine.alphabet.includes(symbol)) {
      toast(`"${symbol}" is not in the input alphabet. Add it in the machine properties first.`, 'error');
      return;
    }
    if (transitions.some((t) => t.symbol === symbol)) {
      toast(`This edge already has the symbol "${symbol}".`, 'info');
      return;
    }
    if (type === 'dfa') {
      const conflict = machine.transitions.find((t) => t.source === source && t.symbol === symbol);
      if (conflict) {
        const other = machine.states.find((s) => s.id === conflict.target)?.name ?? conflict.target;
        toast(`DFA conflict: δ(${sourceState?.name ?? source}, ${symbol}) is already defined as ${other}. Delete that transition first, or switch to NFA.`, 'error');
        return;
      }
    }
    updateCurrent((draft) => {
      draft.automaton?.transitions.push({ id: uid('t'), source, target, symbol });
    });
    setNewSymbol('');
  };

  const removeEdge = () => {
    updateCurrent((draft) => {
      if (!draft.automaton) return;
      draft.automaton.transitions = draft.automaton.transitions.filter((t) => !(t.source === source && t.target === target));
    });
    onSelectionChange([], []);
  };

  return (
    <>
      <div className="inspector-card">
        <h4><span className="badge blue">Transition</span></h4>
        <div className="form-row">
          <label className="label">Source state</label>
          <select className="field sm" value={source} onChange={(e) => moveEdge(e.target.value, target)}>
            {machine.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="form-row">
          <label className="label">Destination state</label>
          <select className="field sm" value={target} onChange={(e) => moveEdge(source, e.target.value)}>
            {machine.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="kv"><span className="k">Direction</span><span className="v">{sourceState?.name} → {targetState?.name}</span></div>
        <div className="kv"><span className="k">Symbol count</span><span className="v">{symbols.length}</span></div>
      </div>

      <div className="inspector-card">
        <h4><ArrowLeftRight size={12} /> Input symbols</h4>
        <div className="chip-wrap" style={{ marginBottom: 9 }}>
          {symbols.map((sym) => (
            <span key={sym} className="sym-chip">
              {sym}
              <button onClick={() => removeSymbol(sym)} aria-label={`Remove symbol ${sym}`}><X size={11} /></button>
            </span>
          ))}
          {symbols.length === 0 ? <span className="small muted">No symbols</span> : null}
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          <select className="field sm mono" value={symbolOptions.includes(newSymbol) ? newSymbol : ''} onChange={(e) => setNewSymbol(e.target.value)} aria-label="Choose symbol">
            <option value="">Symbol…</option>
            {symbolOptions.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className="btn btn-sm btn-primary" onClick={addSymbol} disabled={!newSymbol}><Plus size={13} /> Add</button>
        </div>
        <div className="tiny dim" style={{ marginTop: 6 }}>Multiple symbols on one edge are stored as separate transitions.</div>
      </div>

      <button className="btn btn-sm btn-danger" style={{ width: '100%' }} onClick={removeEdge}><Trash2 size={13} /> Delete all transitions on this edge</button>
    </>
  );
}

function MultiInspector({
  machine,
  nodeIds,
  edgeKeys,
  onSelectionChange,
}: {
  machine: Automaton;
  nodeIds: string[];
  edgeKeys: string[];
  onSelectionChange: (nodes: string[], edges: string[]) => void;
}) {
  const updateCurrent = useAppStore((s) => s.updateCurrent);
  const toast = useUiStore((s) => s.pushToast);

  const markAccepting = () => {
    updateCurrent((draft) => {
      for (const s of draft.automaton?.states ?? []) if (nodeIds.includes(s.id)) s.isAccepting = true;
    });
    toast(`${nodeIds.length} state${nodeIds.length === 1 ? '' : 's'} marked accepting.`, 'success');
  };

  const duplicate = () => {
    const created: string[] = [];
    updateCurrent((draft) => {
      if (!draft.automaton) return;
      for (const id of nodeIds) {
        const source = draft.automaton.states.find((s) => s.id === id);
        if (!source) continue;
        const newId = uid('q');
        created.push(newId);
        draft.automaton.states.push({ ...source, id: newId, name: uniqueName(draft.automaton, source.name), x: source.x + 50, y: source.y + 50, isInitial: false });
      }
    });
    onSelectionChange(created, []);
  };

  const remove = () => {
    updateCurrent((draft) => {
      if (!draft.automaton) return;
      const ids = new Set(nodeIds);
      draft.automaton.states = draft.automaton.states.filter((s) => !ids.has(s.id));
      draft.automaton.transitions = draft.automaton.transitions.filter((t) => !ids.has(t.source) && !ids.has(t.target) && !edgeKeys.includes(pairKey(t.source, t.target)));
    });
    onSelectionChange([], []);
  };

  void machine;
  return (
    <>
      <div className="inspector-card">
        <h4>Multiple selection</h4>
        <div className="kv"><span className="k">States</span><span className="v">{nodeIds.length}</span></div>
        <div className="kv"><span className="k">Transition edges</span><span className="v">{edgeKeys.length}</span></div>
        <div className="small muted" style={{ marginTop: 7 }}>Shift-click adds states to the selection. Actions below apply to all selected items.</div>
      </div>
      {nodeIds.length > 0 ? (
        <div className="col-stack" style={{ gap: 7 }}>
          <button className="btn btn-sm" onClick={markAccepting}><Flag size={13} color="var(--accent)" /> Mark states accepting</button>
          <button className="btn btn-sm" onClick={duplicate}><Copy size={13} /> Duplicate states</button>
        </div>
      ) : null}
      <div style={{ height: 7 }} />
      <button className="btn btn-sm btn-danger" style={{ width: '100%' }} onClick={remove}><Trash2 size={13} /> Delete selection</button>
    </>
  );
}

function MachineInspector({
  machine,
  type,
  projectName,
  description,
}: {
  machine: Automaton;
  type: MachineType;
  projectName: string;
  description: string;
}) {
  const updateCurrent = useAppStore((s) => s.updateCurrent);
  const toast = useUiStore((s) => s.pushToast);
  const [newSymbol, setNewSymbol] = useState('');

  const setType = (next: MachineType) => updateCurrent((draft) => { draft.machineType = next; });
  const addSymbol = () => {
    const s = newSymbol.trim();
    if (s.length !== 1) {
      toast('Alphabet symbols must be exactly one character long.', 'error');
      return;
    }
    if (s === EPSILON || s === EMPTY_SET) {
      toast(`"${s}" is reserved and cannot be an input alphabet symbol.`, 'error');
      return;
    }
    if (machine.alphabet.includes(s)) {
      toast(`"${s}" is already in the alphabet.`, 'info');
      return;
    }
    updateCurrent((draft) => { draft.automaton?.alphabet.push(s); });
    setNewSymbol('');
  };
  const removeSymbol = (s: string) => {
    updateCurrent((draft) => {
      if (draft.automaton) draft.automaton.alphabet = draft.automaton.alphabet.filter((x) => x !== s);
    });
  };

  return (
    <>
      <div className="inspector-card">
        <h4>Machine</h4>
        <div className="form-row">
          <label className="label" htmlFor="machine-name">Project name</label>
          <input id="machine-name" className="field" value={projectName} maxLength={120} onChange={(e) => updateCurrent((draft) => { draft.name = e.target.value; })} />
        </div>
        <div className="form-row">
          <label className="label" htmlFor="machine-desc">Description</label>
          <textarea id="machine-desc" className="field" rows={2} value={description} placeholder="What language should this machine accept?" onChange={(e) => updateCurrent((draft) => { draft.description = e.target.value; })} />
        </div>
        <div className="form-row" style={{ marginBottom: 0 }}>
          <span className="label">Machine type</span>
          <div className="tabs" style={{ padding: 3 }}>
            {(['dfa', 'nfa', 'enfa'] as MachineType[]).map((t) => (
              <button key={t} className={`tab ${type === t ? 'active' : ''}`} style={{ padding: '5px 8px', flex: 1, justifyContent: 'center' }} onClick={() => setType(t)}>{TYPE_LABELS[t]}</button>
            ))}
          </div>
          <div className="tiny dim" style={{ marginTop: 6 }}>
            {type === 'dfa' ? 'Deterministic: one transition per state and symbol, no ε.' : type === 'nfa' ? 'Nondeterministic: several transitions for one state and symbol are allowed. No ε.' : 'Nondeterministic with ε-transitions that consume no input.'}
          </div>
        </div>
      </div>

      <div className="inspector-card">
        <h4>Input alphabet Σ</h4>
        <div className="chip-wrap" style={{ marginBottom: 9 }}>
          {machine.alphabet.map((s) => (
            <span key={s} className="sym-chip">{s}<button onClick={() => removeSymbol(s)} aria-label={`Remove ${s} from alphabet`}><X size={11} /></button></span>
          ))}
          {machine.alphabet.length === 0 ? <span className="small muted">No symbols yet</span> : null}
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          <input className="field sm mono" value={newSymbol} maxLength={1} placeholder="e.g. a" onChange={(e) => setNewSymbol(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addSymbol(); }} aria-label="New alphabet symbol" />
          <button className="btn btn-sm btn-primary" onClick={addSymbol} disabled={!newSymbol.trim()}><Plus size={13} /> Add</button>
        </div>
        <div className="tiny dim" style={{ marginTop: 6 }}>Removing a symbol does not delete transitions. Validation will flag transitions that still use it.</div>
      </div>

      <div className="inspector-card">
        <h4>Quick reference</h4>
        <div className="kv"><span className="k">States |Q|</span><span className="v">{machine.states.length}</span></div>
        <div className="kv"><span className="k">Transitions |δ|</span><span className="v">{machine.transitions.length}</span></div>
        <div className="kv"><span className="k">Accepting states</span><span className="v">{machine.states.filter((s) => s.isAccepting).length}</span></div>
        <div className="kv"><span className="k">Initial state</span><span className="v">{machine.states.find((s) => s.isInitial)?.name ?? '—'}</span></div>
        <div className="small muted" style={{ marginTop: 8 }}>Select a state or transition to edit its properties. Drag states to move them. Drag from a handle to create an edge.</div>
      </div>
    </>
  );
}

export function Inspector({
  machine,
  type,
  selectedNodeIds,
  selectedEdgeKeys,
  onSelectionChange,
}: {
  machine: Automaton;
  type: MachineType;
  selectedNodeIds: string[];
  selectedEdgeKeys: string[];
  onSelectionChange: (nodes: string[], edges: string[]) => void;
}) {
  const currentProject = useAppStore((s) => s.currentProject);
  const state = selectedNodeIds.length === 1 && selectedEdgeKeys.length === 0 ? machine.states.find((s) => s.id === selectedNodeIds[0]) : undefined;
  const edgeKey = selectedEdgeKeys.length === 1 && selectedNodeIds.length === 0 ? selectedEdgeKeys[0] : undefined;
  const multi = selectedNodeIds.length + selectedEdgeKeys.length > 1;
  const issues = validateAutomaton(machine, type);
  const errs = hasErrors(issues);

  return (
    <aside className="inspector" aria-label="Properties inspector">
      <div className="library-head">
        <div className="panel-title">Properties</div>
        <span className={`badge ${errs ? 'red' : issues.some((i) => i.severity === 'warning') ? 'amber' : 'green'}`}>{errs ? 'Invalid' : issues.some((i) => i.severity === 'warning') ? 'Incomplete' : 'Valid'}</span>
      </div>
      <div className="inspector-scroll">
        {multi ? (
          <MultiInspector machine={machine} nodeIds={selectedNodeIds} edgeKeys={selectedEdgeKeys} onSelectionChange={onSelectionChange} />
        ) : state ? (
          <StateInspector machine={machine} state={state} onSelectionChange={onSelectionChange} />
        ) : edgeKey ? (
          <EdgeInspector key={edgeKey} machine={machine} type={type} edgeKey={edgeKey} onSelectionChange={onSelectionChange} />
        ) : (
          <MachineInspector machine={machine} type={type} projectName={currentProject?.name ?? ''} description={currentProject?.description ?? ''} />
        )}
        <div className="inspector-card" style={{ marginTop: 11 }}>
          <h4><AlertCircle size={12} /> Validation</h4>
          <ValidationIssues machine={machine} type={type} />
        </div>
      </div>
    </aside>
  );
}
