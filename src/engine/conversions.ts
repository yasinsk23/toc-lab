import {
  EMPTY_SET,
  EPSILON,
  type Automaton,
  type AutomatonState,
  type AutomatonTransition,
  type MachineType,
} from '../types';
import {
  acceptingStates,
  epsilonClosure,
  hasErrors,
  initialStates,
  moveOnSymbol,
  simulateAutomaton,
  stateById,
  stateName,
  validateAutomaton,
} from './automata';

export class ConversionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConversionError';
  }
}

export interface SubsetStep {
  index: number;
  name: string;
  subset: string[];
  isInitial: boolean;
  isAccepting: boolean;
  moves: { symbol: string; target: string; targetSubset: string[] }[];
}

export interface NfaToDfaResult {
  machine: Automaton;
  steps: SubsetStep[];
  explanation: string[];
  stateLabels: Record<string, string>;
}

export interface EnfaToNfaResult {
  machine: Automaton;
  steps: { title: string; detail: string }[];
  explanation: string[];
}

export interface MinimizeGroup {
  name: string;
  states: string[];
  isAccepting: boolean;
  isInitial: boolean;
}

export interface MinimizeStage {
  index: number;
  title: string;
  detail: string;
  groups: { name: string; states: string[] }[];
}

export interface MinimizeResult {
  machine: Automaton;
  stages: MinimizeStage[];
  groups: MinimizeGroup[];
  explanation: string[];
  unreachable: string[];
  removedCount: number;
}

export interface RegexEliminationRoute {
  from: string;
  to: string;
  regex: string;
}

export interface RegexStep {
  eliminated: string;
  loop: string;
  routes: RegexEliminationRoute[];
  remaining: string[];
  expression: string;
}

export interface DfaToRegexResult {
  regex: string;
  steps: RegexStep[];
  explanation: string[];
}

function requireValid(m: Automaton, type: MachineType): void {
  const issues = validateAutomaton(m, type);
  const errors = issues.filter((i) => i.severity === 'error');
  if (errors.length) throw new ConversionError(errors[0].message);
  if (m.alphabet.length === 0) throw new ConversionError('The input alphabet is empty. Define at least one input symbol first.');
}

function grid(states: AutomatonState[], columns = 3): AutomatonState[] {
  return states.map((s, i) => ({ ...s, x: 80 + (i % columns) * 230, y: 70 + Math.floor(i / columns) * 130 }));
}

/**
 * Subset construction. Works for NFAs and ε-NFAs; for ε-NFAs the initial
 * subset and every move are closed under ε-transitions.
 */
export function nfaToDfa(source: Automaton, sourceType: MachineType): NfaToDfaResult {
  requireValid(source, sourceType);
  const initials = initialStates(source);
  if (initials.length !== 1) throw new ConversionError('Subset construction needs exactly one initial state.');
  const useClosure = sourceType === 'enfa';
  const close = (seeds: Iterable<string>) => (useClosure ? epsilonClosure(source, seeds) : [...new Set(seeds)]);
  const order = new Map(source.states.map((s, i) => [s.id, i]));
  const canonical = (ids: Iterable<string>) => [...new Set(ids)].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  const keyOf = (ids: string[]) => canonical(ids).join('\u0000');

  const startSubset = canonical(close(initials));
  const subsetToId = new Map<string, string>([[keyOf(startSubset), 'd0']]);
  const queue: { id: string; subset: string[] }[] = [{ id: 'd0', subset: startSubset }];
  const dfaStates: AutomatonState[] = [];
  const dfaTransitions: AutomatonTransition[] = [];
  const steps: SubsetStep[] = [];
  const stateLabels: Record<string, string> = {};
  const accepting = new Set(acceptingStates(source));
  let counter = 0;

  const labelFor = (subset: string[]) =>
    subset.length === 0 ? EMPTY_SET : `{${canonical(subset).map((id) => stateName(source, id)).join(', ')}}`;

  while (queue.length) {
    const { id, subset } = queue.shift()!;
    const name = labelFor(subset);
    stateLabels[id] = name;
    const isAccepting = subset.some((q) => accepting.has(q));
    dfaStates.push({ id, name, x: 0, y: 0, isInitial: counter === 0, isAccepting });
    counter += 1;

    const step: SubsetStep = { index: Number(id.slice(1)), name, subset: canonical(subset), isInitial: id === 'd0', isAccepting, moves: [] };

    for (const symbol of source.alphabet) {
      const move = moveOnSymbol(source, subset, symbol);
      const nextSubset = canonical(close(move.states));
      const nextKey = keyOf(nextSubset);
      let targetId = subsetToId.get(nextKey);
      if (!targetId) {
        targetId = `d${subsetToId.size}`;
        subsetToId.set(nextKey, targetId);
        queue.push({ id: targetId, subset: nextSubset });
      }
      dfaTransitions.push({ id: `delta_${id}_${symbol}`, source: id, target: targetId, symbol });
      step.moves.push({ symbol, target: targetId, targetSubset: nextSubset });
    }
    steps.push(step);
  }

  const machine: Automaton = {
    states: grid(dfaStates, 3),
    transitions: dfaTransitions,
    alphabet: [...source.alphabet],
  };

  const explanation: string[] = [
    `The initial DFA state is the ${useClosure ? 'ε-closure of the ' : ''}initial subset of the ${sourceType === 'enfa' ? 'ε-NFA' : 'NFA'}: ${labelFor(startSubset)}.`,
    'For every DFA state (a subset S) and every symbol a, compute the reachable NFA states and take the ε-closure when needed.',
    'Each distinct resulting subset becomes one DFA state. The empty subset, when reached, is a dead state named ∅.',
    `The construction produced ${dfaStates.length} DFA state${dfaStates.length === 1 ? '' : 's'} and ${dfaTransitions.length} transition${dfaTransitions.length === 1 ? '' : 's'}.`,
    'A DFA state is accepting exactly when its subset contains at least one accepting state of the source machine. By construction, the DFA accepts the same language.',
  ];

  return { machine, steps, explanation, stateLabels };
}

/** ε-NFA → NFA without ε-transitions by folding closures into moves. */
export function enfaToNfa(source: Automaton): EnfaToNfaResult {
  requireValid(source, 'enfa');
  const initials = initialStates(source);
  if (initials.length !== 1) throw new ConversionError('The ε-NFA needs exactly one initial state.');
  const oldIds = new Set(source.states.map((s) => s.id));
  let newStartId = 's0';
  let k = 0;
  while (oldIds.has(newStartId)) newStartId = `s${++k}`;
  const originalOrder = new Map(source.states.map((s, i) => [s.id, i]));
  const sortIds = (ids: Iterable<string>) => [...new Set(ids)].sort((a, b) => (originalOrder.get(a) ?? -1) - (originalOrder.get(b) ?? -1));
  const accepting = new Set(acceptingStates(source));
  const startClosure = epsilonClosure(source, initials);
  const startAccepts = startClosure.some((q) => accepting.has(q));

  const states: AutomatonState[] = [
    { id: newStartId, name: 's0', x: 0, y: 0, isInitial: true, isAccepting: startAccepts },
    ...source.states.map((s) => ({ ...s, isInitial: false })),
  ];
  const transitions: AutomatonTransition[] = [];
  let t = 0;
  const seen = new Set<string>();
  const add = (a: string, b: string, symbol: string) => {
    const key = `${a}\u0000${b}\u0000${symbol}`;
    if (seen.has(key) || a === b) return;
    seen.add(key);
    transitions.push({ id: `nfa_${t++}`, source: a, target: b, symbol });
  };

  // Moves from the new initial state use the whole initial ε-closure.
  for (const symbol of source.alphabet) {
    const move = moveOnSymbol(source, startClosure, symbol);
    const targets = epsilonClosure(source, move.states);
    for (const target of sortIds(targets)) add(newStartId, target, symbol);
  }
  // Moves from every original state fold the closure before and after the move.
  for (const q of source.states) {
    const closedBefore = epsilonClosure(source, [q.id]);
    for (const symbol of source.alphabet) {
      const move = moveOnSymbol(source, closedBefore, symbol);
      const targets = epsilonClosure(source, move.states);
      for (const target of sortIds(targets)) add(q.id, target, symbol);
    }
  }

  // Remove original initial marker if the new start replaced it; keep acceptance.
  const machine: Automaton = { states: grid(states, 3), transitions, alphabet: [...source.alphabet] };
  const steps = [
    { title: 'Add a new initial state', detail: `Create ${newStartId}. It is accepting if ε reaches an old accepting state from the old initial state (${startAccepts ? 'yes' : 'no'}).` },
    { title: 'Fold ε-closures into transitions', detail: 'For each state p and symbol a, δ′(p, a) = ε-closure(δ(ε-closure(p), a)). Add one ε-free transition for every state in that set.' },
    { title: 'Connect the new start', detail: `For each a, δ′(s0, a) = ε-closure(δ(ε-closure(q0), a)). The old initial state is no longer initial.` },
    { title: 'Remove ε-transitions', detail: `${transitions.length} ε-free transitions remain. The NFA accepts the same language as the original ε-NFA.` },
  ];
  const explanation = [
    'Eliminating ε-moves must preserve both the empty string and moves that use ε before or after reading a symbol.',
    'A fresh initial state handles acceptance of ε and moves out of the old initial ε-closure without adding ε-edges.',
    'Every transition of the resulting NFA corresponds to exactly one input symbol, so the result is a genuine NFA.',
  ];
  return { machine, steps, explanation };
}

/** DFA minimization by partition refinement. */
export function minimizeDFA(source: Automaton): MinimizeResult {
  requireValid(source, 'dfa');
  const initials = initialStates(source);
  if (initials.length !== 1) throw new ConversionError('The DFA needs exactly one initial state.');
  const alphabet = [...source.alphabet];
  const complete = source.states.every((s) => alphabet.every((a) => source.transitions.some((t) => t.source === s.id && t.symbol === a)));
  if (!complete) throw new ConversionError('DFA minimization needs a complete DFA. Add the missing transitions first, or use subset construction to create a complete DFA.');

  // Remove unreachable states first.
  const reachable = new Set<string>([initials[0]]);
  const queue = [initials[0]];
  while (queue.length) {
    const q = queue.shift()!;
    for (const a of alphabet) {
      const t = source.transitions.find((x) => x.source === q && x.symbol === a);
      if (t && !reachable.has(t.target)) {
        reachable.add(t.target);
        queue.push(t.target);
      }
    }
  }
  const order = new Map(source.states.map((s, i) => [s.id, i]));
  const reachableIds = source.states.filter((s) => reachable.has(s.id)).map((s) => s.id);
  const unreachable = source.states.filter((s) => !reachable.has(s.id)).map((s) => s.name);
  const accepting = new Set(acceptingStates(source));
  const delta = (q: string, a: string) => source.transitions.find((t) => t.source === q && t.symbol === a)!.target;

  const sortedIds = (ids: string[]) => [...ids].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  const groupName = (ids: string[]) => {
    const sorted = sortedIds(ids);
    return { name: `{${sorted.map((id) => stateName(source, id)).join(', ')}}`, states: sorted.map((id) => stateName(source, id)) };
  };
  let groups: string[][] = [
    reachableIds.filter((q) => accepting.has(q)),
    reachableIds.filter((q) => !accepting.has(q)),
  ].filter((g) => g.length > 0);
  groups = groups.map((g) => [...g].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0)));

  const groupIndex = (q: string, current: string[][]) => current.findIndex((g) => g.includes(q));
  const snapshot = (list: string[][]) => list.map((g) => groupName(g));
  const stages: MinimizeStage[] = [
    { index: 0, title: 'Initial partition', detail: 'Split reachable states into accepting states F and non-accepting states Q \\ F.', groups: snapshot(groups) },
  ];

  let round = 0;
  // Partition refinement: two states in one block are separated as soon as
  // some symbol moves them into different blocks.
  for (;;) {
    const index = groups.map((g) => g.map((q) => ({ q, signature: alphabet.map((a) => groupIndex(delta(q, a), groups)).join(',') })));
    const next: string[][] = [];
    const reasons: string[] = [];
    for (const block of index) {
      const buckets = new Map<string, string[]>();
      for (const { q, signature } of block) {
        if (!buckets.has(signature)) buckets.set(signature, []);
        buckets.get(signature)!.push(q);
      }
      if (buckets.size > 1) {
        reasons.push(`A block splits because its states have different target blocks: ${[...buckets.entries()].map(([sig, qs]) => `[${qs.map((q) => stateName(source, q)).join(', ')}] → (${sig})`).join(' vs ')}.`);
      }
      for (const ids of buckets.values()) next.push(ids.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0)));
    }
    round += 1;
    if (next.length === groups.length) break;
    groups = next.sort((a, b) => (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0));
    stages.push({
      index: round,
      title: `Refinement ${round}`,
      detail: reasons.join(' ') || 'Blocks were split by their transition signatures.',
      groups: snapshot(groups),
    });
  }
  const rounds = round;

  const groupOf = new Map<string, number>();
  groups.forEach((g, i) => g.forEach((q) => groupOf.set(q, i)));
  const initGroup = groupOf.get(initials[0]) ?? 0;
  // Put the initial block first, then keep others in discovery order.
  const ordered = [groups[initGroup], ...groups.filter((_, i) => i !== initGroup)];
  const finalOf = new Map<string, number>();
  ordered.forEach((g, i) => g.forEach((q) => finalOf.set(q, i)));

  const mStates: AutomatonState[] = ordered.map((g, i) => {
    const ids = [...g].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    return {
      id: `m${i}`,
      name: groupName(ids).name,
      x: 0,
      y: 0,
      isInitial: i === 0,
      isAccepting: accepting.has(ids[0]),
    };
  });
  const mTransitions: AutomatonTransition[] = [];
  const seen = new Set<string>();
  ordered.forEach((g, i) => {
    for (const a of alphabet) {
      const target = finalOf.get(delta(g[0], a))!;
      const key = `${i}\u0000${target}\u0000${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      mTransitions.push({ id: `min_${i}_${target}_${a}`, source: `m${i}`, target: `m${target}`, symbol: a });
    }
  });

  const finalGroups: MinimizeGroup[] = ordered.map((g, i) => ({
    name: groupName(g).name,
    states: g.map((q) => stateName(source, q)),
    isAccepting: accepting.has(g[0]),
    isInitial: i === 0,
  }));
  const equivalent = finalGroups.filter((g) => g.states.length > 1).map((g) => g.states.join(' ≡ '));

  const explanation: string[] = [];
  if (unreachable.length) explanation.push(`Unreachable states were removed first: ${unreachable.join(', ')}.`);
  explanation.push('Initial partition: accepting states are separated from non-accepting states because they already behave differently on ε.');
  explanation.push(`Refinement used transition signatures over Σ = {${alphabet.join(', ')}}. It stopped after ${rounds} round${rounds === 1 ? '' : 's'}, when no block could be split again.`);
  if (equivalent.length) explanation.push(`Equivalent states in the final DFA: ${equivalent.join('; ')}.`);
  else explanation.push('No two states are equivalent, so every state remains in its own block.');
  explanation.push(`The minimized DFA has ${mStates.length} state${mStates.length === 1 ? '' : 's'} instead of ${reachableIds.length} reachable state${reachableIds.length === 1 ? '' : 's'}. Every block is a Myhill–Nerode equivalence class, so the language is unchanged.`);
  if (rounds === 1 && equivalent.length === 0) explanation.push('No further refinement was needed: the initial accepting / non-accepting partition is already stable.');

  return { machine: { states: grid(mStates, 3), transitions: mTransitions, alphabet }, stages, groups: finalGroups, explanation, unreachable, removedCount: reachableIds.length - mStates.length };
}

/* ------------------------------------------------------------------ */
/* DFA → regular expression: state elimination on a generalized NFA.  */
/* ------------------------------------------------------------------ */

export function isSingleRegexAtom(r: string): boolean {
  if (r.length === 1) return true;
  if (!r.startsWith('(')) return false;
  let depth = 0;
  let escaped = false;
  for (let i = 0; i < r.length; i++) {
    const ch = r[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '(') depth += 1;
    if (ch === ')') {
      depth -= 1;
      if (depth === 0) return i === r.length - 1 || r.slice(i + 1) === '*';
    }
  }
  return false;
}

/** True when r ends with a * whose operand is the whole expression. */
export function hasTopLevelStar(r: string): boolean {
  if (!r.endsWith('*')) return false;
  const head = r.slice(0, -1);
  return isSingleRegexAtom(head);
}

export function splitTopLevel(r: string, separator = '|'): string[] {
  const parts: string[] = [];
  let depth = 0;
  let escaped = false;
  let start = 0;
  for (let i = 0; i < r.length; i++) {
    const ch = r[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === separator && depth === 0) {
      parts.push(r.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(r.slice(start));
  return parts;
}

export function regexUnion(a: string | undefined, b: string | undefined): string | undefined {
  if (!a || a === EMPTY_SET) return b && b !== EMPTY_SET ? b : undefined;
  if (!b || b === EMPTY_SET) return a;
  const parts = [...splitTopLevel(a, '|'), ...splitTopLevel(b, '|')];
  const unique: string[] = [];
  for (const p of parts) if (p && !unique.includes(p)) unique.push(p);
  return unique.length === 0 ? undefined : unique.join('|');
}

/** Concatenate two regexes using precedence-preserving parentheses. */
export function regexConcat(a: string, b: string): string {
  if (a === EMPTY_SET || b === EMPTY_SET) return EMPTY_SET;
  if (a === EPSILON || a === '') return b;
  if (b === EPSILON || b === '') return a;
  const left = splitTopLevel(a, '|').length > 1 ? `(${a})` : a;
  const right = splitTopLevel(b, '|').length > 1 ? `(${b})` : b;
  return `${left}${right}`;
}

/** Kleene star with identities (∅* = ε, ε* = ε, R** = R*). */
export function regexStar(a: string | undefined): string {
  if (!a || a === EMPTY_SET || a === EPSILON) return EPSILON;
  if (hasTopLevelStar(a)) return a;
  return isSingleRegexAtom(a) ? `${a}*` : `(${a})*`;
}

function symbolForRegex(symbol: string): string {
  return /[|*+?()\\\s]/.test(symbol) ? `\\${symbol}` : symbol;
}

/** DFA → regular expression. State elimination. Returns a parseable regex. */
export function dfaToRegex(source: Automaton): DfaToRegexResult {
  requireValid(source, 'dfa');
  const initials = initialStates(source);
  if (initials.length !== 1) throw new ConversionError('The DFA needs exactly one initial state.');
  const accepting = new Set(acceptingStates(source));

  // New start and new accept state, so every original state can be eliminated.
  const startId = '__start__';
  const acceptId = '__accept__';
  const ids = source.states.map((s) => s.id);
  const names = new Map<string, string>(source.states.map((s) => [s.id, s.name]));
  names.set(startId, 'S');
  names.set(acceptId, 'A');
  type Edge = { from: string; to: string; regex: string };
  const edges = new Map<string, Edge>();
  const key = (from: string, to: string) => `${from}\u0000${to}`;
  const addEdge = (from: string, to: string, regex: string) => {
    const k = key(from, to);
    const existing = edges.get(k);
    const merged = regexUnion(existing?.regex, regex);
    if (merged) edges.set(k, { from, to, regex: merged });
  };
  const removeEdge = (from: string, to: string) => edges.delete(key(from, to));
  const getEdge = (from: string, to: string) => edges.get(key(from, to))?.regex;

  addEdge(startId, initials[0], EPSILON);
  for (const q of accepting) addEdge(q, acceptId, EPSILON);
  for (const t of source.transitions) {
    if (t.symbol === EPSILON) throw new ConversionError('DFA → regex expects a DFA without ε-transitions.');
    addEdge(t.source, t.target, symbolForRegex(t.symbol));
  }

  // Eliminate low-degree states first to keep the expression smaller.
  const originalIds = [...ids];
  const degree = (q: string) => {
    let d = 0;
    for (const e of edges.values()) if (e.from === q || e.to === q) d += 1;
    return d;
  };
  originalIds.sort((a, b) => degree(a) - degree(b) || source.states.findIndex((s) => s.id === a) - source.states.findIndex((s) => s.id === b));

  let remaining = new Set<string>([startId, acceptId, ...originalIds]);
  const steps: RegexStep[] = [];
  for (const q of originalIds) {
    const loop = getEdge(q, q);
    const incoming = [...remaining].filter((p) => p !== q && getEdge(p, q) !== undefined);
    const outgoing = [...remaining].filter((r) => r !== q && getEdge(q, r) !== undefined);
    const routes: RegexEliminationRoute[] = [];
    for (const p of incoming) {
      for (const r of outgoing) {
        const part = regexConcat(regexConcat(getEdge(p, q)!, regexStar(loop)), getEdge(q, r)!);
        addEdge(p, r, part);
        routes.push({ from: names.get(p) ?? p, to: names.get(r) ?? r, regex: part });
      }
    }
    for (const p of incoming) removeEdge(p, q);
    for (const r of outgoing) removeEdge(q, r);
    removeEdge(q, q);
    remaining = new Set([...remaining].filter((x) => x !== q));
    steps.push({
      eliminated: stateName(source, q),
      loop: loop ?? EMPTY_SET,
      routes,
      remaining: [...remaining].map((x) => names.get(x) ?? x),
      expression: regexUnion(getEdge(startId, acceptId), undefined) ?? EMPTY_SET,
    });
  }

  const regex = regexUnion(getEdge(startId, acceptId), undefined) ?? EMPTY_SET;
  const explanation: string[] = [
    'Add a new start state S with an ε-edge to the old initial state, and a new accepting state A with ε-edges from every old accepting state.',
    'The result is a generalized NFA (GNFA) whose edges carry regular expressions.',
    'Eliminate each original state q. For every path p → q → r with loop q → q, add (R(p,q))(R(q,q))*(R(q,r)) to the edge p → r, taking the union with any existing expression.',
    'After all original states are removed, the expression on S → A is the equivalent regular expression.',
    `Final expression: ${regex}`,
  ];
  return { regex, steps, explanation };
}

/** Verify subset / minimization results on a collection of strings (used by tests and reports). */
export function checkEquivalence(a: Automaton, ta: MachineType, b: Automaton, tb: MachineType, strings: string[]): string[] {
  return strings.filter((s) => simulateAutomaton(a, ta, s).accepted !== simulateAutomaton(b, tb, s).accepted);
}

export { stateById };
