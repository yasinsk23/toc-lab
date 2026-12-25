import { EPSILON, type PDA, type PDAState, type PDATransition } from '../types';

export interface PDAIssue {
  severity: 'error' | 'warning';
  message: string;
}

export interface PDAConfig {
  stateId: string;
  inputIndex: number;
  stack: string[]; // top of stack first
}

export interface PDATraceStep {
  config: PDAConfig;
  transition?: PDATransition;
  action: string;
  stackBefore: string[];
  stackAfter: string[];
}

export interface PDASimResult {
  verdict: 'ACCEPTED' | 'REJECTED' | 'INVALID INPUT' | 'INCOMPLETE PDA' | 'STEP LIMIT';
  accepted: boolean;
  reason: string;
  input: string;
  trace: PDATraceStep[];
  explored: number;
  acceptance: 'final' | 'empty';
}

export function validatePDA(pda: PDA): PDAIssue[] {
  const issues: PDAIssue[] = [];
  const stateIds = new Set(pda.states.map((s) => s.id));
  const inputSet = new Set(pda.inputAlphabet);
  const stackSet = new Set(pda.stackAlphabet);
  if (pda.states.length === 0) issues.push({ severity: 'error', message: 'The PDA has no states.' });
  const initials = pda.states.filter((s) => s.isInitial);
  if (initials.length !== 1) issues.push({ severity: 'error', message: initials.length === 0 ? 'Set one state as initial.' : 'A PDA must have exactly one initial state.' });
  if (pda.acceptBy === 'final' && !pda.states.some((s) => s.isAccepting)) issues.push({ severity: 'warning', message: 'Acceptance is by final state, but no state is accepting.' });
  if (!pda.stackAlphabet.includes(pda.initialStackSymbol)) issues.push({ severity: 'error', message: 'The initial stack symbol must belong to the stack alphabet.' });
  if (pda.stackAlphabet.some((s) => s.length !== 1 || s === EPSILON)) issues.push({ severity: 'error', message: 'Every stack alphabet symbol must be exactly one character and not ε.' });
  if (pda.inputAlphabet.some((s) => s.length !== 1 || s === EPSILON)) issues.push({ severity: 'error', message: 'Every input alphabet symbol must be exactly one character and not ε.' });
  for (const t of pda.transitions) {
    if (!stateIds.has(t.from) || !stateIds.has(t.to)) {
      issues.push({ severity: 'error', message: 'A transition references a state that does not exist.' });
      continue;
    }
    if (t.input !== EPSILON && !inputSet.has(t.input)) issues.push({ severity: 'error', message: `Input symbol "${t.input}" is not in the input alphabet.` });
    if (t.pop !== EPSILON && !stackSet.has(t.pop)) issues.push({ severity: 'error', message: `Pop symbol "${t.pop}" is not in the stack alphabet.` });
    const pushed = t.push === EPSILON ? [] : Array.from(t.push);
    for (const s of pushed) {
      if (!stackSet.has(s)) issues.push({ severity: 'error', message: `Push symbol "${s}" is not in the stack alphabet.` });
    }
  }
  return issues;
}

export function pdaStateName(pda: PDA, id: string): string {
  return pda.states.find((s) => s.id === id)?.name ?? id;
}

export function formatPDAConfig(pda: PDA, config: PDAConfig, inputSymbols: string[] = []): string {
  const remaining = inputSymbols.slice(config.inputIndex).join('') || EPSILON;
  return `(${pdaStateName(pda, config.stateId)}, ${remaining}, ${config.stack.join('') || EPSILON})`;
}

/** Check acceptance of one configuration. */
export function isAcceptingConfig(pda: PDA, config: PDAConfig, inputLength: number): boolean {
  if (config.inputIndex !== inputLength) return false;
  if (pda.acceptBy === 'empty') return config.stack.length === 0;
  return pda.states.find((s) => s.id === config.stateId)?.isAccepting === true;
}

/**
 * Apply one transition to a configuration.
 * Stack is stored top-first. `pop` = X replaces the top X; `pop` = ε leaves the
 * stack untouched. `push` = YZ puts Y on top (Y is pushed first, Z below it).
 * `push` = ε pushes nothing.
 */
export function applyPDATransition(config: PDAConfig, transition: PDATransition): PDAConfig | undefined {
  let stack = [...config.stack];
  if (transition.pop !== EPSILON) {
    if (stack.length === 0 || stack[0] !== transition.pop) return undefined;
    stack = stack.slice(1);
  }
  if (transition.push !== EPSILON) {
    stack = [...Array.from(transition.push), ...stack];
  }
  const inputIndex = config.inputIndex + (transition.input === EPSILON ? 0 : 1);
  return { stateId: transition.to, inputIndex, stack };
}

function configKey(c: PDAConfig): string {
  return `${c.stateId}\u0000${c.inputIndex}\u0000${c.stack.join('')}`;
}

/**
 * Nondeterministic PDA simulation by breadth-first search over configurations.
 * The first accepting configuration gives the shortest accepting computation.
 */
export function simulatePDA(pda: PDA, input: string, maxSteps = 160, maxConfigurations = 20000): PDASimResult {
  const issues = validatePDA(pda);
  const symbols = Array.from(input);
  const invalid = symbols.find((s) => !pda.inputAlphabet.includes(s));
  if (issues.some((i) => i.severity === 'error')) {
    return { verdict: 'INCOMPLETE PDA', accepted: false, reason: issues.find((i) => i.severity === 'error')!.message, input, trace: [], explored: 0, acceptance: pda.acceptBy };
  }
  if (invalid !== undefined) {
    return { verdict: 'INVALID INPUT', accepted: false, reason: `Symbol "${invalid}" is not in the PDA input alphabet {${pda.inputAlphabet.join(', ')}}.`, input, trace: [], explored: 0, acceptance: pda.acceptBy };
  }
  const initial = pda.states.find((s) => s.isInitial)!;
  const start: PDAConfig = { stateId: initial.id, inputIndex: 0, stack: [pda.initialStackSymbol] };
  interface Node {
    config: PDAConfig;
    parent: number;
    transition?: PDATransition;
    stackBefore: string[];
    depth: number;
  }
  const nodes: Node[] = [{ config: start, parent: -1, stackBefore: [], depth: 0 }];
  const visited = new Set<string>([configKey(start)]);
  let head = 0;

  const reconstruct = (index: number): PDATraceStep[] => {
    const chain: Node[] = [];
    let cursor = index;
    while (cursor >= 0) {
      chain.push(nodes[cursor]);
      cursor = nodes[cursor].parent;
    }
    chain.reverse();
    return chain.map((node, i) => {
      if (i === 0) {
        return { config: node.config, action: 'Initial configuration', stackBefore: [], stackAfter: [...node.config.stack] };
      }
      const prev = chain[i - 1];
      const t = node.transition!;
      const action = `${formatPDATransition(t)}`;
      return { config: node.config, transition: t, action, stackBefore: [...prev.config.stack], stackAfter: [...node.config.stack] };
    });
  };

  if (isAcceptingConfig(pda, start, symbols.length)) {
    return {
      verdict: 'ACCEPTED',
      accepted: true,
      reason: pda.acceptBy === 'final' ? `The PDA starts in accepting state ${initial.name}, so ε is accepted.` : 'The initial stack is empty (not possible with a start symbol), so ε is accepted.',
      input,
      trace: reconstruct(0),
      explored: 1,
      acceptance: pda.acceptBy,
    };
  }

  for (const s of symbols) {
    void s;
    break;
  }

  while (head < nodes.length) {
    const node = nodes[head];
    if (node.depth >= maxSteps) {
      head += 1;
      continue;
    }
    const nextSymbol = symbols[node.config.inputIndex];
    for (const t of pda.transitions) {
      if (t.from !== node.config.stateId) continue;
      if (t.input !== EPSILON && t.input !== nextSymbol) continue;
      const next = applyPDATransition(node.config, t);
      if (!next) continue;
      const key = configKey(next);
      if (visited.has(key)) continue;
      visited.add(key);
      const childIndex = nodes.length;
      nodes.push({ config: next, parent: head, transition: t, stackBefore: [...node.config.stack], depth: node.depth + 1 });
      if (isAcceptingConfig(pda, next, symbols.length)) {
        return {
          verdict: 'ACCEPTED',
          accepted: true,
          reason: pda.acceptBy === 'final'
            ? `The PDA reaches accepting state ${pdaStateName(pda, next.stateId)} after consuming all input. It takes ${node.depth + 1} transition${node.depth + 1 === 1 ? '' : 's'}.`
            : `The stack becomes empty after consuming all input. It takes ${node.depth + 1} transition${node.depth + 1 === 1 ? '' : 's'}.`,
          input,
          trace: reconstruct(childIndex),
          explored: visited.size,
          acceptance: pda.acceptBy,
        };
      }
      if (nodes.length >= maxConfigurations) break;
    }
    if (nodes.length >= maxConfigurations) break;
    head += 1;
  }

  const hitLimit = nodes.length >= maxConfigurations || nodes.some((n) => n.depth >= maxSteps);
  return {
    verdict: hitLimit ? 'STEP LIMIT' : 'REJECTED',
    accepted: false,
    reason: hitLimit
      ? `No accepting configuration was found within ${maxSteps} steps and ${maxConfigurations} configurations. The PDA may still accept with a longer computation.`
      : `No computation path reaches ${pda.acceptBy === 'final' ? 'an accepting state' : 'an empty stack'} after consuming the complete input. The PDA rejects the string.`,
    input,
    trace: [],
    explored: visited.size,
    acceptance: pda.acceptBy,
  };
}

export function formatPDATransition(t: PDATransition): string {
  return `${t.input}, ${t.pop} → ${t.push || EPSILON}`;
}

/** Create a sample PDA for { a^n b^n | n >= 1 }. */
export function createAnBnPDA(): PDA {
  const states: PDAState[] = [
    { id: 'p0', name: 'q0', x: 0, y: 0, isInitial: true, isAccepting: false },
    { id: 'p1', name: 'q1', x: 0, y: 0, isInitial: false, isAccepting: false },
    { id: 'p2', name: 'q2', x: 0, y: 0, isInitial: false, isAccepting: true },
  ];
  const transitions: PDATransition[] = [
    { id: 'pt0', from: 'p0', to: 'p0', input: 'a', pop: 'Z', push: 'AZ' },
    { id: 'pt1', from: 'p0', to: 'p0', input: 'a', pop: 'A', push: 'AA' },
    { id: 'pt2', from: 'p0', to: 'p1', input: 'b', pop: 'A', push: EPSILON },
    { id: 'pt3', from: 'p1', to: 'p1', input: 'b', pop: 'A', push: EPSILON },
    { id: 'pt4', from: 'p1', to: 'p2', input: EPSILON, pop: 'Z', push: 'Z' },
  ];
  return { states, inputAlphabet: ['a', 'b'], stackAlphabet: ['Z', 'A'], initialStackSymbol: 'Z', acceptBy: 'final', transitions };
}

/** Create a sample PDA that accepts { a^n b^n | n >= 0 } by empty stack. */
export function createAnBnEmptyStackPDA(): PDA {
  const pda = createAnBnPDA();
  pda.acceptBy = 'empty';
  pda.states = pda.states.map((s) => ({ ...s, isAccepting: s.id === 'p2' }));
  pda.transitions = [
    ...pda.transitions.filter((t) => t.id !== 'pt4'),
    { id: 'pt4', from: 'p1', to: 'p2', input: EPSILON, pop: 'Z', push: EPSILON },
  ];
  return pda;
}
