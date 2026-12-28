import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CircleX,
  ListTree,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  Terminal,
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { SIM_SPEEDS, useSimulationStore } from '../../store/simulationStore';
import type { Automaton, MachineType, TraceStep, Verdict } from '../../types';
import { stateName } from '../../engine/automata';
import { useSimulationTicker } from '../../hooks/useSimulationTicker';
import { ValidationIssues } from '../workspace/Inspector';

function verdictClass(v: Verdict): string {
  if (v === 'ACCEPTED') return 'ACCEPTED';
  if (v === 'REJECTED') return 'REJECTED';
  if (v === 'INVALID INPUT') return 'INVALID';
  return 'INCOMPLETE';
}

function setLabel(machine: Automaton, ids: string[]): string {
  return ids.length ? `{${ids.map((id) => stateName(machine, id)).join(', ')}}` : '∅';
}

function rowText(machine: Automaton, type: MachineType, row: TraceStep): string {
  if (row.symbol === null) {
    return `Start at ${setLabel(machine, row.from)} · input ε · no symbols consumed`;
  }
  if (row.missing) {
    return `${setLabel(machine, row.from)} --${row.symbol}--> no transition defined`;
  }
  if (type === 'dfa') {
    return `${stateName(machine, row.from[0] ?? '')} --${row.symbol}--> ${row.to[0] ? stateName(machine, row.to[0]) : '—'}`;
  }
  return `${setLabel(machine, row.from)} --${row.symbol}--> ${setLabel(machine, row.to)}${row.epsilonIds.length ? ' (after ε-closure)' : ''}`;
}

export function SimulationConsole({ embedded = false }: { embedded?: boolean }) {
  const current = useAppStore((s) => s.currentProject);
  const [tab, setTab] = useState<'trace' | 'validation' | 'explanation'>('trace');
  const [collapsed, setCollapsed] = useState(false);
  const input = useSimulationStore((s) => s.input);
  const result = useSimulationStore((s) => s.result);
  const progress = useSimulationStore((s) => s.progress);
  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const speedMs = useSimulationStore((s) => s.speedMs);
  const setInput = useSimulationStore((s) => s.setInput);
  const setSpeed = useSimulationStore((s) => s.setSpeed);
  const run = useSimulationStore((s) => s.run);
  const reset = useSimulationStore((s) => s.reset);
  const play = useSimulationStore((s) => s.play);
  const pause = useSimulationStore((s) => s.pause);
  const next = useSimulationStore((s) => s.next);
  const previous = useSimulationStore((s) => s.previous);
  useSimulationTicker();

  const project = current;
  const machine = project?.kind === 'automaton' ? project.automaton : undefined;
  const type = (project?.machineType ?? 'dfa') as MachineType;
  if (!project || !machine) return null;

  const canRun = !!machine;
  const hasResult = !!result;
  const max = result?.maxProgress ?? 0;
  const canPlay = hasResult && max > 0;
  const vClass = result ? verdictClass(result.verdict) : '';
  const issueErrors = result?.issues.filter((i) => i.severity === 'error').length ?? 0;
  const issueWarnings = result?.issues.filter((i) => i.severity === 'warning').length ?? 0;

  if (collapsed) {
    return (
      <div className="console" style={{ maxHeight: 'none' }}>
        <button className="console-collapsed" onClick={() => setCollapsed(false)}>
          <Terminal size={14} /> Simulation Console
          {result ? <span className={`verdict-pill ${vClass}`}>{result.verdict}</span> : <span className="badge">IDLE</span>}
          <span className="muted">· step {progress}/{max}</span>
          <span style={{ marginLeft: 'auto' }}><ChevronUp size={15} /></span>
        </button>
      </div>
    );
  }

  return (
    <section className="console" aria-label="Simulation console" style={embedded ? { maxHeight: 280 } : undefined}>
      <div className="console-head">
        <div className="panel-title" style={{ marginRight: 6 }}><Terminal size={14} color="var(--cyan)" /> Simulation Console</div>
        <div className="console-tabs" role="tablist">
          <button className={`console-tab ${tab === 'trace' ? 'active' : ''}`} onClick={() => setTab('trace')}><ListTree size={13} /> Trace</button>
          <button className={`console-tab ${tab === 'validation' ? 'active' : ''}`} onClick={() => setTab('validation')}><ShieldCheck size={13} /> Validation {issueErrors ? <span className="badge red">{issueErrors}</span> : issueWarnings ? <span className="badge amber">{issueWarnings}</span> : null}</button>
          <button className={`console-tab ${tab === 'explanation' ? 'active' : ''}`} onClick={() => setTab('explanation')}><CircleCheck size={13} /> Explanation</button>
        </div>
        <div style={{ flex: 1 }} />
        <button className="icon-btn sm" onClick={() => setCollapsed(true)} aria-label="Collapse simulation console" title="Collapse console"><ChevronDown size={15} /></button>
      </div>

      <div className="console-body">
        <div className="console-controls" style={{ marginBottom: 9 }}>
          <div className="input-group">
            <input
              className="field"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && canRun) run(machine, type, project.id); }}
              placeholder="Input string, e.g. 1011 — empty = ε"
              aria-label="Input string"
              spellCheck={false}
            />
            <button className="btn btn-primary" onClick={() => run(machine, type, project.id)} title="Run the machine on this input (Enter)"><Play size={13} /> Run</button>
          </div>
          <div className="toolbar-sep" />
          <button className="icon-btn" onClick={reset} disabled={!hasResult} title="Reset to the initial configuration" aria-label="Reset simulation"><SkipBack size={15} /></button>
          <button className="icon-btn" onClick={previous} disabled={!hasResult || progress <= 0} title="Previous step" aria-label="Previous step"><ChevronLeft size={16} /></button>
          <button className="icon-btn active" onClick={() => (isPlaying ? pause() : play())} disabled={!canPlay} title={isPlaying ? 'Pause' : progress >= max ? 'Replay from the start' : 'Start automatic execution'} aria-label={isPlaying ? 'Pause' : 'Play'}>
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button className="icon-btn" onClick={next} disabled={!hasResult || progress >= max} title="Next step" aria-label="Next step"><ChevronRight size={16} /></button>
          <div className="toolbar-sep" />
          <label className="toolbar-label" htmlFor="sim-speed">Speed</label>
          <select id="sim-speed" className="field sm" style={{ width: 92 }} value={speedMs} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SIM_SPEEDS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <span className="mono tiny muted" style={{ marginLeft: 4, whiteSpace: 'nowrap' }}>step {progress}/{max}</span>
          {result ? <span className={`verdict-pill ${vClass}`}>{result.verdict === 'ACCEPTED' ? <CircleCheck size={12} /> : result.verdict === 'REJECTED' ? <CircleX size={12} /> : <AlertTriangle size={12} />}{result.verdict}</span> : <span className="badge">IDLE</span>}
        </div>

        {tab === 'trace' ? (
          <div>
            {!result ? (
              <div className="small muted">Enter a string over Σ = {'{'} {machine.alphabet.join(', ') || '—'} {'}'} and press <kbd>Enter</kbd> or <strong>Run</strong>. An empty input tests ε.</div>
            ) : result.steps.length === 0 ? (
              <div className={`callout ${result.accepted ? 'green' : 'amber'}`}>{result.reason}</div>
            ) : (
              <>
                {result.steps.map((row, i) => {
                  const done = i < progress;
                  return (
                    <div key={i} className="trace-line" style={{ opacity: done ? 1 : 0.45 }}>
                      <span className="trace-step-no">{String(i + 1).padStart(2, '0')}</span>
                      <span className="mono small" style={{ color: done ? (row.missing ? 'var(--amber)' : 'var(--text)') : 'var(--dim)' }}>{rowText(machine, type, row)}</span>
                      {i === progress - 1 ? <span className="badge blue" style={{ marginLeft: 'auto' }}>current</span> : null}
                    </div>
                  );
                })}
                <div className={`callout ${result.accepted ? 'green' : result.verdict === 'REJECTED' ? 'red' : 'amber'}`} style={{ marginTop: 7 }}>{result.reason}</div>
              </>
            )}
          </div>
        ) : null}

        {tab === 'validation' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 6 }}>
            <ValidationIssues machine={machine} type={type} compact />
          </div>
        ) : null}

        {tab === 'explanation' ? (
          !result ? (
            <div className="small muted">Run a simulation to generate a mathematical explanation from your machine.</div>
          ) : result.explanation.length === 0 ? (
            <div className={`callout ${result.verdict === 'INCOMPLETE AUTOMATON' ? 'amber' : 'red'}`}>{result.reason}</div>
          ) : (
            <ol className="explanation-list">
              {result.explanation.map((line, i) => <li key={i}><span className="num">{i + 1}</span><span>{line}</span></li>)}
            </ol>
          )
        ) : null}
      </div>
    </section>
  );
}
