import { useCallback, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Download,
  FileText,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { PageId, SimulationResult } from '../types';
import { stateName } from '../engine/automata';
import { useAppStore } from '../store/appStore';
import { useSimulationStore } from '../store/simulationStore';
import { useUiStore } from '../store/uiStore';
import { AutomatonCanvas } from '../components/workspace/AutomatonCanvas';
import { EmptyState } from '../components/common/EmptyState';
import { useSimulationTicker } from '../hooks/useSimulationTicker';
import { buildProofReportHtml } from './report';
import { downloadText, safeFilename } from '../utils/browser';

function verdictClass(verdict: SimulationResult['verdict']): string {
  if (verdict === 'ACCEPTED') return 'ACCEPTED';
  if (verdict === 'REJECTED') return 'REJECTED';
  if (verdict === 'INVALID INPUT') return 'INVALID';
  return 'INCOMPLETE';
}

function setText(machine: NonNullable<ReturnType<typeof useAppStore.getState>['currentProject']>['automaton'], ids: string[]): string {
  if (!machine) return '∅';
  return ids.length ? `{${ids.map((id) => stateName(machine, id)).join(', ')}}` : '∅';
}

export function ProofStudioPage() {
  const current = useAppStore((s) => s.currentProject);
  const setPage = useAppStore((s) => s.setPage);
  const createAutomatonProject = useAppStore((s) => s.createAutomatonProject);
  const input = useSimulationStore((s) => s.input);
  const setInput = useSimulationStore((s) => s.setInput);
  const result = useSimulationStore((s) => s.result);
  const resultProjectId = useSimulationStore((s) => s.resultProjectId);
  const progress = useSimulationStore((s) => s.progress);
  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const run = useSimulationStore((s) => s.run);
  const reset = useSimulationStore((s) => s.reset);
  const play = useSimulationStore((s) => s.play);
  const pause = useSimulationStore((s) => s.pause);
  const next = useSimulationStore((s) => s.next);
  const previous = useSimulationStore((s) => s.previous);
  const setProgress = useSimulationStore((s) => s.setProgress);
  const speedMs = useSimulationStore((s) => s.speedMs);
  const flash = useUiStore((s) => s.pushToast);
  useSimulationTicker();

  const project = current && current.kind === 'automaton' && current.automaton ? current : null;
  const machine = project?.automaton;
  const type = project?.machineType === 'nfa' || project?.machineType === 'enfa' ? project.machineType : 'dfa';
  const freshResult = result && project && resultProjectId === project.id ? result : null;

  const view = useMemo(() => {
    if (!machine || !freshResult) {
      return { activeStates: [] as string[], visitedStates: [] as string[], activeEdges: [] as string[], visitedEdges: [] as string[], consumed: 0 };
    }
    const p = progress;
    const steps = freshResult.steps;
    const activeStates = p === 0 ? (steps[0]?.from ?? freshResult.initialStates) : (steps[p - 1]?.to ?? []);
    const visited = new Set<string>(freshResult.initialStates);
    const activeEdges: string[] = [];
    const visitedEdges: string[] = [];
    for (let i = 0; i < p; i++) {
      const row = steps[i];
      if (!row) continue;
      row.from.forEach((id) => visited.add(id));
      row.to.forEach((id) => visited.add(id));
      visitedEdges.push(...row.transitionIds, ...row.epsilonIds);
    }
    const last = p > 0 ? steps[p - 1] : undefined;
    if (p === 0) {
      activeEdges.push(...(steps[0]?.epsilonIds ?? []));
    } else if (last) {
      activeEdges.push(...last.transitionIds, ...last.epsilonIds);
    }
    const consumed = p === 0 ? 0 : (last?.consumed ?? 0);
    return { activeStates, visitedStates: [...visited], activeEdges: [...new Set(activeEdges)], visitedEdges: [...new Set(visitedEdges)], consumed };
  }, [machine, freshResult, progress]);

  const runProof = useCallback(() => {
    if (!project || !machine) return;
    run(machine, type, project.id);
  }, [project, machine, type, run]);

  const downloadReport = useCallback(() => {
    if (!project || !machine || !freshResult) return;
    downloadText(`${safeFilename(project.name)}-execution-report.html`, buildProofReportHtml(project.name, machine, type, freshResult), 'text/html;charset=utf-8');
    flash('Execution report downloaded as a self-contained HTML file.', 'success');
  }, [project, machine, freshResult, type, flash]);

  if (!project || !machine) {
    return (
      <div className="page-scroll">
        <div className="page-wrap">
          <EmptyState
            icon={Sparkles}
            title="Proof Studio needs a machine"
            action={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button className="btn btn-primary" onClick={() => { void createAutomatonProject('dfa', 'sample').then(() => setPage('proof')); }}><CircleDot size={14} /> Create sample DFA</button>
                <button className="btn" onClick={() => setPage('projects')}>Open a project</button>
                <button className="btn btn-ghost" onClick={() => setPage('designer')}>Go to Designer</button>
              </div>
            }
          >
            Open an automaton project, then run an input string. Proof Studio builds the execution trace, explanation and verdict directly from your machine.
          </EmptyState>
        </div>
      </div>
    );
  }

  const typeLabel = type === 'dfa' ? 'DFA' : type === 'nfa' ? 'NFA' : 'ε-NFA';
  const vClass = freshResult ? verdictClass(freshResult.verdict) : '';
  const max = freshResult?.maxProgress ?? 0;

  if (!freshResult) {
    const quickInputs = ['', ...machine.alphabet.slice(0, 2).flatMap((a) => [a, a + a]), ...(machine.alphabet.length >= 2 ? [machine.alphabet[0] + machine.alphabet[1], machine.alphabet[1] + machine.alphabet[0]] : [])].filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 7);
    return (
      <div className="proof-page">
        <div className="proof-top">
          <div className="panel-title"><Sparkles size={15} color="var(--cyan)" /> Proof Studio</div>
          <span className="badge blue">{typeLabel}</span>
          <span className="small muted">{project.name}</span>
          <div style={{ flex: 1 }} />
          <button className="btn btn-sm btn-ghost" onClick={() => setPage('designer')}><ArrowLeft size={14} /> Designer</button>
        </div>
        <div className="proof-grid" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <div className="panel" style={{ maxWidth: 880, margin: '10px auto', width: '100%' }}>
            <div className="panel-head"><div className="panel-title"><Sparkles size={14} color="var(--purple)" /> Generate a proof for an input string</div></div>
            <div className="panel-body" style={{ padding: 20 }}>
              <p style={{ marginTop: 0, color: 'var(--muted)' }}>Enter a string over Σ = {'{'} {machine.alphabet.join(', ') || '—'} {'}'}. The engine will compute every step, then this workspace explains why the machine accepts or rejects it. Leave the field empty to test ε.</p>
              <div className="input-group" style={{ maxWidth: 520, marginBottom: 12 }}>
                <input className="field" autoFocus value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') runProof(); }} placeholder="Input string, e.g. 1011 — empty = ε" aria-label="Input string for proof" spellCheck={false} />
                <button className="btn btn-primary" onClick={runProof}><Play size={14} /> Run proof</button>
              </div>
              <div className="field-label label">Quick inputs</div>
              <div className="chip-wrap" style={{ marginBottom: 16 }}>
                {quickInputs.map((q) => (
                  <button key={q || 'epsilon'} className="btn btn-sm mono" onClick={() => setInput(q)}>{q === '' ? 'ε' : q}</button>
                ))}
              </div>
              <AutomatonCanvas
                machine={machine}
                machineType={type}
                editable={false}
                fitKey={`proof-intro:${project.id}:${machine.states.map((s) => s.id).join(',')}`}
                showMiniMap={false}
              />
              <div className="callout purple" style={{ marginTop: 12 }}>
                Proof Studio shows five synchronized panels: the automaton, the input tokens, the execution trace, the mathematical explanation, and the verdict. Use the step controls to move forward and backward through the computation.
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const p = progress;
  const verdictTitle = freshResult.verdict;
  const VerdictIcon = verdictTitle === 'ACCEPTED' ? CheckCircle2 : verdictTitle === 'REJECTED' ? XCircle : AlertTriangle;
  const traceRows = freshResult.steps;
  const proofKey = `proof:${project.id}:${machine.states.map((s) => s.id).join(',')}`;

  return (
    <div className="proof-page">
      <div className="proof-top">
        <div className="panel-title"><Sparkles size={15} color="var(--cyan)" /> Proof Studio</div>
        <span className="badge blue">{typeLabel}</span>
        <span className="small muted hide-sm" style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project.name}</span>
        <div className="toolbar-sep" />
        <button className="icon-btn" onClick={reset} disabled={p === 0} title="Back to the initial configuration" aria-label="Reset proof to start"><RotateCcw size={15} /></button>
        <button className="icon-btn" onClick={previous} disabled={p <= 0} title="Previous step" aria-label="Previous step"><ChevronLeft size={16} /></button>
        <button className="btn btn-sm btn-primary" onClick={() => (isPlaying ? pause() : play())} disabled={max === 0} title={isPlaying ? 'Pause' : p >= max ? 'Replay from the start' : 'Play step by step'}>
          {isPlaying ? <Pause size={14} /> : <Play size={14} />} {isPlaying ? 'Pause' : p >= max ? 'Replay' : 'Play'}
        </button>
        <button className="icon-btn" onClick={next} disabled={p >= max} title="Next step" aria-label="Next step"><ChevronRight size={16} /></button>
        <span className="mono tiny muted" style={{ whiteSpace: 'nowrap' }}>step {p}/{max}</span>
        <select className="field sm hide-sm" style={{ width: 92 }} value={speedMs} onChange={(e) => useSimulationStore.getState().setSpeed(Number(e.target.value))} aria-label="Playback speed">
          <option value={1400}>Slow</option><option value={850}>Normal</option><option value={450}>Fast</option><option value={180}>Very fast</option>
        </select>
        <div className="step-pips" aria-hidden="true">
          {Array.from({ length: Math.min(max + 1, 24) }, (_, i) => <span key={i} className={`step-pip ${i < p ? 'done' : i === p ? 'current' : ''}`} />)}
        </div>
        <span className={`verdict-pill ${vClass}`}><VerdictIcon size={12} />{verdictTitle}</span>
        <div style={{ flex: 1 }} />
        <button className="btn btn-sm no-print" onClick={() => setPage('designer')} title="Open this machine in the Designer"><ArrowLeft size={14} /> Designer</button>
        <button className="btn btn-sm no-print" onClick={downloadReport} title="Download a self-contained HTML execution report"><Download size={14} /> <span className="hide-sm">Report</span></button>
        <button className="btn btn-sm no-print" onClick={() => window.print()} title="Print this page or save it as PDF"><Printer size={14} /> <span className="hide-sm">PDF</span></button>
      </div>

      <div className="proof-grid">
        <div className="col-stack">
          <section className="proof-panel">
            <div className="proof-panel-head">
              <div className="proof-panel-title"><span className="proof-panel-tag">A</span> Automaton visualization</div>
              <span className="badge purple">Final: <span className="mono">{setText(machine, freshResult.finalStates)}</span></span>
            </div>
            <div style={{ padding: 10 }}>
              <div className="proof-canvas">
                <AutomatonCanvas
                  machine={machine}
                  machineType={type}
                  editable={false}
                  fitKey={proofKey}
                  showMiniMap={false}
                  activeStateIds={view.activeStates}
                  visitedStateIds={view.visitedStates}
                  activeTransitionIds={view.activeEdges}
                  visitedTransitionIds={view.visitedEdges}
                />
                <div className="proof-legend">
                  <span><span className="legend-dot" style={{ background: 'var(--text)', boxShadow: '0 0 8px var(--text)' }} />Active state</span>
                  <span><span className="legend-dot" style={{ background: 'var(--accent)' }} />Visited state</span>
                  <span><span className="legend-dot" style={{ background: 'var(--dim)' }} />Unvisited</span>
                  {type === 'enfa' ? <span><span className="legend-dot" style={{ background: 'var(--accent)', borderRadius: 2 }} />ε-closure edge</span> : null}
                </div>
              </div>
            </div>
          </section>

          <section className="proof-panel">
            <div className="proof-panel-head">
              <div className="proof-panel-title"><span className="proof-panel-tag">B</span> Input visualization</div>
              <span className="tiny muted mono">w = {freshResult.input === '' ? 'ε' : freshResult.input}</span>
            </div>
            <div className="proof-panel-body">
              <div className="input-tokens" aria-label="Input tokens">
                {freshResult.inputSymbols.length === 0 ? (
                  <span className={`input-token epsilon ${p >= max ? 'consumed' : !isPlaying && p < max ? 'current' : ''}`}>ε</span>
                ) : (
                  freshResult.inputSymbols.map((sym, idx) => {
                    const consumed = idx < view.consumed;
                    const current = !consumed && idx === view.consumed && p < max;
                    return <span key={idx} className={`input-token ${consumed ? 'consumed' : current ? 'current' : ''}`}>{sym}</span>;
                  })
                )}
              </div>
              <div className="token-legend">
                <span><span className="legend-dot" style={{ background: 'var(--green)' }} />Consumed ({view.consumed})</span>
                <span><span className="legend-dot" style={{ background: 'var(--text)' }} />Current</span>
                <span><span className="legend-dot" style={{ background: 'var(--line)' }} />Unprocessed ({Math.max(0, freshResult.inputSymbols.length - view.consumed)})</span>
              </div>
              <div className="tiny muted" style={{ marginTop: 9 }}>
                {freshResult.steps.some((r) => r.missing) ? 'The trace stops at the first missing transition.' : view.consumed >= freshResult.inputSymbols.length ? 'All input symbols have been consumed.' : 'Use Next or Play to process the next symbol.'}
              </div>
            </div>
          </section>

          <section className="proof-panel">
            <div className="proof-panel-head">
              <div className="proof-panel-title"><span className="proof-panel-tag">E</span> Final verdict</div>
              <span className="tiny muted">computed by the engine</span>
            </div>
            <div className="proof-panel-body">
              <div className={`verdict-box ${vClass}`}>
                <VerdictIcon size={30} color={vClass === 'ACCEPTED' ? 'var(--green)' : vClass === 'REJECTED' ? 'var(--accent)' : 'var(--amber)'} />
                <div>
                  <div className="verdict-text">{verdictTitle}</div>
                  <div className="small" style={{ color: 'var(--muted)', marginTop: 3 }}>{freshResult.reason}</div>
                </div>
              </div>
              <div className="three-col" style={{ gap: 8, marginTop: 10 }}>
                <div className="inspector-card" style={{ margin: 0 }}><div className="tiny dim upper">Final state(s)</div><div className="mono" style={{ marginTop: 3, fontSize: 13 }}>{setText(machine, freshResult.finalStates)}</div></div>
                <div className="inspector-card" style={{ margin: 0 }}><div className="tiny dim upper">Initial state(s)</div><div className="mono" style={{ marginTop: 3, fontSize: 13 }}>{setText(machine, freshResult.initialStates)}</div></div>
                <div className="inspector-card" style={{ margin: 0 }}><div className="tiny dim upper">Input length</div><div className="mono" style={{ marginTop: 3, fontSize: 13 }}>|w| = {freshResult.inputSymbols.length}</div></div>
              </div>
              <div className="callout purple" style={{ marginTop: 10 }}>
                <strong>Why this verdict?</strong> After {view.consumed} of {freshResult.inputSymbols.length} symbols, {verdictTitle === 'ACCEPTED' ? 'at least one active state is accepting' : verdictTitle === 'REJECTED' ? 'no active state is accepting' : 'the computation could not be completed'}. Read the explanation and trace to see each transition that led here.
              </div>
            </div>
          </section>
        </div>

        <div className="col-stack">
          <section className="proof-panel">
            <div className="proof-panel-head">
              <div className="proof-panel-title"><span className="proof-panel-tag">C</span> Execution trace</div>
              <span className="tiny muted">click a row to jump</span>
            </div>
            <div className="table-wrap" style={{ border: 0, borderRadius: 0, borderTop: '1px solid var(--line)' }}>
              <table className="data">
                <thead>
                  <tr>
                    <th style={{ width: 52 }}>Step</th>
                    <th>Current state{type === 'dfa' ? '' : ' set'}</th>
                    <th style={{ width: 74 }}>{type === 'enfa' ? 'Read' : 'Input'}</th>
                    <th>Next state{type === 'dfa' ? '' : ' set'}</th>
                    {type === 'enfa' ? <th>ε-closure</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {traceRows.map((row, i) => {
                    const active = i === p - 1;
                    const clickable = row.to.length > 0 || row.missing || row.symbol === null;
                    const currentLabel = type === 'dfa' ? stateName(machine, row.from[0] ?? '') : setText(machine, row.from);
                    const nextLabel = row.missing ? '— no transition' : type === 'dfa' ? stateName(machine, row.to[0] ?? '') : setText(machine, row.to);
                    return (
                      <tr
                        key={i}
                        className={`${active ? 'highlight' : ''} ${clickable ? 'clickable' : ''}`}
                        style={{ opacity: i < p ? 1 : 0.55, cursor: clickable ? 'pointer' : 'default' }}
                        onClick={() => { if (clickable) setProgress(i + 1); }}
                        title={clickable ? 'Jump to the configuration after this row' : undefined}
                      >
                        <td className="mono">{i}</td>
                        <td className="mono" style={{ color: active ? 'var(--text)' : undefined }}>{currentLabel}</td>
                        <td className="mono">{row.symbol === null ? '—' : row.symbol}</td>
                        <td className="mono" style={{ color: row.missing ? 'var(--amber)' : active ? 'var(--text)' : undefined }}>{nextLabel}</td>
                        {type === 'enfa' ? <td className="mono tiny muted">{row.missing ? '—' : row.closureAfter.length ? `{${row.closureAfter.map((id) => stateName(machine, id)).join(', ')}}` : '∅'}</td> : null}
                      </tr>
                    );
                  })}
                  {traceRows.length === 0 ? <tr><td colSpan={type === 'enfa' ? 5 : 4} className="table-empty">No computation steps were executed. See the verdict for the reason.</td></tr> : null}
                </tbody>
              </table>
            </div>
            <div className="proof-panel-body" style={{ borderTop: '1px solid var(--line)', padding: '9px 12px' }}>
              <div className="tiny muted" style={{ marginBottom: 5 }}>Transition functions applied at each step</div>
              <div className="mono tiny" style={{ color: 'var(--dim)', lineHeight: 1.7 }}>
                {traceRows.slice(0, p).map((row, i) => (
                  <div key={i}>{i}. {type === 'dfa' ? `δ(${stateName(machine, row.from[0] ?? '')}, ${row.symbol ?? '—'}) = ${row.to[0] ? stateName(machine, row.to[0]) : 'undefined'}` : `${setText(machine, row.from)} --${row.symbol ?? '—'}--> ${row.missing ? '∅' : setText(machine, row.to)}`}</div>
                ))}
                {p === 0 ? <span className="dim">No transition applied yet. Step forward to read “{freshResult.inputSymbols[0] ?? 'ε'}”.</span> : null}
              </div>
            </div>
          </section>

          <section className="proof-panel">
            <div className="proof-panel-head">
              <div className="proof-panel-title"><span className="proof-panel-tag">D</span> Mathematical explanation</div>
              <span className="badge"><FileText size={11} /> generated from trace</span>
            </div>
            <div className="proof-panel-body">
              {freshResult.explanation.length > 0 ? (
                <ol className="explanation-list">
                  {freshResult.explanation.map((line, i) => <li key={i}><span className="num">{i + 1}</span><span>{line}</span></li>)}
                </ol>
              ) : (
                <div className={`callout ${vClass === 'INVALID' || vClass === 'INCOMPLETE' ? 'amber' : 'red'}`}>{freshResult.reason}</div>
              )}
              {freshResult.acceptingPath && freshResult.acceptingPath.length > 0 ? (
                <div style={{ marginTop: 13, paddingTop: 11, borderTop: '1px solid var(--line)' }}>
                  <div className="label" style={{ marginBottom: 6 }}>Accepting computation path</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5 }}>
                    {freshResult.acceptingPath.map((step, i) => (
                      <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {i > 0 ? <span className="mono tiny" style={{ color: step.via === 'ε' ? 'var(--accent)' : 'var(--text)' }}>--{step.via === 'ε' ? 'ε' : step.symbol}→</span> : null}
                        <span className={`badge ${i === freshResult.acceptingPath!.length - 1 ? 'green' : 'blue'} mono`}>{stateName(machine, step.stateId)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
              <div style={{ marginTop: 12, display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button className="btn btn-sm" onClick={runProof}><Play size={13} /> Re-run “{freshResult.input === '' ? 'ε' : freshResult.input}”</button>
                <button className="btn btn-sm btn-ghost" onClick={() => { setInput(freshResult.input); previous(); }} disabled={p <= 0}><ChevronLeft size={13} /> Inspect previous step</button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export { safeFilename };
