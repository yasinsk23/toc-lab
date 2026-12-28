import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { Automaton, MachineType } from '../types';
import { EPSILON } from '../types';
import { useAppStore } from '../store/appStore';
import { useUiStore } from '../store/uiStore';
import { blankAutomaton } from '../data/samples';
import { simulateAutomaton, validateAutomaton } from '../engine/automata';
import { AutomatonStudio } from '../modules/designer/AutomatonStudio';
import { CHALLENGE_PROGRESS_KEY, type ChallengeProgress } from '../learning/progress';
import { readRaw, writeRaw } from '../utils/browser';

type Difficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';

interface ChallengeTest {
  input: string;
  accept: boolean;
}

interface Challenge {
  id: string;
  title: string;
  difficulty: Difficulty;
  type: MachineType;
  description: string;
  task: string;
  language: string;
  hints: string[];
  tests: ChallengeTest[];
  maxStates?: number;
  requireEpsilon?: boolean;
  starter: () => Automaton;
}

const CHALLENGES: Challenge[] = [
  {
    id: 'ends-in-1',
    title: 'Ends in 1',
    difficulty: 'beginner',
    type: 'dfa',
    language: 'L = { w ∈ {0,1}* | w ends with 1 }',
    description: 'Build a complete DFA over {0,1} that accepts every binary string whose last symbol is 1. The empty string is rejected.',
    task: 'Use a DFA over {0,1}. Every state needs one transition per symbol, and the strings 1011 and 001 must be accepted while 1010 and ε are rejected.',
    hints: ['You only need to remember the last symbol read.', 'Two states are enough: “last symbol was 0 or nothing” and “last symbol was 1”.'],
    tests: [
      { input: '1', accept: true }, { input: '1011', accept: true }, { input: '001', accept: true }, { input: '0', accept: false }, { input: '1010', accept: false }, { input: '', accept: false },
    ],
    starter: () => blankAutomaton('dfa'),
  },
  {
    id: 'even-ones',
    title: 'Even number of 1s',
    difficulty: 'beginner',
    type: 'dfa',
    language: 'L = { w ∈ {0,1}* | w has an even number of 1s }',
    description: 'Build a DFA over {0,1} that accepts strings with an even number of 1s. Zero is even, so ε and 0 are accepted.',
    task: 'Remember the parity of the number of 1s read so far. Symbols 0 never change parity; each 1 flips it.',
    hints: ['Two states: even and odd.', 'Start in the even state and make the even state accepting.', 'On 1 move between the states; on 0 stay in the same state.'],
    tests: [
      { input: '', accept: true }, { input: '0', accept: true }, { input: '11', accept: true }, { input: '101', accept: false }, { input: '1010', accept: true }, { input: '111', accept: false },
    ],
    starter: () => blankAutomaton('dfa'),
  },
  {
    id: 'contains-11',
    title: 'Contains 11',
    difficulty: 'intermediate',
    type: 'dfa',
    language: 'L = { w ∈ {0,1}* | w contains the substring 11 }',
    description: 'Build a complete DFA over {0,1} that accepts a string exactly when it contains two consecutive 1s.',
    task: 'Once 11 has appeared, the string must stay accepted no matter what follows.',
    hints: ['Three stages: no recent 1, just saw one 1, and already saw 11.', 'After reaching the accepting stage, loop on both 0 and 1.'],
    tests: [
      { input: '11', accept: true }, { input: '0110', accept: true }, { input: '111', accept: true }, { input: '', accept: false }, { input: '101', accept: false }, { input: '0101', accept: false },
    ],
    starter: () => blankAutomaton('dfa'),
  },
  {
    id: 'contains-ab-nfa',
    title: 'Contains ab with an NFA',
    difficulty: 'intermediate',
    type: 'nfa',
    language: 'L = { w ∈ {a,b}* | w contains the substring ab }',
    description: 'Build an NFA over {a,b} that accepts every string containing “ab”. Nondeterminism lets the machine guess where the substring starts.',
    task: 'Use at most 3 states. One path scans the prefix, one path guesses the a that starts “ab”, and the last state is accepting.',
    hints: ['State q0 loops on a and b and has an extra move on a to the guess state.', 'The guess state moves on b to the accepting state.', 'The accepting state needs no outgoing transitions.'],
    tests: [
      { input: 'ab', accept: true }, { input: 'aab', accept: true }, { input: 'baba', accept: true }, { input: '', accept: false }, { input: 'ba', accept: false }, { input: 'bba', accept: false },
    ],
    maxStates: 3,
    starter: () => blankAutomaton('nfa'),
  },
  {
    id: 'ends-in-a-enfa',
    title: 'Ends in a with ε',
    difficulty: 'intermediate',
    type: 'enfa',
    language: 'L = { w ∈ {a,b}* | w ends with a }',
    description: 'Build an ε-NFA over {a,b} that accepts strings ending in a, and use at least one ε-transition.',
    task: 'Your machine must contain an ε-transition. It must accept a and baba, and reject ε and ab.',
    hints: ['Use an ε-transition to jump from the scanning state into a “check the last symbol” path.', 'Take care with ε: the start state must not reach an accepting state through ε alone.'],
    tests: [
      { input: 'a', accept: true }, { input: 'baba', accept: true }, { input: 'bbba', accept: true }, { input: '', accept: false }, { input: 'ab', accept: false }, { input: 'b', accept: false },
    ],
    requireEpsilon: true,
    starter: () => blankAutomaton('enfa'),
  },
  {
    id: 'no-11',
    title: 'No two consecutive 1s',
    difficulty: 'advanced',
    type: 'dfa',
    language: 'L = { w ∈ {0,1}* | w does not contain 11 }',
    description: 'Build a complete DFA over {0,1} that accepts exactly the strings with no substring “11”.',
    task: 'A string that already contains 11 can never become acceptable again, so you need a rejecting sink state.',
    hints: ['Three states: safe, just saw 1, and dead (saw 11).', 'From the dead state, both 0 and 1 loop back to the dead state.', 'The empty string is accepted.'],
    tests: [
      { input: '', accept: true }, { input: '0', accept: true }, { input: '1', accept: true }, { input: '10', accept: true }, { input: '101', accept: true }, { input: '11', accept: false }, { input: '0110', accept: false }, { input: '110', accept: false },
    ],
    starter: () => blankAutomaton('dfa'),
  },
  {
    id: 'exactly-one-b',
    title: 'Exactly one b',
    difficulty: 'advanced',
    type: 'dfa',
    language: 'L = { w ∈ {a,b}* | w contains exactly one b }',
    description: 'Build a complete DFA over {a,b} that accepts strings with exactly one b, in any position.',
    task: 'Count b\'s up to two: none, one, many. Once a second b is read, the string is rejected forever.',
    hints: ['State 0: no b yet. State 1: exactly one b (accepting). State 2: two or more b\'s (dead).', 'On a, stay in the same state. On b, move 0 → 1 → 2 and loop at 2.'],
    tests: [
      { input: 'b', accept: true }, { input: 'ab', accept: true }, { input: 'baa', accept: true }, { input: 'aabaa', accept: true }, { input: '', accept: false }, { input: 'a', accept: false }, { input: 'bb', accept: false }, { input: 'abb', accept: false },
    ],
    starter: () => blankAutomaton('dfa'),
  },
  {
    id: 'divisible-by-3',
    title: 'Binary value divisible by 3',
    difficulty: 'expert',
    type: 'dfa',
    language: 'L = { w ∈ {0,1}* | the binary number w is divisible by 3 }',
    description: 'Build a complete DFA over {0,1} that accepts binary strings whose value is a multiple of 3. Leading zeros are allowed, and ε has value 0.',
    task: 'Use at most 3 states. Reading a new bit b changes the remainder r to (2r + b) mod 3.',
    hints: ['One state for each remainder 0, 1 and 2.', 'Start at remainder 0 and make remainder 0 accepting.', 'From state r: on 0 go to (2r) mod 3, on 1 go to (2r + 1) mod 3.'],
    tests: [
      { input: '', accept: true }, { input: '0', accept: true }, { input: '11', accept: true }, { input: '110', accept: true }, { input: '1001', accept: true }, { input: '1', accept: false }, { input: '10', accept: false }, { input: '100', accept: false },
    ],
    maxStates: 3,
    starter: () => blankAutomaton('dfa'),
  },
];

interface CheckOutcome {
  passed: boolean;
  structural: { ok: boolean; message: string }[];
  tests: { input: string; accept: boolean; ok: boolean; verdict: string; reason: string }[];
}

function loadChallengeProgress(): ChallengeProgress {
  const p = readRaw<ChallengeProgress>(CHALLENGE_PROGRESS_KEY, {});
  return p && typeof p === 'object' ? p : {};
}

function checkChallenge(challenge: Challenge, machine: Automaton): CheckOutcome {
  const type = challenge.type;
  const issues = validateAutomaton(machine, type);
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const structural: { ok: boolean; message: string }[] = [];
  structural.push({ ok: errors.length === 0, message: errors.length === 0 ? 'The machine has no structural errors.' : `Structural error: ${errors[0].message}` });
  const incomplete = warnings.find((w) => w.code === 'incomplete-dfa');
  if (type === 'dfa') {
    structural.push({ ok: !incomplete, message: !incomplete ? 'The DFA is complete: every state has one move per alphabet symbol.' : 'The DFA is incomplete. Add the missing transitions so every state has one move per symbol.' });
  }
  if (challenge.maxStates !== undefined) {
    structural.push({ ok: machine.states.length <= challenge.maxStates, message: machine.states.length <= challenge.maxStates ? `State limit met: ${machine.states.length} of at most ${challenge.maxStates} states.` : `Too many states: ${machine.states.length}. The limit is ${challenge.maxStates}.` });
  }
  if (challenge.requireEpsilon) {
    const hasEps = machine.transitions.some((t) => t.symbol === EPSILON);
    structural.push({ ok: hasEps, message: hasEps ? 'The machine uses at least one ε-transition.' : 'Add at least one ε-transition to the ε-NFA.' });
  }
  if (machine.alphabet.length === 0) structural.push({ ok: false, message: 'The input alphabet is empty. Define the alphabet in the Inspector.' });

  const runnable = errors.length === 0;
  const tests = challenge.tests.map((t) => {
    if (!runnable) return { input: t.input, accept: t.accept, ok: false, verdict: 'NOT RUN', reason: 'Fix structural errors first.' };
    const res = simulateAutomaton(machine, type, t.input);
    const ok = res.verdict !== 'INCOMPLETE AUTOMATON' && res.accepted === t.accept;
    return { input: t.input, accept: t.accept, ok, verdict: res.verdict, reason: res.reason };
  });

  const passed = structural.every((s) => s.ok) && tests.every((t) => t.ok) && tests.length > 0;
  return { passed, structural, tests };
}

export function ChallengesPage() {
  const current = useAppStore((s) => s.currentProject);
  const replaceAutomaton = useAppStore((s) => s.replaceAutomaton);
  const createProject = useAppStore((s) => s.createProject);
  const setPage = useAppStore((s) => s.setPage);
  const challengeFocus = useUiStore((s) => s.challengeFocus);
  const setChallengeFocus = useUiStore((s) => s.setChallengeFocus);
  const pushToast = useUiStore((s) => s.pushToast);

  const [progress, setProgress] = useState<ChallengeProgress>(() => loadChallengeProgress());
  const [selectedId, setSelectedId] = useState<string>(() => (challengeFocus && CHALLENGES.some((c) => c.id === challengeFocus) ? challengeFocus : CHALLENGES[0].id));
  const [outcome, setOutcome] = useState<CheckOutcome | null>(null);
  const [showHints, setShowHints] = useState(false);

  const challenge = CHALLENGES.find((c) => c.id === selectedId) ?? CHALLENGES[0];
  const saved = progress[challenge.id];
  const passedCount = useMemo(() => CHALLENGES.filter((c) => progress[c.id]?.passed).length, [progress]);

  useEffect(() => {
    if (challengeFocus && CHALLENGES.some((c) => c.id === challengeFocus)) {
      setSelectedId(challengeFocus);
      setOutcome(null);
      setShowHints(false);
      setChallengeFocus(null);
    }
  }, [challengeFocus, setChallengeFocus]);

  const persist = (next: ChallengeProgress) => {
    setProgress(next);
    writeRaw(CHALLENGE_PROGRESS_KEY, next);
  };

  const startChallenge = async (c: Challenge, announce = true) => {
    setSelectedId(c.id);
    setOutcome(null);
    setShowHints(false);
    const starter = c.starter();
    if (current && current.kind === 'automaton') {
      replaceAutomaton(c.type, starter, { name: `Challenge · ${c.title}`, description: c.language });
    } else {
      await createProject({ kind: 'automaton', machineType: c.type, name: `Challenge · ${c.title}`, description: c.language, automaton: starter });
    }
    if (announce) pushToast(`Challenge loaded: ${c.title}. Build your solution in the designer, then press Check solution.`, 'info');
  };

  // Load the selected challenge into the studio on first visit if the open project is not already its workspace.
  useEffect(() => {
    if (current && current.kind === 'automaton' && current.automaton && current.automaton.states.length > 0 && current.name === `Challenge · ${challenge.title}`) return;
    if (!current || current.kind !== 'automaton') {
      void startChallenge(challenge, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id]);

  const resetStarter = () => {
    if (!current || current.kind !== 'automaton') return;
    replaceAutomaton(challenge.type, challenge.starter(), { name: current.sample ? `Challenge · ${challenge.title}` : current.name });
    setOutcome(null);
    pushToast('Starter machine restored. Undo restores your previous attempt.', 'info');
  };

  const check = () => {
    const project = useAppStore.getState().currentProject;
    if (!project || project.kind !== 'automaton' || !project.automaton) {
      pushToast('Open an automaton project first.', 'info');
      return;
    }
    const res = checkChallenge(challenge, project.automaton);
    setOutcome(res);
    const prev = progress[challenge.id];
    const entry = {
      passed: res.passed || !!prev?.passed,
      attempts: (prev?.attempts ?? 0) + 1,
      passedAt: res.passed ? (prev?.passed ? prev.passedAt : Date.now()) : prev?.passedAt,
      lastAttemptAt: Date.now(),
    };
    persist({ ...progress, [challenge.id]: entry });
    if (res.passed) pushToast(`Challenge passed: ${challenge.title}.`, 'success');
    else {
      const failedStructural = res.structural.filter((s) => !s.ok).length;
      const failedTests = res.tests.filter((t) => !t.ok).length;
      pushToast(`Not yet: ${failedStructural} rule${failedStructural === 1 ? '' : 's'} and ${failedTests} test word${failedTests === 1 ? '' : 's'} failed.`, 'error');
    }
  };

  const currentIsAutomaton = !!current && current.kind === 'automaton';

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><Trophy size={12} /> Challenges</div>
            <h1 className="section-title">Solve it, then prove it</h1>
            <p className="section-sub">Every solution is checked by validating the machine and simulating real test words. The checker never compares pictures.</p>
          </div>
          <div className="panel" style={{ padding: '10px 14px', minWidth: 220 }}>
            <div className="small muted" style={{ marginBottom: 5 }}>{passedCount} of {CHALLENGES.length} challenges passed</div>
            <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.round((passedCount / CHALLENGES.length) * 100)}%` }} /></div>
          </div>
        </div>

        <div className="grid-cards" style={{ marginBottom: 18 }}>
          {CHALLENGES.map((c) => {
            const done = progress[c.id]?.passed;
            const attempts = progress[c.id]?.attempts ?? 0;
            return (
              <button key={c.id} className={`challenge-card ${c.id === challenge.id ? 'selected' : ''}`} onClick={() => { void startChallenge(c); }} aria-pressed={c.id === challenge.id}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`badge ${c.type === 'dfa' ? 'blue' : c.type === 'nfa' ? 'purple' : 'amber'}`}>{c.type === 'enfa' ? 'ε-NFA' : c.type.toUpperCase()}</span>
                  <span className={`badge diff-${c.difficulty}`}>{c.difficulty}</span>
                  <div style={{ flex: 1 }} />
                  {done ? <span className="badge green"><CheckCircle2 size={11} /> passed</span> : attempts > 0 ? <span className="badge amber"><Circle size={9} /> {attempts} attempt{attempts === 1 ? '' : 's'}</span> : null}
                </div>
                <h3>{c.title}</h3>
                <p>{c.description}</p>
                <div className="mono tiny dim">{c.language}</div>
              </button>
            );
          })}
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3 className="panel-title"><Target size={14} color="var(--cyan)" /> {challenge.title}</h3>
            <span className={`badge diff-${challenge.difficulty}`}>{challenge.difficulty}</span>
            <span className="badge blue">{challenge.type === 'enfa' ? 'ε-NFA' : challenge.type.toUpperCase()}</span>
          </div>
          <div className="panel-body">
            <div className="two-col">
              <div>
                <div className="mono" style={{ fontSize: 14, marginBottom: 8, color: 'var(--text)' }}>{challenge.language}</div>
                <p className="small" style={{ color: 'var(--muted)', lineHeight: 1.65, marginTop: 0 }}>{challenge.task}</p>
                <div className="upper muted" style={{ margin: '12px 0 6px' }}>Hidden test words</div>
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>Input</th><th>Required</th></tr></thead>
                    <tbody>
                      {challenge.tests.map((t, i) => (
                        <tr key={i}>
                          <td className="mono">{t.input === '' ? 'ε (empty)' : t.input}</td>
                          <td><span className={`badge ${t.accept ? 'green' : 'red'}`}>{t.accept ? 'ACCEPT' : 'REJECT'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="callout" style={{ marginTop: 12 }}>
                  <strong>Rules.</strong> Build a {challenge.type === 'enfa' ? 'ε-NFA' : challenge.type.toUpperCase()} over the alphabet used by the test words. No structural errors are allowed{challenge.type === 'dfa' ? ', and the DFA must be complete' : ''}.{challenge.maxStates !== undefined ? ` Use at most ${challenge.maxStates} states.` : ''}{challenge.requireEpsilon ? ' Use at least one ε-transition.' : ''}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <button className="btn btn-primary" onClick={check}><ShieldCheck size={14} /> Check solution</button>
                  <button className="btn" onClick={resetStarter}><RotateCcw size={14} /> Reset starter</button>
                  <button className="btn btn-ghost" onClick={() => setShowHints((v) => !v)}><Lightbulb size={14} /> {showHints ? 'Hide hints' : 'Show hints'}</button>
                  <button className="btn btn-ghost" onClick={() => setPage('designer')}>Open full Designer</button>
                </div>
                {showHints ? (
                  <div className="callout purple" style={{ marginTop: 10 }}>
                    <ul style={{ margin: 0, paddingLeft: 18 }}>{challenge.hints.map((h, i) => <li key={i}>{h}</li>)}</ul>
                  </div>
                ) : null}
              </div>
              <div>
                {outcome ? (
                  <>
                    <div className={`verdict-box ${outcome.passed ? 'ACCEPTED' : 'REJECTED'}`} style={{ marginBottom: 10 }}>
                      {outcome.passed ? <CheckCircle2 size={20} color="var(--green)" /> : <XCircle size={20} color="var(--accent)" />}
                      <div>
                        <div className="verdict-text">{outcome.passed ? 'CHALLENGE PASSED' : 'NOT YET'}</div>
                        <div className="small muted">{outcome.passed ? 'All structural rules and all test words passed. Your solution is saved locally.' : 'Review the failed rules and words below, edit the machine, and check again.'}</div>
                      </div>
                    </div>
                    <div className="upper muted" style={{ marginBottom: 6 }}>Structural rules</div>
                    {outcome.structural.map((s, i) => (
                      <div key={i} className="check-row-result">
                        {s.ok ? <CheckCircle2 size={15} color="var(--green)" /> : <XCircle size={15} color="var(--accent)" />}
                        <span className={s.ok ? '' : 'red'}>{s.message}</span>
                      </div>
                    ))}
                    <div className="upper muted" style={{ margin: '10px 0 6px' }}>Test words</div>
                    {outcome.tests.map((t, i) => (
                      <div key={i} className="check-row-result">
                        {t.ok ? <CheckCircle2 size={15} color="var(--green)" /> : <XCircle size={15} color="var(--accent)" />}
                        <div style={{ flex: 1 }}>
                          <div><span className="mono">{t.input === '' ? 'ε' : t.input}</span> must be <strong>{t.accept ? 'accepted' : 'rejected'}</strong> — <span className={t.ok ? 'green' : 'red'}>{t.verdict}</span></div>
                          {!t.ok ? <div className="tiny muted">{t.reason}</div> : null}
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="callout">
                    <AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
                    Build the machine on the right, then press <strong>Check solution</strong>. The checker validates the machine, runs every test word through the simulation engine and reports each result here.
                  </div>
                )}
                <div className="small muted" style={{ marginTop: 10 }}>
                  Tip: The canvas on the right is the full Automata Designer with its inspector and simulation console. Press F to fit the machine, or use Add state and Add transition in its toolbar.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="panel" style={{ marginTop: 16 }}>
          <div className="panel-head"><h3 className="panel-title"><Play size={14} color="var(--cyan)" /> Workspace · {challenge.title}</h3></div>
          <div style={{ height: 620, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: '0 0 10px 10px' }}>
            {currentIsAutomaton ? <AutomatonStudio /> : <div className="empty-state"><p>Preparing the challenge workspace…</p></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
