import {
  EMPTY_SET,
  EPSILON,
  type Automaton,
  type AutomatonState,
  type AutomatonTransition,
  type MachineType,
  type PathStep,
  type SimulationResult,
  type TraceStep,
  type ValidationIssue,
  type Verdict,
} from '../types';

export interface UnionFind {
  parent: string[];
}

export function stateById(m: Automaton, id: string): AutomatonState | undefined {
  return m.states.find((s) => s.id === id);
}

export function stateName(m: Automaton, id: string): string {
  return stateById(m, id)?.name ?? id;
}

export function initialStates(m: Automaton): string[] {
  return m.states.filter((s) => s.isInitial).map((s) => s.id);
}

export function acceptingStates(m: Automaton): string[] {
  return m.states.filter((s) => s.isAccepting).map((s) => s.id);
}

export function pairKey(source: string, target: string): string {
  return `${source}→${target}`;
}

export function parsePairKey(key: string): [string, string] {
  const [source, target] = key.split('→');
  return [source, target];
}

export function symbolSet(m: Automaton): string[] {
  return Array.from(new Set(m.transitions.map((t) => t.symbol)));
}

/**
 * Structural validation of an automaton. Errors make the machine invalid.
 * Missing DFA transitions are reported as warnings: the diagram is allowed,
 * but simulation classifies it as an incomplete automaton.
 */
export function validateAutomaton(m: Automaton, type: MachineType): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const stateIds = new Set(m.states.map((s) => s.id));
  const alphabet = new Set(m.alphabet);

  if (m.states.length === 0) {
    issues.push({ severity: 'error', code: 'no-states', message: 'The machine has no states. Add at least one state.' });
  }

  const initials = m.states.filter((s) => s.isInitial);
  if (initials.length === 0) {
    issues.push({ severity: 'error', code: 'no-initial', message: 'No initial state is set. Select a state and mark it as initial.' });
  } else if (initials.length > 1) {
    issues.push({ severity: 'error', code: 'multiple-initial', message: `A machine must have exactly one initial state, but ${initials.length} are marked.`, stateId: initials[1].id });
  }

  if (m.alphabet.length === 0) {
    issues.push({ severity: 'warning', code: 'empty-alphabet', message: 'The input alphabet is empty. Add symbols in the Inspector.' });
  }
  const seenAlphabet = new Set<string>();
  for (const a of m.alphabet) {
    if (a.length !== 1) {
      issues.push({ severity: 'error', code: 'bad-alphabet-symbol', message: `Alphabet symbol "${a}" must be exactly one character.` });
    }
    if (a === EPSILON || a === EMPTY_SET) {
      issues.push({ severity: 'error', code: 'reserved-symbol', message: `"${a}" is reserved and cannot be part of the input alphabet.` });
    }
    if (seenAlphabet.has(a)) {
      issues.push({ severity: 'warning', code: 'duplicate-alphabet', message: `Alphabet symbol "${a}" is listed more than once.` });
    }
    seenAlphabet.add(a);
  }

  if (!m.states.some((s) => s.isAccepting)) {
    issues.push({ severity: 'info', code: 'no-accepting', message: 'The machine has no accepting state, so every string will be rejected.' });
  }

  const seenTransitions = new Set<string>();
  const deterministic = new Map<string, string>();
  for (const t of m.transitions) {
    if (!stateIds.has(t.source) || !stateIds.has(t.target)) {
      issues.push({ severity: 'error', code: 'invalid-reference', message: 'A transition references a state that does not exist.', transitionId: t.id });
      continue;
    }
    if (t.symbol === EPSILON) {
      if (type !== 'enfa') {
        issues.push({ severity: 'error', code: 'epsilon-not-allowed', message: `ε-transitions are only allowed in an ε-NFA (found on ${stateName(m, t.source)} → ${stateName(m, t.target)}).`, transitionId: t.id });
      }
    } else if (!alphabet.has(t.symbol)) {
      issues.push({ severity: 'error', code: 'symbol-not-in-alphabet', message: `Transition symbol "${t.symbol}" (${stateName(m, t.source)} → ${stateName(m, t.target)}) is not in the input alphabet.`, transitionId: t.id });
    }

    const key = `${t.source}\u0000${t.target}\u0000${t.symbol}`;
    if (seenTransitions.has(key)) {
      issues.push({ severity: 'warning', code: 'duplicate-transition', message: `Duplicate transition ${stateName(m, t.source)} --${t.symbol}--> ${stateName(m, t.target)}.`, transitionId: t.id });
    }
    seenTransitions.add(key);

    if (type === 'dfa') {
      const detKey = `${t.source}\u0000${t.symbol}`;
      const previous = deterministic.get(detKey);
      if (previous && previous !== t.target) {
        issues.push({
          severity: 'error',
          code: 'conflicting-transitions',
          message: `DFA conflict: ${stateName(m, t.source)} on "${t.symbol}" goes to both ${stateName(m, previous)} and ${stateName(m, t.target)}.`,
          transitionId: t.id,
        });
      } else {
        deterministic.set(detKey, t.target);
      }
    }
  }

  if (type === 'dfa' && initials.length === 1) {
    let missing = 0;
    for (const s of m.states) {
      for (const a of Array.from(alphabet)) {
        if (a.length !== 1 || a === EPSILON) continue;
        if (!deterministic.has(`${s.id}\u0000${a}`)) missing += 1;
      }
    }
    if (missing > 0) {
      issues.push({
        severity: 'warning',
        code: 'incomplete-dfa',
        message: `Incomplete DFA: ${missing} state-symbol transition${missing === 1 ? ' is' : 's are'} missing. A complete DFA needs one transition per state and alphabet symbol.`,
      });
    }
  }

  return issues;
}

export function hasErrors(issues: ValidationIssue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}

/** Validate alphabet and tokenize input. Automata work with one-character symbols. */
export function tokenizeInput(m: Automaton, input: string): { symbols: string[]; error?: string } {
  const symbols = Array.from(input);
  const alphabet = new Set(m.alphabet);
  const invalid = symbols.find((s) => !alphabet.has(s));
  if (invalid !== undefined) {
    return { symbols, error: `Symbol "${invalid}" is not in the input alphabet Σ = {${m.alphabet.join(', ') || '∅'}}.` };
  }
  return { symbols };
}

export function reachableStates(m: Automaton, type: MachineType): Set<string> {
  const initials = initialStates(m);
  const visited = new Set<string>();
  const queue = type === 'enfa' ? epsilonClosure(m, initials) : [...initials];
  for (const q of queue) visited.add(q);
  while (queue.length) {
    const q = queue.shift()!;
    for (const t of m.transitions) {
      if (t.source !== q) continue;
      if (t.symbol === EPSILON && type !== 'enfa') continue;
      if (!visited.has(t.target)) {
        visited.add(t.target);
        queue.push(t.target);
      }
    }
  }
  return visited;
}

/** All states reachable from `seeds` by zero or more ε-transitions (including seeds). */
export function epsilonClosure(m: Automaton, seeds: Iterable<string>): string[] {
  const visited = new Set<string>(seeds);
  const queue = [...visited];
  while (queue.length) {
    const q = queue.shift()!;
    for (const t of m.transitions) {
      if (t.source === q && t.symbol === EPSILON && !visited.has(t.target)) {
        visited.add(t.target);
        queue.push(t.target);
      }
    }
  }
  return [...visited];
}

/** ε-edges used while exploring the closure from seeds. */
function epsilonClosureWithEdges(m: Automaton, seeds: Iterable<string>): { states: string[]; edgeIds: string[] } {
  const visited = new Set<string>(seeds);
  const queue = [...visited];
  const edgeIds: string[] = [];
  while (queue.length) {
    const q = queue.shift()!;
    for (const t of m.transitions) {
      if (t.source === q && t.symbol === EPSILON && !visited.has(t.target)) {
        visited.add(t.target);
        edgeIds.push(t.id);
        queue.push(t.target);
      }
    }
  }
  return { states: [...visited], edgeIds };
}

/** One input-symbol move from a closed set of states. */
export function moveOnSymbol(m: Automaton, states: Iterable<string>, symbol: string): { states: string[]; transitionIds: string[] } {
  const from = new Set(states);
  const targets = new Set<string>();
  const transitionIds: string[] = [];
  for (const t of m.transitions) {
    if (t.symbol === symbol && from.has(t.source)) {
      targets.add(t.target);
      transitionIds.push(t.id);
    }
  }
  return { states: [...targets], transitionIds };
}

function uniqueById(ids: string[]): string[] {
  return [...new Set(ids)];
}

function makeVerdict(
  verdict: Verdict,
  accepted: boolean,
  reason: string,
  input: string,
  inputSymbols: string[],
  steps: TraceStep[],
  initial: string[],
  finalStates: string[],
  issues: ValidationIssue[],
  explanation: string[],
  acceptingPath?: PathStep[],
): SimulationResult {
  return {
    verdict,
    accepted,
    reason,
    input,
    inputSymbols,
    steps,
    initialStates: initial,
    finalStates,
    issues,
    acceptingPath,
    explanation,
    maxProgress: steps.length,
  };
}

/** Find one concrete accepting path for an NFA / ε-NFA with DFS. Used in Proof Studio. */
export function findAcceptingPath(m: Automaton, inputSymbols: string[], type: MachineType): PathStep[] | undefined {
  const initials = initialStates(m);
  if (initials.length !== 1) return undefined;
  const startId = initials[0];
  const accepting = new Set(acceptingStates(m));
  const useEpsilon = type === 'enfa';
  const n = inputSymbols.length;
  const failed = new Set<string>();

  const dfs = (stateId: string, index: number, path: PathStep[], active: Set<string>): PathStep[] | undefined => {
    const key = `${stateId}\u0000${index}`;
    if (failed.has(key)) return undefined;
    if (index === n && accepting.has(stateId)) return path;

    for (const t of m.transitions) {
      if (t.source !== stateId) continue;
      if (useEpsilon && t.symbol === EPSILON) {
        if (t.target === stateId || active.has(t.target)) continue;
        active.add(t.target);
        const result = dfs(t.target, index, [...path, { stateId: t.target, via: EPSILON, transitionId: t.id }], active);
        active.delete(t.target);
        if (result) return result;
      } else if (index < n && t.symbol === inputSymbols[index]) {
        // Self-loops are valid consuming steps: the input index always increases.
        active.add(t.target);
        const result = dfs(t.target, index + 1, [...path, { stateId: t.target, via: 'symbol', symbol: t.symbol, transitionId: t.id }], active);
        active.delete(t.target);
        if (result) return result;
      }
    }
    failed.add(key);
    return undefined;
  };

  return dfs(startId, 0, [{ stateId: startId, via: 'start' }], new Set([startId]));
}

function pathToText(m: Automaton, path: PathStep[]): string {
  let out = stateName(m, path[0].stateId);
  for (const step of path.slice(1)) {
    out += step.via === EPSILON ? ` --ε--> ${stateName(m, step.stateId)}` : ` --${step.symbol}--> ${stateName(m, step.stateId)}`;
  }
  return out;
}

function buildSimulationExplanation(
  m: Automaton,
  type: MachineType,
  result: Omit<SimulationResult, 'explanation' | 'maxProgress'>,
): string[] {
  const lines: string[] = [];
  const n = result.inputSymbols.length;
  const label = (ids: string[]) => (ids.length ? `{${ids.map((id) => stateName(m, id)).join(', ')}}` : '∅');

  if (result.verdict === 'INVALID INPUT') {
    lines.push(result.reason);
    lines.push('The simulation did not start because the input is not a word over the defined alphabet.');
    return lines;
  }

  if (result.verdict === 'INCOMPLETE AUTOMATON') {
    lines.push(result.reason);
    lines.push('No acceptance verdict is produced for an incomplete or structurally invalid machine.');
    return lines;
  }

  if (type === 'dfa') {
    if (n === 0) {
      lines.push(`The input is the empty string ε. The machine starts at ${stateName(m, result.initialStates[0] ?? '')}.`);
      lines.push(`No symbols are read, so the final state is ${stateName(m, result.finalStates[0] ?? '')}.`);
    } else {
      lines.push(`The machine begins at ${stateName(m, result.initialStates[0] ?? '')}.`);
      for (const row of result.steps) {
        const from = stateName(m, row.from[0] ?? '');
        const to = row.to[0] ? stateName(m, row.to[0]) : '—';
        lines.push(`It reads "${row.symbol}". The transition function maps δ(${from}, ${row.symbol}) = ${to}. The machine moves to ${to}.`);
      }
      lines.push(`After consuming the complete input, the machine is in ${stateName(m, result.finalStates[0] ?? '')}.`);
    }
    const finalId = result.finalStates[0];
    if (result.accepted) {
      lines.push(`Since ${stateName(m, finalId)} is an accepting state, the input is accepted.`);
    } else {
      lines.push(`Since ${stateName(m, finalId ?? '')} is not an accepting state, the input is rejected.`);
    }
    return lines;
  }

  // NFA / ε-NFA
  const isEnfa = type === 'enfa';
  if (isEnfa) {
    lines.push(`The machine starts from ${label(result.initialStates)}. This is the ε-closure of the initial state: every state reachable without reading input.`);
  } else {
    lines.push(`The machine starts with the active state set ${label(result.initialStates)}.`);
  }
  if (n === 0) {
    lines.push('The input is the empty string ε, so no input symbol is consumed.');
  } else {
    for (let i = 0; i < result.steps.length; i++) {
      const row = result.steps[i];
      if (row.symbol === null) continue;
      if (row.missing) break;
      if (isEnfa) {
        lines.push(`Step ${i + 1}: from ${label(row.from)}, reading "${row.symbol}" and taking the ε-closure gives ${label(row.to)}.`);
      } else {
        lines.push(`Step ${i + 1}: from ${label(row.from)}, reading "${row.symbol}" can move to ${label(row.to)} through ${row.transitionIds.length} transition${row.transitionIds.length === 1 ? '' : 's'}.`);
      }
      if (row.to.length === 0) {
        lines.push('No computation path survives this symbol, so the active set becomes empty.');
        break;
      }
    }
  }
  const consumedAll = result.steps.length === 0 || (result.steps[result.steps.length - 1]?.consumed ?? 0) >= n;
  const finalLabel = label(result.finalStates);
  if (result.accepted) {
    if (consumedAll) {
      lines.push(`After all input is consumed, the active state set is ${finalLabel}.`);
    }
    lines.push(`It contains an accepting state, so at least one computation path accepts the input.`);
    if (result.acceptingPath) {
      lines.push(`One accepting path: ${pathToText(m, result.acceptingPath)}.`);
    }
  } else if (finalLabel === '∅') {
    lines.push('Every computation path dies before the input is fully consumed. No path can accept the input.');
  } else {
    lines.push(`The final active set is ${finalLabel}. It contains no accepting state.`);
    lines.push('Every possible computation path ends in a non-accepting state, so the input is rejected.');
  }
  return lines;
}

/**
 * Run a DFA, NFA or ε-NFA on an input string.
 * The set-based semantics handle all three models; the DFA path additionally
 * reports missing or conflicting transitions precisely.
 */
export function simulateAutomaton(m: Automaton, type: MachineType, input: string): SimulationResult {
  const issues = validateAutomaton(m, type);
  const tokenized = tokenizeInput(m, input);
  const symbols = tokenized.symbols;

  if (hasErrors(issues)) {
    const structural = issues.filter((i) => i.severity === 'error');
    return makeVerdict(
      'INCOMPLETE AUTOMATON',
      false,
      `The machine is not a valid ${type === 'dfa' ? 'DFA' : type === 'nfa' ? 'NFA' : 'ε-NFA'}: ${structural[0].message}`,
      input,
      symbols,
      [],
      [],
      [],
      issues,
      [],
    );
  }
  if (tokenized.error) {
    return makeVerdict('INVALID INPUT', false, tokenized.error, input, symbols, [], [], [], issues, []);
  }

  const initials = initialStates(m);
  const accept = new Set(acceptingStates(m));
  const useEpsilon = type === 'enfa' || type === 'nfa';
  const closure = (seeds: Iterable<string>) => {
    if (type !== 'enfa') {
      const arr = [...new Set(seeds)];
      return { states: arr, edgeIds: [] as string[] };
    }
    return epsilonClosureWithEdges(m, seeds);
  };

  const startClosure = closure(initials);
  const initialSet = startClosure.states;
  const emptyTrace: TraceStep[] = [
    {
      step: 0,
      from: initialSet,
      symbol: null,
      to: initialSet,
      transitionIds: [],
      epsilonIds: startClosure.edgeIds,
      closureBefore: initialSet,
      closureAfter: initialSet,
      consumed: 0,
    },
  ];

  const steps: TraceStep[] = [];
  let active = initialSet;

  if (symbols.length === 0) {
    const accepted = active.some((q) => accept.has(q));
    const acceptingPath = accepted ? findAcceptingPath(m, symbols, type) : undefined;
    const base = {
      verdict: (accepted ? 'ACCEPTED' : 'REJECTED') as Verdict,
      accepted,
      reason: accepted
        ? `ε leads to an accepting state (${active.filter((q) => accept.has(q)).map((q) => stateName(m, q)).join(', ')}).`
        : 'After reading the empty string, no active state is accepting.',
      input,
      inputSymbols: symbols,
      steps: emptyTrace,
      initialStates: initialSet,
      finalStates: active,
      issues,
      acceptingPath,
    };
    return { ...base, explanation: buildSimulationExplanation(m, type, base), maxProgress: emptyTrace.length };
  }

  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    const before = active;
    const move = moveOnSymbol(m, before, symbol);
    const nextClosure = closure(move.states);
    let to = nextClosure.states;
    let transitionIds = uniqueById(move.transitionIds);
    let epsilonIds = nextClosure.edgeIds;
    let consumed = i + 1;
    let missing = false;

    if (type === 'dfa') {
      if (to.length === 0) {
        // No transition from the current state on this symbol.
        const row: TraceStep = {
          step: i,
          from: before,
          symbol,
          to: [],
          transitionIds: [],
          epsilonIds: [],
          closureBefore: before,
          closureAfter: [],
          consumed: i,
          missing: true,
        };
        steps.push(row);
        return makeVerdict(
          'INCOMPLETE AUTOMATON',
          false,
          `No transition is defined for δ(${stateName(m, before[0] ?? '')}, ${symbol}). The input is not rejected; the DFA is incomplete.`,
          input,
          symbols,
          steps,
          initialSet,
          [],
          issues,
          [],
        );
      }
      to = [to[0]];
      transitionIds = transitionIds.slice(0, 1);
    } else if (to.length === 0) {
      consumed = i + 1;
      steps.push({
        step: i,
        from: before,
        symbol,
        to: [],
        transitionIds: [],
        epsilonIds: [],
        closureBefore: before,
        closureAfter: [],
        consumed,
        missing: false,
      });
      active = [];
      // No path survives; remaining symbols cannot be read.
      break;
    }

    const row: TraceStep = {
      step: i,
      from: before,
      symbol,
      to,
      transitionIds,
      epsilonIds,
      closureBefore: before,
      closureAfter: to,
      consumed,
    };
    steps.push(row);
    active = to;
  }

  const accepted = active.some((q) => accept.has(q));
  const acceptingPath = accepted ? findAcceptingPath(m, symbols, type) : undefined;
  const consumedAll = steps.length === symbols.length && !steps.some((s) => s.missing) && active.length > 0;
  let reason: string;
  if (accepted) {
    reason = type === 'dfa'
      ? `The DFA ends in accepting state ${stateName(m, active[0])} after consuming the whole input.`
      : `After consuming the whole input, the active set is {${active.map((q) => stateName(m, q)).join(', ')}}, which contains an accepting state.`;
  } else if (!consumedAll) {
    reason = `No computation path survives symbol "${symbols[Math.max(0, steps.length - 1)] ?? ''}". The input is rejected.`;
  } else {
    reason = `After consuming the whole input, the active set is {${active.map((q) => stateName(m, q)).join(', ')}}. It contains no accepting state, so the input is rejected.`;
  }

  const base = {
    verdict: (accepted ? 'ACCEPTED' : 'REJECTED') as Verdict,
    accepted,
    reason,
    input,
    inputSymbols: symbols,
    steps,
    initialStates: initialSet,
    finalStates: active,
    issues,
    acceptingPath,
  };
  return { ...base, explanation: buildSimulationExplanation(m, type, base), maxProgress: steps.length };
}

/** Check whether two automata accept the same language on all test strings. */
export function automataAgree(m1: Automaton, t1: MachineType, m2: Automaton, t2: MachineType, testStrings: string[]): boolean {
  return testStrings.every((s) => simulateAutomaton(m1, t1, s).accepted === simulateAutomaton(m2, t2, s).accepted);
}

export function transitionLabel(transitions: AutomatonTransition[]): string {
  const symbols = Array.from(new Set(transitions.map((t) => t.symbol)));
  // Put ε last for readability.
  symbols.sort((a, b) => (a === EPSILON ? 1 : b === EPSILON ? -1 : a.localeCompare(b)));
  return symbols.join(', ');
}
