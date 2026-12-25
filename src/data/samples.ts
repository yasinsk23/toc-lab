import { z } from 'zod';
import {
  EPSILON,
  type Automaton,
  type AutomatonState,
  type AutomatonTransition,
  type CFG,
  type MachineType,
  type PDA,
  type Project,
  type ProjectKind,
  type TuringMachine,
} from '../types';
import { createAnBnPDA } from '../engine/pda';
import { createZeroOneNTM } from '../engine/turing';

export function uid(prefix = 'id'): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return `${prefix}_${c.randomUUID().slice(0, 8)}`;
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const state = (id: string, x: number, y: number, isInitial: boolean, isAccepting: boolean, name = id): AutomatonState => ({
  id, name, x, y, isInitial, isAccepting,
});

/** Binary strings ending in 1. Complete DFA. */
export function sampleEndsWith1(): Automaton {
  return {
    alphabet: ['0', '1'],
    states: [state('q0', 120, 180, true, false), state('q1', 360, 180, false, true)],
    transitions: [
      { id: uid('t'), source: 'q0', target: 'q0', symbol: '0' },
      { id: uid('t'), source: 'q0', target: 'q1', symbol: '1' },
      { id: uid('t'), source: 'q1', target: 'q0', symbol: '0' },
      { id: uid('t'), source: 'q1', target: 'q1', symbol: '1' },
    ],
  };
}

/** Strings over {a,b} containing "ab". NFA with a nondeterministic guess. */
export function sampleContainsAB(): Automaton {
  const id = (p: string) => uid(p);
  const q0 = id('q'), q1 = id('q'), q2 = id('q');
  return {
    alphabet: ['a', 'b'],
    states: [state(q0, 110, 200, true, false, 'q0'), state(q1, 300, 100, false, false, 'q1'), state(q2, 490, 200, false, true, 'q2')],
    transitions: [
      { id: id('t'), source: q0, target: q0, symbol: 'a' },
      { id: id('t'), source: q0, target: q0, symbol: 'b' },
      { id: id('t'), source: q0, target: q1, symbol: 'a' },
      { id: id('t'), source: q1, target: q2, symbol: 'b' },
    ],
  };
}

/** Strings over {a,b} ending in a, built as an ε-NFA. */
export function sampleEnfaEndsWithA(): Automaton {
  const id = (p: string) => uid(p);
  const q0 = id('q'), q1 = id('q'), q2 = id('q');
  return {
    alphabet: ['a', 'b'],
    states: [state(q0, 100, 190, true, false, 'q0'), state(q1, 300, 110, false, false, 'q1'), state(q2, 500, 190, false, true, 'q2')],
    transitions: [
      { id: id('t'), source: q0, target: q0, symbol: 'a' },
      { id: id('t'), source: q0, target: q0, symbol: 'b' },
      { id: id('t'), source: q0, target: q1, symbol: EPSILON },
      { id: id('t'), source: q1, target: q2, symbol: 'a' },
    ],
  };
}

/** Strings containing "11" over {0,1}: used in the DFA → regex example. */
export function sampleContains11(): Automaton {
  return {
    alphabet: ['0', '1'],
    states: [state('q0', 100, 190, true, false), state('q1', 300, 190, false, false), state('q2', 500, 190, false, true)],
    transitions: [
      { id: uid('t'), source: 'q0', target: 'q0', symbol: '0' },
      { id: uid('t'), source: 'q0', target: 'q1', symbol: '1' },
      { id: uid('t'), source: 'q1', target: 'q1', symbol: '0' },
      { id: uid('t'), source: 'q1', target: 'q2', symbol: '1' },
      { id: uid('t'), source: 'q2', target: 'q0', symbol: '0' },
      { id: uid('t'), source: 'q2', target: 'q1', symbol: '1' },
    ],
  };
}

/** DFA with equivalent accepting states, used for minimization examples. */
export function sampleMinimizeMe(): Automaton {
  return {
    alphabet: ['0', '1'],
    states: [
      state('A', 80, 170, true, false),
      state('B', 250, 90, false, false),
      state('C', 250, 260, false, false),
      state('D', 460, 120, false, true),
      state('E', 460, 230, false, true),
    ],
    transitions: [
      { id: uid('t'), source: 'A', target: 'B', symbol: '0' },
      { id: uid('t'), source: 'A', target: 'C', symbol: '1' },
      { id: uid('t'), source: 'B', target: 'B', symbol: '0' },
      { id: uid('t'), source: 'B', target: 'D', symbol: '1' },
      { id: uid('t'), source: 'C', target: 'C', symbol: '0' },
      { id: uid('t'), source: 'C', target: 'C', symbol: '1' },
      { id: uid('t'), source: 'D', target: 'E', symbol: '0' },
      { id: uid('t'), source: 'D', target: 'E', symbol: '1' },
      { id: uid('t'), source: 'E', target: 'D', symbol: '0' },
      { id: uid('t'), source: 'E', target: 'D', symbol: '1' },
    ],
  };
}

export function blankAutomaton(type: MachineType): Automaton {
  return {
    alphabet: type === 'enfa' ? ['a', 'b'] : ['0', '1'],
    states: [state(uid('q'), 220, 180, true, false, 'q0')],
    transitions: [],
  };
}

export function starterAutomaton(type: MachineType): Automaton {
  if (type === 'dfa') return sampleEndsWith1();
  if (type === 'nfa') return sampleContainsAB();
  return sampleEnfaEndsWithA();
}

export const MACHINE_LABELS: Record<string, string> = {
  dfa: 'DFA',
  nfa: 'NFA',
  enfa: 'ε-NFA',
  pda: 'Pushdown Automaton',
  tm: 'Turing Machine',
};

export function makeProject(input: {
  name: string;
  description?: string;
  kind: ProjectKind;
  machineType: Project['machineType'];
  automaton?: Automaton;
  pda?: PDA;
  tm?: TuringMachine;
  id?: string;
  sample?: boolean;
}): Project {
  const now = Date.now();
  return {
    id: input.id ?? uid('proj'),
    name: input.name,
    description: input.description ?? '',
    kind: input.kind,
    machineType: input.machineType,
    automaton: input.automaton,
    pda: input.pda,
    tm: input.tm,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
    sample: input.sample,
  };
}

export function seedProjects(): Project[] {
  const now = Date.now();
  const items = [
    makeProject({ name: 'DFA · Binary strings ending in 1', description: 'A complete DFA over {0,1} that accepts every string whose last symbol is 1.', kind: 'automaton', machineType: 'dfa', automaton: sampleEndsWith1(), sample: true }),
    makeProject({ name: 'NFA · Strings containing ab', description: 'An NFA that guesses when the substring "ab" begins.', kind: 'automaton', machineType: 'nfa', automaton: sampleContainsAB(), sample: true }),
    makeProject({ name: 'ε-NFA · Strings ending in a', description: 'An ε-NFA that uses an ε-transition to branch into its accepting path.', kind: 'automaton', machineType: 'enfa', automaton: sampleEnfaEndsWithA(), sample: true }),
    makeProject({ name: 'PDA · aⁿbⁿ by final state', description: 'Push one A for each a, pop one A for each b, then accept in q2 by final state.', kind: 'pda', machineType: 'pda', pda: createAnBnPDA(), sample: true }),
    makeProject({ name: 'TM · 0ⁿ1ⁿ decision procedure', description: 'A deterministic single-tape Turing machine that matches each 0 with a 1.', kind: 'tm', machineType: 'tm', tm: createZeroOneNTM(), sample: true }),
  ];
  items.forEach((p, i) => {
    p.createdAt = now - (items.length - i) * 60000;
    p.updatedAt = p.createdAt;
    p.lastOpenedAt = p.createdAt;
  });
  return items;
}

/** Sample grammars for the Grammar Lab. */
export function sampleGrammars(): { id: string; name: string; description: string; cfg: CFG }[] {
  const prod = (id: string, left: string, right: string[]) => ({ id, left, right });
  return [
    {
      id: 'anbn',
      name: 'aⁿbⁿ',
      description: 'The classic context-free language { aⁿbⁿ | n ≥ 0 }.',
      cfg: { variables: ['S'], terminals: ['a', 'b'], start: 'S', productions: [prod('p0', 'S', ['a', 'S', 'b']), prod('p1', 'S', [])] },
    },
    {
      id: 'palindrome',
      name: 'Palindromes over {a,b}',
      description: 'Odd and even palindromes generated from the centre outwards.',
      cfg: { variables: ['S'], terminals: ['a', 'b'], start: 'S', productions: [prod('p0', 'S', ['a', 'S', 'a']), prod('p1', 'S', ['b', 'S', 'b']), prod('p2', 'S', ['a']), prod('p3', 'S', ['b']), prod('p4', 'S', [])] },
    },
    {
      id: 'balanced',
      name: 'Balanced parentheses',
      description: 'Well-formed parenthesis strings (Dyck language with one bracket type).',
      cfg: { variables: ['S'], terminals: ['(', ')'], start: 'S', productions: [prod('p0', 'S', ['(', 'S', ')', 'S']), prod('p1', 'S', [])] },
    },
    {
      id: 'ambiguous',
      name: 'Ambiguous arithmetic expressions',
      description: 'E → E+E | E*E | (E) | a. The string a+a*a has two parse trees.',
      cfg: { variables: ['E'], terminals: ['a', '+', '*', '(', ')'], start: 'E', productions: [prod('p0', 'E', ['E', '+', 'E']), prod('p1', 'E', ['E', '*', 'E']), prod('p2', 'E', ['(', 'E', ')']), prod('p3', 'E', ['a'])] },
    },
    {
      id: 'cnf-demo',
      name: 'CNF practice grammar',
      description: 'A grammar with ε, unit rules, long right sides and an unused variable. Try CNF conversion.',
      cfg: {
        variables: ['S', 'A', 'U'],
        terminals: ['a', 'b', 'c'],
        start: 'S',
        productions: [prod('p0', 'S', ['a', 'S', 'b']), prod('p1', 'S', ['A']), prod('p2', 'A', ['b', 'c']), prod('p3', 'A', []), prod('p4', 'U', ['c'])],
      },
    },
  ];
}

/* ----------------------------- zod schemas ----------------------------- */

const stateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40),
  x: z.number().finite(),
  y: z.number().finite(),
  isInitial: z.boolean(),
  isAccepting: z.boolean(),
});
const transitionSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  symbol: z.string().min(1).max(4),
});
export const automatonSchema = z.object({
  states: z.array(stateSchema).max(400),
  transitions: z.array(transitionSchema).max(4000),
  alphabet: z.array(z.string().min(1).max(4)).max(200),
});

const pdaStateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40),
  x: z.number().finite(),
  y: z.number().finite(),
  isInitial: z.boolean(),
  isAccepting: z.boolean(),
});
const pdaTransitionSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  input: z.string().min(1).max(4),
  pop: z.string().min(1).max(4),
  push: z.string().max(80),
});
export const pdaSchema = z.object({
  states: z.array(pdaStateSchema).max(200),
  inputAlphabet: z.array(z.string().min(1).max(4)).max(100),
  stackAlphabet: z.array(z.string().min(1).max(4)).max(100),
  initialStackSymbol: z.string().min(1).max(4),
  acceptBy: z.enum(['final', 'empty']),
  transitions: z.array(pdaTransitionSchema).max(2000),
});

const tmStateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40),
  isInitial: z.boolean(),
  isAccepting: z.boolean(),
  isRejecting: z.boolean(),
});
const tmTransitionSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  read: z.string().min(1).max(4),
  write: z.string().min(1).max(4),
  move: z.enum(['L', 'R']),
});
export const turingMachineSchema = z.object({
  states: z.array(tmStateSchema).max(200),
  inputAlphabet: z.array(z.string().min(1).max(4)).max(100),
  tapeAlphabet: z.array(z.string().min(1).max(4)).max(100),
  blank: z.string().min(1).max(4),
  stepLimit: z.number().int().min(1).max(1000000),
  transitions: z.array(tmTransitionSchema).max(4000),
});

export const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional().default(''),
  kind: z.enum(['automaton', 'pda', 'tm']).optional(),
  machineType: z.enum(['dfa', 'nfa', 'enfa', 'pda', 'tm']).optional(),
  automaton: automatonSchema.optional(),
  pda: pdaSchema.optional(),
  tm: turingMachineSchema.optional(),
  createdAt: z.number().finite().optional(),
  updatedAt: z.number().finite().optional(),
  lastOpenedAt: z.number().finite().optional(),
  sample: z.boolean().optional(),
});

export type ImportedProjectResult = { ok: true; project: Project } | { ok: false; error: string };

/** Validate an imported file. Never evaluates code; JSON only. */
export function parseImportedProject(text: string): ImportedProjectResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' };
  }
  // Accept a bare machine definition too, wrapped into a project.
  const maybeMachine = automatonSchema.safeParse(raw);
  if (maybeMachine.success) {
    return {
      ok: true,
      project: makeProject({ name: 'Imported automaton', kind: 'automaton', machineType: maybeMachine.data.alphabet.length && maybeMachine.data.states.length ? 'nfa' : 'dfa', automaton: maybeMachine.data }),
    };
  }
  const parsed = projectSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Invalid project file: ${issue ? `${issue.path.join('.') || 'root'}: ${issue.message}` : 'unknown error'}.` };
  }
  const p = parsed.data;
  let automaton = p.automaton;
  let pdaData = p.pda;
  let tmData = p.tm;
  let kind: ProjectKind | undefined = p.kind;
  let machineType = p.machineType;
  if (automaton) {
    kind = kind ?? 'automaton';
    machineType = machineType && ['dfa', 'nfa', 'enfa'].includes(machineType) ? machineType : 'nfa';
    // Reject transitions that point at missing states before they enter the engine.
    const ids = new Set(automaton.states.map((s) => s.id));
    if (automaton.transitions.some((t) => !ids.has(t.source) || !ids.has(t.target))) return { ok: false, error: 'Invalid machine: a transition references a state that does not exist.' };
  } else if (pdaData) {
    kind = kind ?? 'pda';
    machineType = 'pda';
    const ids = new Set(pdaData.states.map((s) => s.id));
    if (pdaData.transitions.some((t) => !ids.has(t.from) || !ids.has(t.to))) return { ok: false, error: 'Invalid PDA: a transition references a state that does not exist.' };
  } else if (tmData) {
    kind = kind ?? 'tm';
    machineType = 'tm';
    const ids = new Set(tmData.states.map((s) => s.id));
    if (tmData.transitions.some((t) => !ids.has(t.from) || !ids.has(t.to))) return { ok: false, error: 'Invalid Turing machine: a transition references a state that does not exist.' };
  } else {
    return { ok: false, error: 'The project has no machine definition (automaton, pda, or tm).' };
  }
  const now = Date.now();
  return {
    ok: true,
    project: {
      id: uid('proj'),
      name: p.name,
      description: p.description ?? '',
      kind,
      machineType,
      automaton,
      pda: pdaData,
      tm: tmData,
      createdAt: p.createdAt ?? now,
      updatedAt: p.updatedAt ?? now,
      lastOpenedAt: now,
      sample: false,
    },
  };
}

/** Export only the selected transition symbols for edge labels. */
export function transitionSymbols(transitions: AutomatonTransition[], source: string, target: string): string[] {
  return [...new Set(transitions.filter((t) => t.source === source && t.target === target).map((t) => t.symbol))];
}
