import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Binary,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { EPSILON, type PDA, type PDATransition } from '../types';
import { useAppStore } from '../store/appStore';
import { useUiStore } from '../store/uiStore';
import {
  createAnBnEmptyStackPDA,
  createAnBnPDA,
  formatPDAConfig,
  pdaStateName,
  simulatePDA,
  validatePDA,
  type PDASimResult,
} from '../engine/pda';
import { EmptyState } from '../components/common/EmptyState';

function splitSymbols(text: string): string[] {
  return Array.from(new Set(text.split(/[\s,]+/).filter(Boolean).flatMap((t) => (t.length === 1 ? [t] : Array.from(t)))));
}

export function PDALabPage() {
  const current = useAppStore((s) => s.currentProject);
  const updateCurrent = useAppStore((s) => s.updateCurrent);
  const createProject = useAppStore((s) => s.createProject);
  const setPage = useAppStore((s) => s.setPage);
  const pushToast = useUiStore((s) => s.pushToast);

  const project = current && current.kind === 'pda' && current.pda ? current : null;
  const pda = project?.pda;
  const [input, setInput] = useState('aabb');
  const [result, setResult] = useState<PDASimResult | null>(null);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<'slow' | 'normal' | 'fast'>('normal');

  useEffect(() => {
    setResult(null);
    setIndex(0);
  }, [project?.id, pda]);

  const issues = useMemo(() => (pda ? validatePDA(pda) : []), [pda]);
  const hasErrors = issues.some((i) => i.severity === 'error');

  const edit = (fn: (draft: PDA) => void) => {
    updateCurrent((d) => {
      if (d.kind === 'pda' && d.pda) fn(d.pda);
    });
  };

  const makeSample = async (variant: 'final' | 'empty') => {
    const machine = variant === 'final' ? createAnBnPDA() : createAnBnEmptyStackPDA();
    const name = variant === 'final' ? 'PDA · aⁿbⁿ by final state' : 'PDA · aⁿbⁿ by empty stack';
    await createProject({ kind: 'pda', machineType: 'pda', name, description: 'Sample pushdown automaton for aⁿbⁿ.', pda: machine });
    setInput(variant === 'final' ? 'aabb' : 'aabb');
    pushToast(`${name} created.`, 'success');
  };

  const loadIntoCurrent = (variant: 'final' | 'empty') => {
    if (!project) return;
    edit((d) => {
      const fresh = variant === 'final' ? createAnBnPDA() : createAnBnEmptyStackPDA();
      Object.assign(d, fresh);
    });
    setResult(null);
    pushToast('Sample transitions loaded. Undo restores the previous PDA.', 'success');
  };

  const run = () => {
    if (!pda || hasErrors) return;
    const r = simulatePDA(pda, input);
    setResult(r);
    setIndex(r.trace.length > 0 ? r.trace.length - 1 : 0);
  };

  const tick = (dir: 1 | -1) => {
    if (!result || result.trace.length === 0) return;
    setIndex((i) => Math.max(0, Math.min(result.trace.length - 1, i + dir)));
  };

  useEffect(() => {
    if (!result || result.trace.length <= 1) return;
    const delay = zoom === 'slow' ? 1400 : zoom === 'fast' ? 420 : 850;
    const timer = window.setInterval(() => {
      setIndex((i) => (i >= result.trace.length - 1 ? i : i + 1));
    }, delay);
    return () => window.clearInterval(timer);
  }, [result, zoom]);

  if (!project || !pda) {
    return (
      <div className="page-scroll">
        <div className="page-wrap">
          <EmptyState
            icon={Binary}
            title="No pushdown automaton project is open"
            action={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button className="btn btn-primary" onClick={() => void makeSample('final')}><Plus size={14} /> Sample PDA: aⁿbⁿ (final state)</button>
                <button className="btn" onClick={() => void makeSample('empty')}>Sample PDA: aⁿbⁿ (empty stack)</button>
                <button className="btn btn-ghost" onClick={() => setPage('projects')}>Open a project</button>
              </div>
            }
          >
            A pushdown automaton adds a stack to a finite automaton. Create a sample project, then edit its transitions and run real configurations.
          </EmptyState>
        </div>
      </div>
    );
  }

  const step = result && result.trace.length > 0 ? result.trace[Math.min(index, result.trace.length - 1)] : undefined;
  const currentConfig = step?.config;
  const activeState = currentConfig?.stateId;
  const remaining = currentConfig ? input.slice(currentConfig.inputIndex) : '';
  const verdict = result?.verdict ?? '';
  const vClass = verdict === 'ACCEPTED' ? 'ACCEPTED' : verdict === 'REJECTED' ? 'REJECTED' : 'LIMIT';

  const addState = () => {
    const n = pda.states.length;
    let name = `q${n}`;
    let k = n;
    while (pda.states.some((s) => s.name === name)) name = `q${++k}`;
    edit((d) => {
      d.states.push({ id: `p_${Date.now().toString(36)}_${n}`, name, x: 0, y: 0, isInitial: d.states.length === 0, isAccepting: false });
    });
  };

  const addTransition = () => {
    if (pda.states.length === 0) {
      pushToast('Add at least one state before adding a transition.', 'info');
      return;
    }
    const from = pda.states.find((s) => s.isInitial)?.id ?? pda.states[0].id;
    edit((d) => {
      d.transitions.push({ id: `ptr_${Date.now().toString(36)}`, from, to: from, input: EPSILON, pop: d.initialStackSymbol, push: EPSILON });
    });
  };

  const patchTransition = (id: string, patch: Partial<PDATransition>) => edit((d) => {
    const t = d.transitions.find((x) => x.id === id);
    if (t) Object.assign(t, patch);
  });

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><Binary size={12} /> Pushdown automata</div>
            <h1 className="section-title">Pushdown Automata Lab</h1>
            <p className="section-sub">{project.name} · edit states and transitions, then run the breadth-first simulator and inspect the stack at each step.</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => loadIntoCurrent('final')}><RefreshCw size={14} /> Load aⁿbⁿ (final)</button>
            <button className="btn" onClick={() => loadIntoCurrent('empty')}><RefreshCw size={14} /> Load aⁿbⁿ (empty stack)</button>
          </div>
        </div>

        <div className="lab-grid">
          <div className="col-stack">
            <div className="panel">
              <div className="panel-head"><h3 className="panel-title">Definition</h3><div style={{ flex: 1 }} /><button className="btn btn-sm btn-primary" onClick={addState}><Plus size={13} /> Add state</button></div>
              <div className="panel-body">
                <div className="form-row">
                  <label className="label" htmlFor="pda-name">Project name</label>
                  <input id="pda-name" className="field" value={project.name} onChange={(e) => updateCurrent((d) => { d.name = e.target.value; }, { history: false })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 110px', gap: 8 }}>
                  <div>
                    <label className="label" htmlFor="pda-sigma">Input alphabet Σ</label>
                    <input id="pda-sigma" className="field mono" value={pda.inputAlphabet.join(' ')} onChange={(e) => edit((d) => { d.inputAlphabet = splitSymbols(e.target.value).filter((s) => s !== EPSILON); })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="pda-gamma">Stack alphabet Γ</label>
                    <input id="pda-gamma" className="field mono" value={pda.stackAlphabet.join(' ')} onChange={(e) => edit((d) => { d.stackAlphabet = splitSymbols(e.target.value).filter((s) => s !== EPSILON); })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="pda-z0">Start stack</label>
                    <input id="pda-z0" className="field mono" value={pda.initialStackSymbol} onChange={(e) => edit((d) => { d.initialStackSymbol = Array.from(e.target.value.trim())[0] ?? 'Z'; })} />
                  </div>
                </div>
                <div className="form-row" style={{ marginTop: 10 }}>
                  <label className="label" htmlFor="pda-accept">Acceptance condition</label>
                  <select id="pda-accept" className="field" value={pda.acceptBy} onChange={(e) => edit((d) => { d.acceptBy = e.target.value as PDA['acceptBy']; })}>
                    <option value="final">By final state (consume all input and be in an accepting state)</option>
                    <option value="empty">By empty stack (consume all input and empty the stack)</option>
                  </select>
                </div>

                <div className="hr" />
                <div className="upper muted" style={{ marginBottom: 7 }}>States</div>
                {pda.states.length === 0 ? <div className="small muted">No states yet.</div> : pda.states.map((s) => (
                  <div key={s.id} style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
                    <input className="field sm mono" style={{ width: 110 }} value={s.name} aria-label="State name" onChange={(e) => edit((d) => { const st = d.states.find((x) => x.id === s.id); if (st) st.name = e.target.value; })} />
                    <label className="check-row small"><input type="radio" name="pda-initial" checked={s.isInitial} onChange={() => edit((d) => { d.states.forEach((x) => { x.isInitial = x.id === s.id; }); })} /> initial</label>
                    <label className="check-row small"><input type="checkbox" checked={s.isAccepting} onChange={(e) => edit((d) => { const st = d.states.find((x) => x.id === s.id); if (st) st.isAccepting = e.target.checked; })} /> accepting</label>
                    <div style={{ flex: 1 }} />
                    <button className="icon-btn sm danger" title="Delete state" aria-label={`Delete state ${s.name}`} onClick={() => edit((d) => { d.states = d.states.filter((x) => x.id !== s.id); d.transitions = d.transitions.filter((t) => t.from !== s.id && t.to !== s.id); })}><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="panel-head"><h3 className="panel-title">Transitions</h3><div style={{ flex: 1 }} /><button className="btn btn-sm btn-primary" onClick={addTransition}><Plus size={13} /> Add transition</button></div>
              <div className="panel-body">
                <div className="pda-rule-row" style={{ marginBottom: 8 }}>
                  <span className="rule-head">From</span><span className="rule-head">Input</span><span className="rule-head">Pop</span><span className="rule-head">Push</span><span className="rule-head">To</span><span />
                </div>
                {pda.transitions.length === 0 ? <div className="small muted">No transitions yet. Add one and choose its input, pop and push.</div> : pda.transitions.map((t) => (
                  <div key={t.id} className="pda-rule-row">
                    <select className="field sm" value={t.from} aria-label="From state" onChange={(e) => patchTransition(t.id, { from: e.target.value })}>
                      {pda.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <select className="field sm" value={t.input} aria-label="Input symbol" onChange={(e) => patchTransition(t.id, { input: e.target.value })}>
                      <option value={EPSILON}>ε</option>
                      {pda.inputAlphabet.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                    <select className="field sm" value={t.pop} aria-label="Pop symbol" onChange={(e) => patchTransition(t.id, { pop: e.target.value })}>
                      <option value={EPSILON}>ε</option>
                      {pda.stackAlphabet.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                    <input className="field sm mono" value={t.push} aria-label="Push string" placeholder="ε" onChange={(e) => patchTransition(t.id, { push: e.target.value })} />
                    <select className="field sm" value={t.to} aria-label="To state" onChange={(e) => patchTransition(t.id, { to: e.target.value })}>
                      {pda.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <button className="icon-btn sm danger" title="Delete transition" aria-label="Delete transition" onClick={() => edit((d) => { d.transitions = d.transitions.filter((x) => x.id !== t.id); })}><Trash2 size={13} /></button>
                  </div>
                ))}
                <div className="small muted" style={{ marginTop: 8 }}>A transition reads <span className="mono">input</span> (or ε), pops the top symbol (ε = do not inspect), and pushes the push string with its leftmost symbol on top. Use <span className="mono">ε</span> for no push.</div>
              </div>
            </div>
            {issues.length > 0 ? (
              <div className="panel">
                <div className="panel-head"><h3 className="panel-title"><AlertTriangle size={14} color="var(--amber)" /> Validation</h3></div>
                <div className="panel-body">
                  {issues.map((i, n) => <div key={n} className={`issue-row ${i.severity}`}><AlertTriangle size={13} /><span>{i.message}</span></div>)}
                </div>
              </div>
            ) : null}
          </div>

          <div className="col-stack">
            <div className="panel">
              <div className="panel-head"><h3 className="panel-title"><Play size={14} color="var(--cyan)" /> Simulation</h3></div>
              <div className="panel-body">
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <div className="input-group" style={{ maxWidth: 'none', flex: '1 1 160px' }}>
                    <input className="field mono" value={input} onChange={(e) => setInput(e.target.value)} placeholder="input string" aria-label="PDA input" onKeyDown={(e) => { if (e.key === 'Enter') run(); }} />
                    <button className="btn btn-primary" onClick={run} disabled={hasErrors}><Play size={14} /> Run</button>
                  </div>
                  <select className="field" style={{ width: 110 }} value={zoom} onChange={(e) => setZoom(e.target.value as typeof zoom)} aria-label="Playback speed">
                    <option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option>
                  </select>
                </div>
                <div className="small muted" style={{ marginTop: 6 }}>Empty input tests ε. The simulator uses breadth-first search over configurations and reports the shortest accepting computation.</div>
                {hasErrors ? <div className="callout amber" style={{ marginTop: 10 }}><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Fix the validation errors before running the PDA.</div> : null}
              </div>
            </div>

            {result ? (
              <div className="panel">
                <div className="panel-head">
                  <h3 className="panel-title">Result</h3>
                  <span className={`verdict-pill ${vClass}`}>{verdict}</span>
                </div>
                <div className="panel-body">
                  <div className="callout" style={{ borderLeftColor: verdict === 'ACCEPTED' ? 'var(--green)' : verdict === 'REJECTED' ? 'var(--red)' : 'var(--amber)', marginBottom: 12 }}>{result.reason}</div>
                  <div className="small muted" style={{ marginBottom: 10 }}>Explored {result.explored} configuration{result.explored === 1 ? '' : 's'} · accepts by {result.acceptance === 'final' ? 'final state' : 'empty stack'} · input “{result.input || 'ε'}”</div>

                  {result.trace.length > 0 && currentConfig ? (
                    <>
                      <div className="machine-strip" style={{ marginBottom: 12 }}>
                        {pda.states.map((s) => (
                          <span key={s.id} className={`pda-state ${s.isAccepting ? 'accepting' : ''} ${s.id === activeState ? 'active' : ''}`}>
                            {s.isInitial ? <span className="initial-mark" /> : null}{s.name}
                          </span>
                        ))}
                      </div>
                      <div className="two-col">
                        <div>
                          <div className="upper muted" style={{ marginBottom: 6 }}>Stack (top first)</div>
                          <div className="stack-wrap">
                            {currentConfig.stack.length === 0 ? <div className="stack-empty">Stack is empty</div> : currentConfig.stack.map((sym, i) => (
                              <div key={`${i}-${sym}`} className={`stack-cell ${i === 0 ? 'top' : ''}`}>{sym}</div>
                            ))}
                            <div className="stack-floor" />
                          </div>
                        </div>
                        <div>
                          <div className="upper muted" style={{ marginBottom: 6 }}>Configuration</div>
                          <div className="kyr mono" style={{ fontFamily: 'var(--mono)', fontSize: 13, padding: 10, borderRadius: 8, border: '1px solid var(--line)', background: 'var(--panel)' }}>
                            {formatPDAConfig(pda, currentConfig, Array.from(input))}
                          </div>
                          <div className="kv" style={{ marginTop: 8 }}><span className="k">State</span><span className="v">{pdaStateName(pda, currentConfig.stateId)}</span></div>
                          <div className="kv"><span className="k">Unread input</span><span className="v">{remaining || 'ε'}</span></div>
                          <div className="kv"><span className="k">Step</span><span className="v">{index} / {result.trace.length - 1}</span></div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '12px 0' }}>
                        <button className="btn btn-sm" onClick={() => tick(-1)} disabled={index === 0}><ChevronLeft size={14} /> Previous</button>
                        <button className="btn btn-sm" onClick={() => tick(1)} disabled={index >= result.trace.length - 1}>Next <ChevronRight size={14} /></button>
                        <div style={{ flex: 1 }} />
                        <span className="small muted">Step {index + 1} of {result.trace.length}</span>
                      </div>

                      <div className="table-wrap">
                        <table className="data">
                          <thead><tr><th>#</th><th>Transition</th><th>Stack before</th><th>Stack after</th><th>Configuration</th></tr></thead>
                          <tbody>
                            {result.trace.map((row, i) => (
                              <tr key={i} className={i === index ? 'highlight clickable' : 'clickable'} onClick={() => setIndex(i)}>
                                <td className="mono">{i}</td>
                                <td className="mono">{row.action}</td>
                                <td className="mono">{row.stackBefore.join('') || 'ε'}</td>
                                <td className="mono">{row.stackAfter.join('') || 'ε'}</td>
                                <td className="mono">{formatPDAConfig(pda, row.config, Array.from(input))}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <div className={`verdict-box ${vClass}`}>
                      {verdict === 'ACCEPTED' ? <CheckCircle2 size={20} color="var(--green)" /> : <XCircle size={20} color="var(--accent)" />}
                      <div><div className="verdict-text">{verdict}</div><div className="small muted">{result.trace.length === 0 ? 'No accepting computation was found, so there is no accepting trace to display.' : 'The trace has a single configuration.'}</div></div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="panel"><div className="empty-state"><div className="empty-icon"><Binary size={22} /></div><h3>Ready to simulate</h3><p>Enter a string over {'{'} {pda.inputAlphabet.join(', ')} {'}'} and press Run. The accepting trace, stack and configurations will appear here.</p></div></div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
