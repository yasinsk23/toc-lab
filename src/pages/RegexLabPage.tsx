import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, Regex as RegexIcon, Settings2, XCircle } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useUiStore } from '../store/uiStore';
import { parseRegex, regexAlphabet, regexToNfa, RegexSyntaxError } from '../engine/regex';
import { simulateAutomaton, stateName } from '../engine/automata';
import { AutomatonCanvas } from '../components/workspace/AutomatonCanvas';

const EXAMPLES: { label: string; regex: string }[] = [
  { label: 'Contains ab', regex: '(a|b)*ab(a|b)*' },
  { label: 'Ends in 1', regex: '(0|1)*1' },
  { label: 'Even number of 1s', regex: '(0|10*1)*' },
  { label: 'a followed by b or c', regex: 'a(b|c)' },
  { label: 'At least one a', regex: 'b*ab*' },
  { label: 'Empty string only', regex: 'ε' },
];

function wordsUpTo(alphabet: string[], maxLen: number, cap = 60): string[] {
  const out = [''];
  let layer = [''];
  for (let len = 1; len <= maxLen && out.length < cap; len++) {
    const next: string[] = [];
    for (const w of layer) for (const a of alphabet) next.push(w + a);
    for (const w of next) {
      if (out.length < cap) out.push(w);
    }
    layer = next;
  }
  return out;
}

export function RegexLabPage() {
  const replaceAutomaton = useAppStore((s) => s.replaceAutomaton);
  const createProject = useAppStore((s) => s.createProject);
  const setPage = useAppStore((s) => s.setPage);
  const current = useAppStore((s) => s.currentProject);
  const pushToast = useUiStore((s) => s.pushToast);

  const [source, setSource] = useState('(a|b)*ab');
  const [testInput, setTestInput] = useState('aab');
  const [built, setBuilt] = useState<{ source: string; machine: ReturnType<typeof regexToNfa>['machine']; steps: { title: string; detail: string; statesAdded: number }[]; explanation: string[]; alphabet: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const build = () => {
    setError(null);
    try {
      const ast = parseRegex(source);
      const r = regexToNfa(source);
      setBuilt({ source, machine: r.machine, steps: r.steps, explanation: r.explanation, alphabet: regexAlphabet(ast) });
    } catch (e) {
      setBuilt(null);
      let msg = 'The expression could not be parsed.';
      if (e instanceof RegexSyntaxError) {
        const caret = ' '.repeat(Math.max(0, e.position)) + '^';
        msg = `${e.message}\n${source}\n${caret}`;
      }
      setError(msg);
    }
  };

  const sim = useMemo(() => {
    if (!built) return null;
    return simulateAutomaton(built.machine, 'enfa', testInput);
  }, [built, testInput]);

  const acceptedWords = useMemo(() => {
    if (!built) return [];
    return wordsUpTo(built.alphabet, 3, 40).map((w) => ({ w, accepted: simulateAutomaton(built.machine, 'enfa', w).accepted }));
  }, [built]);

  const useMachine = async () => {
    if (!built) return;
    if (current && current.kind === 'automaton') {
      replaceAutomaton('enfa', built.machine, { name: current.sample ? `Regex · ${built.source}` : current.name });
      pushToast('The ε-NFA was loaded into the current project. Undo restores the previous machine.', 'success');
    } else {
      await createProject({ kind: 'automaton', machineType: 'enfa', name: `Regex · ${built.source}`, automaton: built.machine });
      pushToast('A new ε-NFA project was created from the expression.', 'success');
    }
    setPage('designer');
  };

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><RegexIcon size={12} /> Regular expressions</div>
            <h1 className="section-title">Regular Expression Lab</h1>
            <p className="section-sub">Parse a regular expression, build its ε-NFA by Thompson construction, and test real words against the machine.</p>
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 16 }}>
          <div className="panel-head"><h3 className="panel-title"><RegexIcon size={14} color="var(--cyan)" /> Expression</h3></div>
          <div className="panel-body">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input className="field mono" style={{ flex: '1 1 300px', fontSize: 14 }} value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. (a|b)*ab" aria-label="Regular expression" onKeyDown={(e) => { if (e.key === 'Enter') build(); }} />
              <button className="btn btn-primary" onClick={build}><Play size={14} /> Parse and build</button>
            </div>
            <div className="small muted" style={{ marginTop: 9, lineHeight: 1.7 }}>
              Operators: <code>|</code> or <code>∪</code> (union), implicit or <code>·</code> (concatenation), <code>*</code> (star), <code>+</code> (one or more), <code>?</code> (optional), <code>ε</code>, <code>∅</code>, parentheses, and backslash escapes such as <code>\|</code> or <code>\*</code>.
            </div>
            <div className="chip-wrap" style={{ marginTop: 10 }}>
              {EXAMPLES.map((ex) => (
                <button key={ex.label} className="btn btn-sm" onClick={() => { setSource(ex.regex); setBuilt(null); setError(null); }} title={ex.regex}>{ex.label}</button>
              ))}
            </div>
          </div>
        </div>

        {error ? (
          <div className="callout red" style={{ marginBottom: 16, whiteSpace: 'pre-wrap' }}><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} /><strong>Syntax error.</strong> {error}</div>
        ) : null}

        {!built && !error ? (
          <div className="panel"><div className="empty-state"><div className="empty-icon"><RegexIcon size={22} /></div><h3>No expression has been built yet</h3><p>Press “Parse and build” to create the ε-NFA, or pick one of the examples above.</p></div></div>
        ) : null}

        {built ? (
          <>
            <div className="callout green" style={{ marginBottom: 14 }}>
              <CheckCircle2 size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
              Parsed <strong className="mono">{built.source}</strong>. Alphabet Σ = {'{'} {built.alphabet.join(', ') || '∅'} {'}'}. The ε-NFA has {built.machine.states.length} states and {built.machine.transitions.length} transitions.
            </div>

            <div className="panel" style={{ marginBottom: 16 }}>
              <div className="panel-head">
                <h3 className="panel-title"><Settings2 size={14} color="var(--cyan)" /> Thompson ε-NFA</h3>
                <span className="badge purple">ε-NFA</span>
                <div style={{ flex: 1 }} />
                <button className="btn btn-sm btn-primary" onClick={() => void useMachine()}>Open in Designer</button>
              </div>
              <div className="panel-body">
                <div style={{ height: 360, borderRadius: 9, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--bg)' }}>
                  <AutomatonCanvas machine={built.machine} machineType="enfa" fitKey={`regex-${built.source}-${built.machine.states.length}`} showMiniMap={false} exportName="regex-nfa" />
                </div>
              </div>
            </div>

            <div className="two-col">
              <div className="col-stack">
                <div className="panel">
                  <div className="panel-head"><h3 className="panel-title"><Play size={14} color="var(--cyan)" /> Test a word</h3></div>
                  <div className="panel-body">
                    <div className="input-group" style={{ maxWidth: 'none' }}>
                      <input className="field mono" value={testInput} onChange={(e) => setTestInput(e.target.value)} placeholder="word to test" aria-label="Test word" />
                    </div>
                    <div className="small muted" style={{ marginTop: 6 }}>Empty input tests ε. Symbols outside Σ give INVALID INPUT instead of a verdict.</div>
                    {sim ? (
                      <div style={{ marginTop: 12 }}>
                        <div className={`verdict-box ${sim.verdict === 'ACCEPTED' ? 'ACCEPTED' : sim.verdict === 'REJECTED' ? 'REJECTED' : 'INCOMPLETE'}`}>
                          {sim.verdict === 'ACCEPTED' ? <CheckCircle2 size={20} color="var(--green)" /> : sim.verdict === 'REJECTED' ? <XCircle size={20} color="var(--accent)" /> : <AlertTriangle size={20} color="var(--amber)" />}
                          <div>
                            <div className="verdict-text">{sim.verdict}</div>
                            <div className="small muted">{sim.reason}</div>
                          </div>
                        </div>
                        <div className="table-wrap" style={{ marginTop: 10 }}>
                          <table className="data">
                            <thead><tr><th>Step</th><th>Read</th><th>Active set</th></tr></thead>
                            <tbody>
                              {sim.steps.map((row, i) => (
                                <tr key={i}>
                                  <td className="mono">{i}</td>
                                  <td className="mono">{row.symbol ?? 'ε'}</td>
                                  <td className="mono">{row.to.length ? `{${row.to.map((id) => stateName(built.machine, id)).join(', ')}}` : '∅'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-head"><h3 className="panel-title">Short accepted words</h3><span className="small muted">All words up to length 3 over Σ</span></div>
                  <div className="panel-body">
                    <div className="chip-wrap">
                      {acceptedWords.filter((x) => x.accepted).map((x) => (
                        <span key={x.w} className="sym-chip" style={{ borderColor: 'color-mix(in srgb, var(--green) 40%, transparent)', color: 'var(--green)' }}>{x.w || 'ε'}</span>
                      ))}
                      {acceptedWords.every((x) => !x.accepted) ? <span className="small muted">No word of length 0 to 3 is accepted.</span> : null}
                    </div>
                    <div className="small muted" style={{ marginTop: 10 }}>
                      Rejected: {acceptedWords.filter((x) => !x.accepted).map((x) => x.w || 'ε').join(', ') || 'none'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-stack">
                <div className="panel">
                  <div className="panel-head"><h3 className="panel-title">Construction steps</h3></div>
                  <div className="panel-body" style={{ maxHeight: 320, overflowY: 'auto' }}>
                    {built.steps.map((s, i) => (
                      <div key={i} className="trace-line">
                        <span className="trace-step-no">{i + 1}</span>
                        <div>
                          <div className="mono" style={{ fontSize: 12, color: 'var(--text)' }}>{s.title}</div>
                          <div className="small muted">{s.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="panel">
                  <div className="panel-head"><h3 className="panel-title">Why the construction is correct</h3></div>
                  <div className="panel-body">
                    <ul className="explanation-list">
                      {built.explanation.map((line, i) => (
                        <li key={i}><span className="num">{i + 1}</span><span>{line}</span></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
