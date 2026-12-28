import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Braces,
  CheckCircle2,
  CircleDot,
  Info,
  Minimize2,
  Play,
  RefreshCw,
  Regex,
  Workflow,
} from 'lucide-react';
import type { Automaton, ConversionId, MachineType } from '../types';
import { useAppStore } from '../store/appStore';
import { useUiStore } from '../store/uiStore';
import {
  ConversionError,
  checkEquivalence,
  dfaToRegex,
  enfaToNfa,
  minimizeDFA,
  nfaToDfa,
} from '../engine/conversions';
import { parseRegex, regexAlphabet, regexToNfa, RegexSyntaxError } from '../engine/regex';
import { AutomatonCanvas } from '../components/workspace/AutomatonCanvas';
import {
  sampleContains11,
  sampleContainsAB,
  sampleEnfaEndsWithA,
  sampleEndsWith1,
  sampleMinimizeMe,
} from '../data/samples';

const TABS: { id: ConversionId; label: string; icon: typeof Workflow; needs: string; desc: string }[] = [
  { id: 'nfa-to-dfa', label: 'NFA → DFA', icon: Workflow, needs: 'NFA or ε-NFA', desc: 'Subset construction. Each DFA state is a set of NFA states. The empty set becomes an explicit dead state when it is reached.' },
  { id: 'enfa-to-nfa', label: 'ε-NFA → NFA', icon: ArrowLeftRight, needs: 'ε-NFA', desc: 'Adds a fresh initial state and folds ε-closures before and after every move, so no ε-transitions remain.' },
  { id: 'enfa-to-dfa', label: 'ε-NFA → DFA', icon: ArrowRight, needs: 'ε-NFA', desc: 'Runs subset construction directly on the ε-NFA, closing every subset under ε.' },
  { id: 'minimize', label: 'Minimize DFA', icon: Minimize2, needs: 'complete DFA', desc: 'Removes unreachable states, then refines the accepting / non-accepting partition until it is stable.' },
  { id: 'dfa-to-regex', label: 'DFA → Regex', icon: Regex, needs: 'DFA', desc: 'State elimination on a generalized NFA. Each step records the eliminated state, its loop and every new route.' },
  { id: 'regex-to-nfa', label: 'Regex → ε-NFA', icon: Braces, needs: 'a regular expression', desc: 'Parses the expression and applies Thompson construction fragment by fragment.' },
];

type StepView = { title: string; detail: string; routes?: { from: string; to: string; regex: string }[] };

type AnyResult =
  | { kind: 'nfa-to-dfa'; machine: Automaton; machineType: MachineType; steps: StepView[]; explanation: string[] }
  | { kind: 'enfa-to-nfa'; machine: Automaton; machineType: MachineType; steps: StepView[]; explanation: string[] }
  | { kind: 'enfa-to-dfa'; machine: Automaton; machineType: MachineType; steps: StepView[]; explanation: string[] }
  | { kind: 'minimize'; machine: Automaton; machineType: MachineType; steps: StepView[]; explanation: string[] }
  | { kind: 'dfa-to-regex'; regex: string; steps: StepView[]; explanation: string[] }
  | { kind: 'regex-to-nfa'; machine: Automaton; machineType: MachineType; steps: StepView[]; explanation: string[] };

function testStrings(alphabet: string[], maxLen = 4, cap = 160): string[] {
  const out: string[] = [''];
  let layer: string[] = [''];
  for (let len = 1; len <= maxLen && out.length < cap; len++) {
    const next: string[] = [];
    for (const w of layer) for (const a of alphabet) next.push(w + a);
    for (const w of next) {
      if (out.length >= cap) break;
      out.push(w);
    }
    layer = next;
  }
  return out;
}

export function ConversionLabPage() {
  const current = useAppStore((s) => s.currentProject);
  const replaceAutomaton = useAppStore((s) => s.replaceAutomaton);
  const setPage = useAppStore((s) => s.setPage);
  const createProject = useAppStore((s) => s.createProject);
  const tab = useUiStore((s) => s.conversionTab);
  const setTab = useUiStore((s) => s.setConversionTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const [regexText, setRegexText] = useState('(a|b)*ab');
  const [result, setResult] = useState<AnyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<string | null>(null);

  const project = current && current.kind === 'automaton' && current.automaton ? current : null;
  const machine = project?.automaton;
  const sourceType: MachineType = project?.machineType === 'nfa' || project?.machineType === 'enfa' ? project.machineType : 'dfa';
  const tabInfo = TABS.find((t) => t.id === tab)!;

  const sourceIssues = useMemo(() => {
    if (!machine) return [] as string[];
    if (tab === 'nfa-to-dfa') return sourceType === 'dfa' ? ['The current machine is a DFA. Subset construction still works, but it is designed for an NFA or ε-NFA.'] : [];
    if (tab === 'enfa-to-nfa' || tab === 'enfa-to-dfa') return sourceType === 'enfa' ? [] : ['This conversion needs an ε-NFA. Switch the machine type to ε-NFA or load the sample.'];
    if (tab === 'minimize' || tab === 'dfa-to-regex') return sourceType === 'dfa' ? [] : ['This conversion needs a DFA. Switch the machine type to DFA or load the sample.'];
    return [];
  }, [machine, sourceType, tab]);

  const loadSample = async () => {
    let target: { type: MachineType; machine: Automaton; name: string };
    if (tab === 'nfa-to-dfa') target = { type: 'nfa', machine: sampleContainsAB(), name: 'NFA · Strings containing ab' };
    else if (tab === 'enfa-to-nfa' || tab === 'enfa-to-dfa') target = { type: 'enfa', machine: sampleEnfaEndsWithA(), name: 'ε-NFA · Strings ending in a' };
    else if (tab === 'minimize') target = { type: 'dfa', machine: sampleMinimizeMe(), name: 'DFA · Minimization example' };
    else target = { type: 'dfa', machine: sampleContains11(), name: 'DFA · Strings containing 11' };
    setResult(null);
    setError(null);
    setVerified(null);
    if (project) {
      replaceAutomaton(target.type, target.machine, { name: project.sample ? target.name : project.name });
      pushToast('Sample loaded into the current project. Undo restores the previous machine.', 'success');
    } else {
      await createProject({ kind: 'automaton', machineType: target.type, name: target.name, automaton: target.machine });
      pushToast('Sample project created.', 'success');
    }
  };

  const run = () => {
    setError(null);
    setVerified(null);
    setResult(null);
    try {
      if (tab === 'regex-to-nfa') {
        const parsed = parseRegex(regexText);
        const built = regexToNfa(regexText);
        setResult({ kind: 'regex-to-nfa', machine: built.machine, machineType: 'enfa', steps: built.steps.map((s) => ({ title: s.title, detail: s.detail })), explanation: built.explanation });
        pushToast(`Built an ε-NFA with ${built.machine.states.length} states over Σ = {${regexAlphabet(parsed).join(', ') || '∅'}}.`, 'success');
        return;
      }
      if (!machine) {
        setError('No automaton project is open. Load the sample for this conversion first.');
        return;
      }
      const alphabet = [...machine.alphabet];
      if (tab === 'nfa-to-dfa') {
        const r = nfaToDfa(machine, sourceType);
        const diff = checkEquivalence(machine, sourceType, r.machine, 'dfa', testStrings(alphabet));
        setVerified(diff.length === 0 ? `Verified: source and result agree on ${testStrings(alphabet).length} test strings (all words up to length 4).` : `Warning: the machines differ on ${diff.length} test strings, for example "${diff[0]}".`);
        setResult({ kind: 'nfa-to-dfa', machine: r.machine, machineType: 'dfa', steps: r.steps.map((s) => ({ title: `${s.name} = {${s.subset.map((id) => machine.states.find((x) => x.id === id)?.name ?? id).join(', ') || '∅'}}`, detail: `${s.isInitial ? 'Initial · ' : ''}${s.isAccepting ? 'Accepting · ' : ''}${s.moves.map((m) => `${m.symbol} → ${m.target}`).join(', ') || 'no outgoing moves'}` })), explanation: r.explanation });
      } else if (tab === 'enfa-to-nfa') {
        const r = enfaToNfa(machine);
        const diff = checkEquivalence(machine, 'enfa', r.machine, 'nfa', testStrings(alphabet));
        setVerified(diff.length === 0 ? `Verified: source and result agree on ${testStrings(alphabet).length} test strings (all words up to length 4).` : `Warning: the machines differ on "${diff[0]}".`);
        setResult({ kind: 'enfa-to-nfa', machine: r.machine, machineType: 'nfa', steps: r.steps, explanation: r.explanation });
      } else if (tab === 'enfa-to-dfa') {
        const r = nfaToDfa(machine, 'enfa');
        const diff = checkEquivalence(machine, 'enfa', r.machine, 'dfa', testStrings(alphabet));
        setVerified(diff.length === 0 ? `Verified: source and result agree on ${testStrings(alphabet).length} test strings (all words up to length 4).` : `Warning: the machines differ on "${diff[0]}".`);
        setResult({ kind: 'enfa-to-dfa', machine: r.machine, machineType: 'dfa', steps: r.steps.map((s) => ({ title: `${s.name} = {${s.subset.map((id) => machine.states.find((x) => x.id === id)?.name ?? id).join(', ') || '∅'}}`, detail: `${s.isInitial ? 'Initial · ' : ''}${s.isAccepting ? 'Accepting · ' : ''}${s.moves.map((m) => `${m.symbol} → ${m.target}`).join(', ') || 'no outgoing moves'}` })), explanation: r.explanation });
      } else if (tab === 'minimize') {
        const r = minimizeDFA(machine);
        const words = testStrings(alphabet);
        const diff = checkEquivalence(machine, 'dfa', r.machine, 'dfa', words);
        setVerified(diff.length === 0 ? `Verified: the minimized DFA accepts the same words on ${words.length} test strings. ${r.removedCount} state${r.removedCount === 1 ? '' : 's'} removed${r.unreachable.length ? ` (unreachable: ${r.unreachable.join(', ')})` : ''}.` : `Warning: the machines differ on "${diff[0]}".`);
        setResult({ kind: 'minimize', machine: r.machine, machineType: 'dfa', steps: r.stages.map((s) => ({ title: s.title, detail: `${s.detail} Groups: ${s.groups.map((g) => g.name).join(' | ')}` })), explanation: r.explanation });
      } else if (tab === 'dfa-to-regex') {
        const r = dfaToRegex(machine);
        let verifiedMsg = '';
        try {
          const back = nfaToDfa(regexToNfa(r.regex).machine, 'enfa');
          const words = testStrings(alphabet);
          const diff = checkEquivalence(machine, 'dfa', back.machine, 'dfa', words);
          verifiedMsg = diff.length === 0 ? `Verified: the expression converted back to a DFA agrees with the source on ${words.length} test strings.` : `Warning: rebuilding a DFA from the expression differs on "${diff[0]}".`;
        } catch {
          verifiedMsg = 'The expression could not be rebuilt for verification.';
        }
        setVerified(verifiedMsg);
        setResult({ kind: 'dfa-to-regex', regex: r.regex, steps: r.steps.map((s) => ({ title: `Eliminate ${s.eliminated}`, detail: `Loop expression on ${s.eliminated}: ${s.loop}. Remaining states: ${s.remaining.join(', ') || 'none'}. Expression so far: ${s.expression}`, routes: s.routes })), explanation: r.explanation });
      }
    } catch (e) {
      if (e instanceof ConversionError || e instanceof RegexSyntaxError) setError(e.message);
      else if (e instanceof Error) setError(e.message);
      else setError('The conversion failed.');
    }
  };

  const resultMachine = result && result.kind !== 'dfa-to-regex' ? result.machine : null;
  const resultType: MachineType = result && result.kind !== 'dfa-to-regex' ? result.machineType : 'nfa';

  const useResult = () => {
    if (!resultMachine) return;
    if (!project) {
      void createProject({ kind: 'automaton', machineType: resultType, name: 'Converted machine', automaton: resultMachine }).then(() => setPage('designer'));
      return;
    }
    replaceAutomaton(resultType, resultMachine, { name: `${project.name} (converted)` });
    pushToast('Converted machine loaded into the current project. Undo restores the previous machine.', 'success');
  };

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><ArrowLeftRight size={12} /> Algorithms on real machines</div>
            <h1 className="section-title">Conversion Lab</h1>
            <p className="section-sub">Run the standard constructions on your current automaton. Every step is recorded and the result is checked on real test words.</p>
          </div>
          <button className="btn" onClick={() => void loadSample()}><RefreshCw size={14} /> Load sample for this conversion</button>
        </div>

        <div className="tabs" style={{ marginBottom: 16 }}>
          {TABS.map((t) => (
            <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => { setTab(t.id); setResult(null); setError(null); setVerified(null); }}>
              <t.icon size={13} /> {t.label}
            </button>
          ))}
        </div>

        <div className="callout" style={{ marginBottom: 16 }}><Info size={14} style={{ verticalAlign: -2, marginRight: 6 }} /><strong>{tabInfo.label}</strong> · needs {tabInfo.needs}. {tabInfo.desc}</div>

        {tab === 'regex-to-nfa' ? (
          <div className="panel" style={{ marginBottom: 16 }}>
            <div className="panel-head"><h3 className="panel-title"><Braces size={14} color="var(--cyan)" /> Regular expression</h3></div>
            <div className="panel-body">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input className="field mono" style={{ flex: '1 1 280px' }} value={regexText} onChange={(e) => setRegexText(e.target.value)} placeholder="e.g. (a|b)*ab" aria-label="Regular expression" onKeyDown={(e) => { if (e.key === 'Enter') run(); }} />
                <button className="btn btn-primary" onClick={run}><Play size={14} /> Build ε-NFA</button>
              </div>
              <div className="small muted" style={{ marginTop: 8 }}>Operators: <code>|</code> or <code>∪</code> union, implicit or <code>·</code> concatenation, <code>*</code> star, <code>+</code> plus, <code>?</code> optional, <code>ε</code>, <code>∅</code>, parentheses, and backslash escapes such as <code>\|</code>.</div>
            </div>
          </div>
        ) : (
          <div className="panel" style={{ marginBottom: 16 }}>
            <div className="panel-head">
              <h3 className="panel-title"><CircleDot size={14} color="var(--cyan)" /> Source machine</h3>
              <div style={{ flex: 1 }} />
              {project ? <><span className="badge blue">{sourceType === 'enfa' ? 'ε-NFA' : sourceType.toUpperCase()}</span><span className="small muted">{project.name}</span></> : null}
              <button className="btn btn-sm btn-primary" onClick={run} disabled={!machine}><Play size={13} /> Run {tabInfo.label}</button>
            </div>
            <div className="panel-body">
              {!project || !machine ? (
                <div className="callout amber"><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} /> No automaton project is open. Use “Load sample for this conversion”, or create a machine in the Designer.</div>
              ) : (
                <>
                  {sourceIssues.length > 0 ? <div className="callout amber" style={{ marginBottom: 10 }}><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{sourceIssues[0]}</div> : null}
                  <div style={{ height: 280, borderRadius: 9, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--bg)' }}>
                    <AutomatonCanvas machine={machine} machineType={sourceType} fitKey={`conv-src-${project.id}-${machine.states.length}`} showMiniMap={false} exportName={`${project.name}-source`} />
                  </div>
                </>
              )}
              {error ? <div className="callout red" style={{ marginTop: 12 }}><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{error}</div> : null}
            </div>
          </div>
        )}

        {error && tab === 'regex-to-nfa' ? <div className="callout red" style={{ marginBottom: 16 }}><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{error}</div> : null}

        {result ? (
          <>
            {verified ? (
              <div className={`callout ${verified.startsWith('Warning') ? 'amber' : 'green'}`} style={{ marginBottom: 14 }}>
                {verified.startsWith('Warning') ? <AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} /> : <CheckCircle2 size={14} style={{ verticalAlign: -2, marginRight: 6 }} />}
                {verified}
              </div>
            ) : null}

            {result.kind === 'dfa-to-regex' ? (
              <div className="panel" style={{ marginBottom: 16 }}>
                <div className="panel-head"><h3 className="panel-title"><Regex size={14} color="var(--cyan)" /> Resulting regular expression</h3></div>
                <div className="panel-body">
                  <div className="math-block mono" style={{ fontSize: 15, wordBreak: 'break-all' }}>{result.regex}</div>
                  <div className="small muted">You can copy this expression into the Regular Expression tab to rebuild a machine from it.</div>
                </div>
              </div>
            ) : (
              <div className="panel" style={{ marginBottom: 16 }}>
                <div className="panel-head">
                  <h3 className="panel-title"><Workflow size={14} color="var(--cyan)" /> Resulting machine</h3>
                  <span className="badge blue">{resultType === 'enfa' ? 'ε-NFA' : resultType.toUpperCase()}</span>
                  <div style={{ flex: 1 }} />
                  <button className="btn btn-sm" onClick={() => { useResult(); setPage('designer'); }} disabled={!resultMachine}>Use in Designer</button>
                </div>
                <div className="panel-body">
                  <div style={{ height: 320, borderRadius: 9, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--bg)' }}>
                    <AutomatonCanvas machine={result.machine} machineType={result.machineType} fitKey={`conv-res-${result.machine.states.length}-${result.machine.transitions.length}`} showMiniMap={false} exportName="conversion-result" />
                  </div>
                  <div className="small muted" style={{ marginTop: 8 }}>{result.machine.states.length} states · {result.machine.transitions.length} transitions · Σ = {'{'} {result.machine.alphabet.join(', ')} {'}'}</div>
                </div>
              </div>
            )}

            <div className="two-col">
              <div className="panel">
                <div className="panel-head"><h3 className="panel-title"><Play size={14} color="var(--cyan)" /> Construction steps</h3></div>
                <div className="panel-body" style={{ maxHeight: 380, overflowY: 'auto' }}>
                  {result.steps.length === 0 ? <div className="small muted">No steps were recorded.</div> : result.steps.map((s, i) => (
                    <div key={i} className="trace-line">
                      <span className="trace-step-no">{i + 1}</span>
                      <div>
                        <div className="mono" style={{ fontSize: 12, color: 'var(--text)' }}>{s.title}</div>
                        <div className="small muted">{s.detail}</div>
                        {'routes' in s && s.routes && s.routes.length > 0 ? (
                          <div className="small mono" style={{ marginTop: 3, color: 'var(--accent)' }}>{s.routes.map((r) => `${r.from} → ${r.to}: ${r.regex}`).join('  |  ')}</div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="panel">
                <div className="panel-head"><h3 className="panel-title"><Info size={14} color="var(--cyan)" /> Why it works</h3></div>
                <div className="panel-body">
                  <ul className="explanation-list">
                    {result.explanation.map((line, i) => (
                      <li key={i}><span className="num">{i + 1}</span><span>{line}</span></li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="panel"><div className="empty-state"><div className="empty-icon"><ArrowLeftRight size={22} /></div><h3>No conversion has been run yet</h3><p>Pick a conversion, check the source machine, then press Run. The result diagram, every step and a verification summary will appear here.</p></div></div>
        )}
      </div>
    </div>
  );
}
