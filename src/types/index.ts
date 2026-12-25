export const EPSILON = 'ε';
export const EMPTY_SET = '∅';

export type MachineType = 'dfa' | 'nfa' | 'enfa';
export type ProjectKind = 'automaton' | 'pda' | 'tm';

export interface AutomatonState {
  id: string;
  name: string;
  x: number;
  y: number;
  isInitial: boolean;
  isAccepting: boolean;
}

export interface AutomatonTransition {
  id: string;
  source: string;
  target: string;
  symbol: string;
}

export interface Automaton {
  states: AutomatonState[];
  transitions: AutomatonTransition[];
  alphabet: string[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  stateId?: string;
  transitionId?: string;
}

export type Verdict = 'ACCEPTED' | 'REJECTED' | 'INVALID INPUT' | 'INCOMPLETE AUTOMATON';

export interface PathStep {
  stateId: string;
  via: 'start' | 'symbol' | typeof EPSILON;
  symbol?: string;
  transitionId?: string;
}

export interface TraceStep {
  step: number;
  from: string[];
  symbol: string | null;
  to: string[];
  transitionIds: string[];
  epsilonIds: string[];
  closureBefore: string[];
  closureAfter: string[];
  consumed: number;
  missing?: boolean;
}

export interface SimulationResult {
  verdict: Verdict;
  accepted: boolean;
  reason: string;
  input: string;
  inputSymbols: string[];
  steps: TraceStep[];
  initialStates: string[];
  finalStates: string[];
  issues: ValidationIssue[];
  acceptingPath?: PathStep[];
  explanation: string[];
  maxProgress: number;
}

/* ---------- Context-free grammars ---------- */

export interface Production {
  id: string;
  left: string;
  right: string[];
}

export interface CFG {
  variables: string[];
  terminals: string[];
  start: string;
  productions: Production[];
}

/* ---------- Pushdown automata ---------- */

export interface PDAState {
  id: string;
  name: string;
  x: number;
  y: number;
  isInitial: boolean;
  isAccepting: boolean;
}

export interface PDATransition {
  id: string;
  from: string;
  to: string;
  input: string; // symbol or ε
  pop: string; // symbol or ε (ε = do not inspect/pop)
  push: string; // string pushed with leftmost symbol on top, or ε
}

export interface PDA {
  states: PDAState[];
  inputAlphabet: string[];
  stackAlphabet: string[];
  initialStackSymbol: string;
  acceptBy: 'final' | 'empty';
  transitions: PDATransition[];
}

/* ---------- Turing machines ---------- */

export interface TMState {
  id: string;
  name: string;
  isInitial: boolean;
  isAccepting: boolean;
  isRejecting: boolean;
}

export interface TMTransition {
  id: string;
  from: string;
  to: string;
  read: string;
  write: string;
  move: 'L' | 'R';
}

export interface TuringMachine {
  states: TMState[];
  inputAlphabet: string[];
  tapeAlphabet: string[];
  blank: string;
  stepLimit: number;
  transitions: TMTransition[];
}

/* ---------- Projects ---------- */

export interface Project {
  id: string;
  name: string;
  description: string;
  kind: ProjectKind;
  machineType: MachineType | 'pda' | 'tm';
  automaton?: Automaton;
  pda?: PDA;
  tm?: TuringMachine;
  createdAt: number;
  updatedAt: number;
  lastOpenedAt: number;
  sample?: boolean;
}

export type PageId =
  | 'dashboard'
  | 'designer'
  | 'conversions'
  | 'regex'
  | 'grammar'
  | 'pda'
  | 'turing'
  | 'proof'
  | 'learn'
  | 'challenges'
  | 'projects'
  | 'settings';

export type ConversionId =
  | 'nfa-to-dfa'
  | 'enfa-to-nfa'
  | 'enfa-to-dfa'
  | 'minimize'
  | 'dfa-to-regex'
  | 'regex-to-nfa';
