import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { TMTransition, TuringMachine } from '../types';
import { useAppStore } from '../store/appStore';
import { useUiStore } from '../store/uiStore';
import { createEvenBsTM, createZeroOneNTM, simulateTM, tmStateName, validateTM, type TMSimResult } from '../engine/turing';
import { EmptyState } from '../components/common/EmptyState';

function splitTapeSymbols(text: string): string[] {
  return Array.from(new Set(text.split(/[\s,]+/).filter(Boolean).flatMap((t) => (t.length === 1 ? [t] : Array.from(t)))));
}

export function TuringLabPage() {
  const current = useAppStore((s) => s.currentProject);
  const updateCurrent = useAppStore((s) => s.updateCurrent);
  const createProject = useAppStore((s) => s.createProject);
  const setPage = useAppStore((s) => s.setPage);
  const pushToast = useUiStore((s) => s.pushToast);

  const project = current && current.kind === 'tm' && current.tm ? current : null;
  const tm = project?.tm;
  const [input, setInput] = useState('0011');
  const [result, setResult] = useState<TMSimResult | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setResult(null);
    setIndex(0);
    setPlaying(false);
  }, [project?.id, tm]);

  const issues = useMemo(() => (tm ? validateTM(tm) : []), [tm]);
  const hasErrors = issues.some((i) => i.severity === 'error');

  const edit = (fn: (draft: TuringMachine) => void) => {
    updateCurrent((d) => {
      if (d.kind === 'tm' && d.tm) fn(d.tm);
    });
  };

  const makeSample = async (variant: 'zeroone' | 'even') => {
    const machine = variant === 'zeroone' ? createZeroOneNTM() : createEvenBsTM();
    const name = variant === 'zeroone' ? 'TM · 0ⁿ1ⁿ decision procedure' : 'TM · Even number of b\'s';
    await createProject({ kind: 'tm', machineType: 'tm', name, description: 'Sample deterministic Turing machine.', tm: machine });
    setInput(variant === 'zeroone' ? '0011' : 'abab');
    pushToast(`${name} created.`, 'success');
  };

  const loadIntoCurrent = (variant: 'zeroone' | 'even') => {
    if (!project) return;
    edit((d) => { Object.assign(d, variant === 'zeroone' ? createZeroOneNTM() : createEvenBsTM()); });
    setResult(null);
    pushToast('Sample machine loaded. Undo restores the previous machine.', 'success');
  };

  const run = () => {
    if (!tm || hasErrors) return;
    const r = simulateTM(tm, input);
    setResult(r);
    setIndex(0);
    setPlaying(false);
  };

  useEffect(() => {
    if (!playing || !result || result.trace.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((i) => {
        if (i >= result.trace.length - 1) { setPlaying(false); return i; }
        return i + 1;
      });
    }, 420);
    return () => window.clearInterval(timer);
  }, [playing, result]);

  if (!project || !tm) {
    return (
      <div className="page-scroll">
        <div className="page-wrap">
          <EmptyState
            icon={Cpu}
            title="No Turing machine project is open"
            action={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button className="btn btn-primary" onClick={() => void makeSample('zeroone')}><Plus size={14} /> Sample TM: 0ⁿ1ⁿ</button>
                <button className="btn" onClick={() => void makeSample('even')}>Sample TM: even number of b's</button>
                <button className="btn btn-ghost" onClick={() => setPage('projects')}>Open a project</button>
              </div>
            }
          >
            A Turing machine has an unbounded tape and a moving head. Create a sample project, then watch each read, write and head move.
          </EmptyState>
        </div>
      </div>
    );
  }

  const step = result && result.trace.length > 0 ? result.trace[Math.min(index, result.trace.length - 1)] : undefined;
  const verdict = result?.verdict ?? '';
  const vClass = verdict === 'ACCEPTED' ? 'ACCEPTED' : verdict === 'REJECTED' ? 'REJECTED' : 'LIMIT';

  const addState = () => {
    const n = tm.states.length;
    let name = `q${n}`;
    let k = n;
    while (tm.states.some((s) => s.name === name)) name = `q${++k}`;
    edit((d) => {
      d.states.push({ id: `ts_${Date.now().toString(36)}_${n}`, name, isInitial: d.states.length === 0, isAccepting: false, isRejecting: false });
    });
  };

  const addTransition = () => {
    if (tm.states.length === 0) {
      pushToast('Add at least one state before adding a transition.', 'info');
      return;
    }
    const from = tm.states.find((s) => s.isInitial)?.id ?? tm.states[0].id;
    edit((d) => {
      d.transitions.push({ id: `tt_${Date.now().toString(36)}`, from, to: from, read: d.blank, write: d.blank, move: 'R' });
    });
  };

  const patchTransition = (id: string, patch: Partial<TMTransition>) => edit((d) => {
    const t = d.transitions.find((x) => x.id === id);
    if (t) Object.assign(t, patch);
  });

  // Tape cells to show around the head and input.
  let tapeCells: number[] = [];
  if (step && tm) {
    const inputLen = Array.from(input).length;
    const keys = Object.keys(step.tape).map(Number);
    const min = Math.min(step.head, 0, ...(keys.length ? keys : [0])) - 2;
    const max = Math.max(step.head, inputLen, ...(keys.length ? keys : [0])) + 2;
    const start = Math.min(min, 0);
    const end = Math.min(max, start + 80);
    tapeCells = [];
    for (let i = start; i <= end; i++) tapeCells.push(i);
  }

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><Cpu size={12} /> Turing machines</div>
            <h1 className="section-title">Turing Machine Lab</h1>
            <p className="section-sub">{project.name} · edit states and rules, run the deterministic simulator, and inspect the tape and head at every step.</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => loadIntoCurrent('zeroone')}><RefreshCw size={14} /> Load 0ⁿ1ⁿ sample</button>
            <button className="btn" onClick={() => loadIntoCurrent('even')}><RefreshCw size={14} /> Load even-b sample</button>
          </div>
        </div>

        <div className="lab-grid">
          <div className="col-stack">
            <div className="panel">
              <div className="panel-head"><h3 className="panel-title">Definition</h3><div style={{ flex: 1 }} /><button className="btn btn-sm btn-primary" onClick={addState}><Plus size={13} /> Add state</button></div>
              <div className="panel-body">
                <div className="form-row">
                  <label className="label" htmlFor="tm-name">Project name</label>
                  <input id="tm-name" className="field" value={project.name} onChange={(e) => updateCurrent((d) => { d.name = e.target.value; }, { history: false })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 74px 92px', gap: 8 }}>
                  <div>
                    <label className="label" htmlFor="tm-sigma">Input alphabet Σ</label>
                    <input id="tm-sigma" className="field mono" value={tm.inputAlphabet.join(' ')} onChange={(e) => edit((d) => { d.inputAlphabet = splitTapeSymbols(e.target.value); })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="tm-gamma">Tape alphabet Γ</label>
                    <input id="tm-gamma" className="field mono" value={tm.tapeAlphabet.join(' ')} onChange={(e) => edit((d) => { d.tapeAlphabet = splitTapeSymbols(e.target.value); })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="tm-blank">Blank</label>
                    <input id="tm-blank" className="field mono" value={tm.blank} onChange={(e) => edit((d) => { d.blank = Array.from(e.target.value.trim())[0] ?? '⊔'; })} />
                  </div>
                  <div>
                    <label className="label" htmlFor="tm-limit">Step limit</label>
                    <input id="tm-limit" className="field mono" type="number" min={1} max={1000000} value={tm.stepLimit} onChange={(e) => edit((d) => { d.stepLimit = Math.max(1, Math.min(1000000, Math.floor(Number(e.target.value) || 1))); })} />
                  </div>
                </div>

                <div className="hr" />
                <div className="upper muted" style={{ marginBottom: 7 }}>States</div>
                {tm.states.length === 0 ? <div className="small muted">No states yet.</div> : tm.states.map((s) => (
                  <div key={s.id} style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
                    <input className="field sm mono" style={{ width: 110 }} value={s.name} aria-label="State name" onChange={(e) => edit((d) => { const st = d.states.find((x) => x.id === s.id); if (st) st.name = e.target.value; })} />
                    <label className="check-row small"><input type="radio" name="tm-initial" checked={s.isInitial} onChange={() => edit((d) => { d.states.forEach((x) => { x.isInitial = x.id === s.id; }); })} /> initial</label>
                    <label className="check-row small"><input type="checkbox" checked={s.isAccepting} onChange={(e) => edit((d) => { const st = d.states.find((x) => x.id === s.id); if (st) { st.isAccepting = e.target.checked; if (e.target.checked) st.isRejecting = false; } })} /> accept</label>
                    <label className="check-row small"><input type="checkbox" checked={s.isRejecting} onChange={(e) => edit((d) => { const st = d.states.find((x) => x.id === s.id); if (st) { st.isRejecting = e.target.checked; if (e.target.checked) st.isAccepting = false; } })} /> reject</label>
                    <div style={{ flex: 1 }} />
                    <button className="icon-btn sm danger" title="Delete state" aria-label={`Delete state ${s.name}`} onClick={() => edit((d) => { d.states = d.states.filter((x) => x.id !== s.id); d.transitions = d.transitions.filter((t) => t.from !== s.id && t.to !== s.id); })}><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="panel-head"><h3 className="panel-title">Transition rules</h3><div style={{ flex: 1 }} /><button className="btn btn-sm btn-primary" onClick={addTransition}><Plus size={13} /> Add rule</button></div>
              <div className="panel-body">
                <div className="tm-rule-row" style={{ marginBottom: 8 }}>
                  <span className="rule-head">From</span><span className="rule-head">Read</span><span className="rule-head">Write</span><span className="rule-head">Move</span><span className="rule-head">To</span><span className="rule-head" style={{ gridColumn: 'span 2' }}>Actions</span>
                </div>
                {tm.transitions.length === 0 ? <div className="small muted">No rules yet. Add one and choose what the head reads, writes and where it moves.</div> : tm.transitions.map((t) => (
                  <div key={t.id} className="tm-rule-row">
                    <select className="field sm" value={t.from} aria-label="From state" onChange={(e) => patchTransition(t.id, { from: e.target.value })}>
                      {tm.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <select className="field sm" value={t.read} aria-label="Read symbol" onChange={(e) => patchTransition(t.id, { read: e.target.value })}>
                      {tm.tapeAlphabet.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                    <select className="field sm" value={t.write} aria-label="Write symbol" onChange={(e) => patchTransition(t.id, { write: e.target.value })}>
                      {tm.tapeAlphabet.map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                    <select className="field sm" value={t.move} aria-label="Head move" onChange={(e) => patchTransition(t.id, { move: e.target.value as 'L' | 'R' })}>
                      <option value="L">L</option><option value="R">R</option>
                    </select>
                    <select className="field sm" value={t.to} aria-label="To state" onChange={(e) => patchTransition(t.id, { to: e.target.value })}>
                      {tm.states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <span className="rule-arrow" style={{ gridColumn: 'span 2', textAlign: 'right' }}>
                      <button className="icon-btn sm danger" title="Delete rule" aria-label="Delete rule" onClick={() => edit((d) => { d.transitions = d.transitions.filter((x) => x.id !== t.id); })}><Trash2 size={13} /></button>
                    </span>
                  </div>
                ))}
                <div className="small muted" style={{ marginTop: 8 }}>Rules are deterministic: a state and read symbol pair may have only one rule. If no rule matches, the machine halts and rejects.</div>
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
                    <input className="field mono" value={input} onChange={(e) => setInput(e.target.value)} placeholder="input string" aria-label="TM input" onKeyDown={(e) => { if (e.key === 'Enter') run(); }} />
                    <button className="btn btn-primary" onClick={run} disabled={hasErrors}><Play size={14} /> Run</button>
                  </div>
                </div>
                <div className="small muted" style={{ marginTop: 6 }}>Input alphabet {'{'} {tm.inputAlphabet.join(', ')} {'}'}; blank symbol <span className="mono">{tm.blank}</span>; step limit {tm.stepLimit}. The initial tape is the input followed by blanks.</div>
                {hasErrors ? <div className="callout amber" style={{ marginTop: 10 }}><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Fix the validation errors before running the machine.</div> : null}
              </div>
            </div>

            {result ? (
              <div className="panel">
                <div className="panel-head"><h3 className="panel-title">Result</h3><span className={`verdict-pill ${vClass}`}>{verdict}</span></div>
                <div className="panel-body">
                  <div className="callout" style={{ borderLeftColor: verdict === 'ACCEPTED' ? 'var(--green)' : verdict === 'REJECTED' ? 'var(--red)' : 'var(--amber)', marginBottom: 12 }}>{result.reason}</div>
                  <div className="small muted" style={{ marginBottom: 10 }}>{result.steps} step{result.steps === 1 ? '' : 's'} executed · final state {result.finalStateId ? tmStateName(tm, result.finalStateId) : '—'} · input “{result.input || 'ε'}”</div>

                  {result.trace.length > 0 && step ? (
                    <>
                      <div className="upper muted" style={{ marginBottom: 6 }}>Tape at step {step.step} · head in state {tmStateName(tm, step.stateId)}</div>
                      <div className="tape" style={{ paddingBottom: 20 }}>
                        {tapeCells.map((i) => {
                          const symbol = step.tape[String(i)] ?? tm.blank;
                          const isHead = i === step.head;
                          const cls = ['tape-cell', symbol === tm.blank ? 'blank' : '', isHead ? 'head' : '', isHead && step.write !== undefined && step.write !== tm.blank ? 'written' : ''].filter(Boolean).join(' ');
                          return <div key={i} className={cls} title={`cell ${i}`}>{symbol}</div>;
                        })}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '6px 0 12px', flexWrap: 'wrap' }}>
                        <button className="btn btn-sm" onClick={() => { setPlaying(false); setIndex((i) => Math.max(0, i - 1)); }} disabled={index === 0}><ChevronLeft size={14} /> Previous</button>
                        <button className="btn btn-sm" onClick={() => setPlaying((p) => !p)} disabled={result.trace.length <= 1}>
                          {playing ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Play</>}
                        </button>
                        <button className="btn btn-sm" onClick={() => { setPlaying(false); setIndex((i) => Math.min(result.trace.length - 1, i + 1)); }} disabled={index >= result.trace.length - 1}>Next <ChevronRight size={14} /></button>
                        <div style={{ flex: 1 }} />
                        <span className="small muted">Step {index} of {result.trace.length - 1}</span>
                      </div>

                      <div className="table-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
                        <table className="data">
                          <thead><tr><th>Step</th><th>State</th><th>Head</th><th>Action</th></tr></thead>
                          <tbody>
                            {result.trace.map((row, i) => (
                              <tr key={i} className={i === index ? 'highlight clickable' : 'clickable'} onClick={() => { setPlaying(false); setIndex(i); }}>
                                <td className="mono">{row.step}</td>
                                <td className="mono">{tmStateName(tm, row.stateId)}</td>
                                <td className="mono">{row.head}</td>
                                <td className="small">{row.note}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="small muted" style={{ marginTop: 8 }}>The tape scrolls horizontally. Blank cells show the blank symbol <span className="mono">{tm.blank}</span>; the glowing cell is under the head.</div>
                    </>
                  ) : null}

                  {verdict === 'STEP LIMIT' ? (
                    <div className="callout amber" style={{ marginTop: 10 }}>
                      <AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
                      The machine did not halt within {tm.stepLimit} steps. This is not a rejection: the machine may halt with a larger step limit. This is also why simulation alone cannot decide the halting problem.
                    </div>
                  ) : null}

                  {!result.accepted && verdict === 'REJECTED' && result.trace.length > 0 ? (
                    <div className="small muted" style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}><XCircle size={13} color="var(--accent)" /> The machine halted in a rejecting configuration.</div>
                  ) : null}
                  {result.accepted ? <div className="small muted" style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={13} color="var(--green)" /> The machine halted in an accepting configuration.</div> : null}
                </div>
              </div>
            ) : (
              <div className="panel"><div className="empty-state"><div className="empty-icon"><Cpu size={22} /></div><h3>Ready to simulate</h3><p>Enter a string over {'{'} {tm.inputAlphabet.join(', ')} {'}'} and press Run. The tape, head position and step table will appear here.</p></div></div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
