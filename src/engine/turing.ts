import { EPSILON, type TuringMachine, type TMState, type TMTransition } from '../types';

export interface TMIssue {
  severity: 'error' | 'warning';
  message: string;
}

export interface TMTraceStep {
  step: number;
  stateId: string;
  head: number;
  tape: Record<string, string>;
  transitionId?: string;
  read?: string;
  write?: string;
  move?: 'L' | 'R';
  note: string;
}

export interface TMSimResult {
  verdict: 'ACCEPTED' | 'REJECTED' | 'INVALID INPUT' | 'INCOMPLETE TM' | 'STEP LIMIT';
  accepted: boolean;
  halted: boolean;
  reason: string;
  input: string;
  trace: TMTraceStep[];
  finalStateId: string;
  steps: number;
}

export function tmStateName(tm: TuringMachine, id: string): string {
  return tm.states.find((s) => s.id === id)?.name ?? id;
}

export function validateTM(tm: TuringMachine): TMIssue[] {
  const issues: TMIssue[] = [];
  const stateIds = new Set(tm.states.map((s) => s.id));
  const inputSet = new Set(tm.inputAlphabet);
  const tapeSet = new Set(tm.tapeAlphabet);
  if (tm.states.length === 0) issues.push({ severity: 'error', message: 'The Turing machine has no states.' });
  const initials = tm.states.filter((s) => s.isInitial);
  if (initials.length !== 1) issues.push({ severity: 'error', message: initials.length === 0 ? 'Set one state as initial.' : 'A Turing machine must have exactly one initial state.' });
  if (!tm.states.some((s) => s.isAccepting)) issues.push({ severity: 'error', message: 'Add an accepting state.' });
  if (!tm.states.some((s) => s.isRejecting)) issues.push({ severity: 'warning', message: 'No explicit rejecting state. A missing transition will halt and reject.' });
  const special = tm.states.filter((s) => s.isAccepting && s.isRejecting);
  if (special.length) issues.push({ severity: 'error', message: `${special[0].name} cannot be both accepting and rejecting.` });
  if (tm.blank.length !== 1) issues.push({ severity: 'error', message: 'The blank symbol must be exactly one character.' });
  if (!tapeSet.has(tm.blank)) issues.push({ severity: 'error', message: 'The blank symbol must belong to the tape alphabet.' });
  if (inputSet.has(tm.blank)) issues.push({ severity: 'error', message: 'The blank symbol cannot belong to the input alphabet.' });
  for (const a of tm.inputAlphabet) if (!tapeSet.has(a)) issues.push({ severity: 'error', message: `Input symbol "${a}" must also belong to the tape alphabet.` });
  if (tm.inputAlphabet.some((s) => s.length !== 1 || s === EPSILON)) issues.push({ severity: 'error', message: 'Input alphabet symbols must be single characters.' });
  if (tm.tapeAlphabet.some((s) => s.length !== 1)) issues.push({ severity: 'error', message: 'Tape alphabet symbols must be single characters.' });
  if (!Number.isFinite(tm.stepLimit) || tm.stepLimit < 1) issues.push({ severity: 'error', message: 'The step limit must be a positive number.' });
  const seen = new Set<string>();
  for (const t of tm.transitions) {
    if (!stateIds.has(t.from) || !stateIds.has(t.to)) {
      issues.push({ severity: 'error', message: 'A transition references a state that does not exist.' });
      continue;
    }
    const from = tm.states.find((s) => s.id === t.from)!;
    if (from.isAccepting || from.isRejecting) issues.push({ severity: 'warning', message: `Transition from halting state ${from.name} is ignored.` });
    if (!tapeSet.has(t.read)) issues.push({ severity: 'error', message: `Read symbol "${t.read}" is not in the tape alphabet.` });
    if (!tapeSet.has(t.write)) issues.push({ severity: 'error', message: `Write symbol "${t.write}" is not in the tape alphabet.` });
    if (t.move !== 'L' && t.move !== 'R') issues.push({ severity: 'error', message: 'A transition must move left (L) or right (R).' });
    const key = `${t.from}\u0000${t.read}`;
    if (seen.has(key)) issues.push({ severity: 'error', message: `Deterministic conflict: two transitions leave ${tmStateName(tm, t.from)} on "${t.read}".` });
    seen.add(key);
  }
  return issues;
}

function cloneTapeRange(tape: Map<number, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of tape) out[String(k)] = v;
  return out;
}

/** Deterministic single-tape Turing machine simulator with a step limit. */
export function simulateTM(tm: TuringMachine, input: string): TMSimResult {
  const issues = validateTM(tm);
  const symbols = Array.from(input);
  const invalid = symbols.find((s) => !tm.inputAlphabet.includes(s));
  if (issues.some((i) => i.severity === 'error')) {
    return { verdict: 'INCOMPLETE TM', accepted: false, halted: false, reason: issues.find((i) => i.severity === 'error')!.message, input, trace: [], finalStateId: '', steps: 0 };
  }
  if (invalid !== undefined) {
    return { verdict: 'INVALID INPUT', accepted: false, halted: false, reason: `Symbol "${invalid}" is not in the TM input alphabet {${tm.inputAlphabet.join(', ')}}.`, input, trace: [], finalStateId: '', steps: 0 };
  }
  const initial = tm.states.find((s) => s.isInitial)!;
  const tape = new Map<number, string>();
  symbols.forEach((s, i) => tape.set(i, s));
  let head = 0;
  let stateId = initial.id;
  let steps = 0;
  const trace: TMTraceStep[] = [
    { step: 0, stateId, head, tape: cloneTapeRange(tape), read: tape.get(head) ?? tm.blank, note: 'Initial configuration. The head scans the first input cell.' },
  ];

  for (;;) {
    const state = tm.states.find((s) => s.id === stateId)!;
    const read = tape.get(head) ?? tm.blank;
    if (state.isAccepting) {
      return { verdict: 'ACCEPTED', accepted: true, halted: true, reason: `The machine enters accepting state ${state.name} after ${steps} step${steps === 1 ? '' : 's'}.`, input, trace, finalStateId: stateId, steps };
    }
    if (state.isRejecting) {
      return { verdict: 'REJECTED', accepted: false, halted: true, reason: `The machine enters rejecting state ${state.name} after ${steps} step${steps === 1 ? '' : 's'}.`, input, trace, finalStateId: stateId, steps };
    }
    if (steps >= tm.stepLimit) {
      return { verdict: 'STEP LIMIT', accepted: false, halted: false, reason: `The machine has not halted after ${tm.stepLimit} steps. The simulation stopped at the configured step limit.`, input, trace, finalStateId: stateId, steps };
    }
    const transition = tm.transitions.find((t) => t.from === stateId && t.read === read);
    if (!transition) {
      return { verdict: 'REJECTED', accepted: false, halted: true, reason: `No transition is defined for (${state.name}, "${read}"). A deterministic TM that cannot move halts and rejects.`, input, trace, finalStateId: stateId, steps };
    }
    tape.set(head, transition.write);
    head += transition.move === 'L' ? -1 : 1;
    stateId = transition.to;
    steps += 1;
    trace.push({
      step: steps,
      stateId,
      head,
      tape: cloneTapeRange(tape),
      transitionId: transition.id,
      read,
      write: transition.write,
      move: transition.move,
      note: `Read "${transition.read}", wrote "${transition.write}", moved ${transition.move === 'L' ? 'left' : 'right'} to ${tmStateName(tm, transition.to)}.`,
    });
  }
}

/** A sample deterministic TM for { 0^n 1^n | n >= 1 }. */
export function createZeroOneNTM(): TuringMachine {
  const states: TMState[] = [
    { id: 't0', name: 'q0', isInitial: true, isAccepting: false, isRejecting: false },
    { id: 't1', name: 'q1', isInitial: false, isAccepting: false, isRejecting: false },
    { id: 't2', name: 'q2', isInitial: false, isAccepting: false, isRejecting: false },
    { id: 't3', name: 'q3', isInitial: false, isAccepting: false, isRejecting: false },
    { id: 'ta', name: 'q_accept', isInitial: false, isAccepting: true, isRejecting: false },
    { id: 'tr', name: 'q_reject', isInitial: false, isAccepting: false, isRejecting: true },
  ];
  const transitions: TMTransition[] = [
    { id: 'tt0', from: 't0', to: 't1', read: '0', write: 'X', move: 'R' },
    { id: 'tt1', from: 't0', to: 't3', read: 'Y', write: 'Y', move: 'R' },
    { id: 'tt2', from: 't1', to: 't1', read: '0', write: '0', move: 'R' },
    { id: 'tt3', from: 't1', to: 't2', read: '1', write: 'Y', move: 'L' },
    { id: 'tt4', from: 't2', to: 't2', read: '0', write: '0', move: 'L' },
    { id: 'tt5', from: 't2', to: 't2', read: 'Y', write: 'Y', move: 'L' },
    { id: 'tt6', from: 't2', to: 't0', read: 'X', write: 'X', move: 'R' },
    { id: 'tt7', from: 't3', to: 't3', read: 'Y', write: 'Y', move: 'R' },
    { id: 'tt8', from: 't3', to: 'ta', read: '⊔', write: '⊔', move: 'R' },
    // Explicit reject transitions make rejection visible for common bad inputs.
    { id: 'tt9', from: 't0', to: 'tr', read: '⊔', write: '⊔', move: 'R' },
    { id: 'tt10', from: 't0', to: 'tr', read: '1', write: '1', move: 'R' },
    { id: 'tt11', from: 't1', to: 'tr', read: '⊔', write: '⊔', move: 'R' },
    { id: 'tt12', from: 't1', to: 't1', read: 'Y', write: 'Y', move: 'R' },
    { id: 'tt13', from: 't3', to: 'tr', read: '0', write: '0', move: 'R' },
    { id: 'tt14', from: 't3', to: 'tr', read: '1', write: '1', move: 'R' },
    { id: 'tt15', from: 't3', to: 'tr', read: 'X', write: 'X', move: 'R' },
  ];
  return {
    states,
    inputAlphabet: ['0', '1'],
    tapeAlphabet: ['0', '1', 'X', 'Y', '⊔'],
    blank: '⊔',
    stepLimit: 200,
    transitions,
  };
}

/** A sample TM that decides { w ∈ {a,b}* | w contains an even number of b's }. */
export function createEvenBsTM(): TuringMachine {
  const states: TMState[] = [
    { id: 'e0', name: 'q_even', isInitial: true, isAccepting: false, isRejecting: false },
    { id: 'e1', name: 'q_odd', isInitial: false, isAccepting: false, isRejecting: false },
    { id: 'ea', name: 'q_accept', isInitial: false, isAccepting: true, isRejecting: false },
    { id: 'er', name: 'q_reject', isInitial: false, isAccepting: false, isRejecting: true },
  ];
  const transitions: TMTransition[] = [
    { id: 'et0', from: 'e0', to: 'e0', read: 'a', write: 'a', move: 'R' },
    { id: 'et1', from: 'e0', to: 'e1', read: 'b', write: 'b', move: 'R' },
    { id: 'et2', from: 'e1', to: 'e1', read: 'a', write: 'a', move: 'R' },
    { id: 'et3', from: 'e1', to: 'e0', read: 'b', write: 'b', move: 'R' },
    { id: 'et4', from: 'e0', to: 'ea', read: '⊔', write: '⊔', move: 'R' },
    { id: 'et5', from: 'e1', to: 'er', read: '⊔', write: '⊔', move: 'R' },
  ];
  return {
    states,
    inputAlphabet: ['a', 'b'],
    tapeAlphabet: ['a', 'b', '⊔'],
    blank: '⊔',
    stepLimit: 200,
    transitions,
  };
}
