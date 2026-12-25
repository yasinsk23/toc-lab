import { EPSILON, EMPTY_SET, type Automaton, type AutomatonState, type AutomatonTransition } from '../types';

export type RegexNode =
  | { type: 'symbol'; symbol: string }
  | { type: 'epsilon' }
  | { type: 'empty' }
  | { type: 'concat'; left: RegexNode; right: RegexNode }
  | { type: 'union'; left: RegexNode; right: RegexNode }
  | { type: 'star'; child: RegexNode }
  | { type: 'plus'; child: RegexNode }
  | { type: 'optional'; child: RegexNode };

export class RegexSyntaxError extends Error {
  position: number;
  constructor(message: string, position: number) {
    super(message);
    this.name = 'RegexSyntaxError';
    this.position = position;
  }
}

type Token = { type: 'symbol' | 'epsilon' | 'empty' | 'union' | 'concat' | 'star' | 'plus' | 'optional' | 'lparen' | 'rparen'; value?: string; pos: number };

const META = new Set(['|', '*', '+', '?', '(', ')', '·']);

export function tokenizeRegex(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '\\') {
      if (i + 1 >= source.length) throw new RegexSyntaxError('A backslash must be followed by a symbol.', i);
      tokens.push({ type: 'symbol', value: source[i + 1], pos: i });
      i += 2;
      continue;
    }
    if (ch === '|' || ch === '∪') tokens.push({ type: 'union', pos: i });
    else if (ch === '·') tokens.push({ type: 'concat', pos: i });
    else if (ch === '*') tokens.push({ type: 'star', pos: i });
    else if (ch === '+') tokens.push({ type: 'plus', pos: i });
    else if (ch === '?') tokens.push({ type: 'optional', pos: i });
    else if (ch === '(') tokens.push({ type: 'lparen', pos: i });
    else if (ch === ')') tokens.push({ type: 'rparen', pos: i });
    else if (ch === EPSILON) tokens.push({ type: 'epsilon', pos: i });
    else if (ch === EMPTY_SET) tokens.push({ type: 'empty', pos: i });
    else tokens.push({ type: 'symbol', value: ch, pos: i });
    i += 1;
  }
  return tokens;
}

/**
 * Parse a regular expression with formal semantics.
 * Supported syntax: union (| or ∪), concatenation (implicit or ·), Kleene star *,
 * plus +, optional ?, parentheses, literals, ε and ∅. Escaping is supported: \*.
 */
export function parseRegex(source: string): RegexNode {
  if (source.trim() === '') throw new RegexSyntaxError('The regular expression is empty.', 0);
  const tokens = tokenizeRegex(source);
  let index = 0;

  const peek = () => tokens[index];
  const consume = () => tokens[index++];

  const parseUnion = (): RegexNode => {
    let node = parseConcat();
    while (peek()?.type === 'union') {
      consume();
      if (!peek() || peek().type === 'rparen' || peek().type === 'union') {
        throw new RegexSyntaxError('The union operator "|" needs an expression on both sides.', peek()?.pos ?? source.length);
      }
      node = { type: 'union', left: node, right: parseConcat() };
    }
    return node;
  };

  const canStartAtom = (t: Token | undefined) =>
    !!t && ['symbol', 'epsilon', 'empty', 'lparen'].includes(t.type);

  const parseConcat = (): RegexNode => {
    let node: RegexNode | undefined;
    while (peek()) {
      const t = peek()!;
      if (t.type === 'union' || t.type === 'rparen') break;
      if (t.type === 'concat') {
        consume();
        if (!canStartAtom(peek())) throw new RegexSyntaxError('Concatenation "·" needs an expression on both sides.', t.pos);
        continue;
      }
      if (!canStartAtom(t)) throw new RegexSyntaxError(`Unexpected "${t.value ?? t.type}" at position ${t.pos + 1}.`, t.pos);
      const atom = parsePostfix();
      node = node ? { type: 'concat', left: node, right: atom } : atom;
    }
    if (!node) {
      const t = peek();
      throw new RegexSyntaxError('Expected an expression.', t?.pos ?? source.length);
    }
    return node;
  };

  const parsePostfix = (): RegexNode => {
    let node = parseAtom();
    for (;;) {
      const t = peek();
      if (!t) break;
      if (t.type === 'star') {
        consume();
        node = { type: 'star', child: node };
      } else if (t.type === 'plus') {
        consume();
        node = { type: 'plus', child: node };
      } else if (t.type === 'optional') {
        consume();
        node = { type: 'optional', child: node };
      } else break;
    }
    return node;
  };

  const parseAtom = (): RegexNode => {
    const t = consume();
    if (!t) throw new RegexSyntaxError('The expression ends where an operand is expected.', source.length);
    switch (t.type) {
      case 'symbol':
        return { type: 'symbol', symbol: t.value! };
      case 'epsilon':
        return { type: 'epsilon' };
      case 'empty':
        return { type: 'empty' };
      case 'lparen': {
        if (peek()?.type === 'rparen') throw new RegexSyntaxError('Empty parentheses "()" are not a regular expression. Use ε for the empty string.', t.pos);
        const inner = parseUnion();
        const close = peek();
        if (!close || close.type !== 'rparen') throw new RegexSyntaxError('Missing closing parenthesis ")".', t.pos);
        consume();
        return inner;
      }
      case 'rparen':
        throw new RegexSyntaxError('Unmatched closing parenthesis ")".', t.pos);
      default:
        throw new RegexSyntaxError(`Unexpected "${t.value ?? t.type}" at position ${t.pos + 1}.`, t.pos);
    }
  };

  const ast = parseUnion();
  if (index < tokens.length) {
    const t = tokens[index];
    throw new RegexSyntaxError(t.type === 'rparen' ? 'Unmatched closing parenthesis ")".' : `Unexpected "${t.value ?? t.type}" at position ${t.pos + 1}.`, t.pos);
  }
  return ast;
}

export interface RegexBuildStep {
  title: string;
  detail: string;
  statesAdded: number;
}

export interface RegexToNfaResult {
  machine: Automaton;
  steps: RegexBuildStep[];
  explanation: string[];
}

function describe(node: RegexNode): { label: string; precedence: number } {
  switch (node.type) {
    case 'symbol':
      return { label: node.symbol, precedence: 3 };
    case 'epsilon':
      return { label: EPSILON, precedence: 3 };
    case 'empty':
      return { label: EMPTY_SET, precedence: 3 };
    case 'star':
    case 'plus':
    case 'optional':
      return { label: describe(node.child).label, precedence: 2 };
    case 'concat':
      return { label: describe(node.left).label, precedence: 1 };
    case 'union':
      return { label: describe(node.left).label, precedence: 0 };
  }
}

/** Thompson construction: regex AST → ε-NFA. */
export function regexToNfa(source: string): RegexToNfaResult {
  const ast = parseRegex(source);
  const states: AutomatonState[] = [];
  const transitions: AutomatonTransition[] = [];
  const steps: RegexBuildStep[] = [];
  let nextId = 0;
  let nextTransition = 0;

  const newState = (): string => {
    const id = `r${nextId}`;
    states.push({ id, name: `q${nextId}`, x: 0, y: 0, isInitial: false, isAccepting: false });
    nextId += 1;
    return id;
  };
  const edge = (from: string, to: string, symbol: string) => {
    transitions.push({ id: `rt${nextTransition++}`, source: from, target: to, symbol });
  };

  interface Fragment {
    start: string;
    end: string;
  }
  interface Built extends Fragment {
    label: string;
    precedence: number;
  }

  const build = (node: RegexNode): Built => {
    switch (node.type) {
      case 'symbol': {
        const start = newState();
        const end = newState();
        edge(start, end, node.symbol);
        steps.push({ title: `Symbol ${node.symbol}`, detail: `Create two states with one transition labelled "${node.symbol}".`, statesAdded: 2 });
        return { start, end, label: node.symbol, precedence: 3 };
      }
      case 'epsilon': {
        const start = newState();
        const end = newState();
        edge(start, end, EPSILON);
        steps.push({ title: 'Empty string ε', detail: 'Create two states connected by an ε-transition. The fragment accepts ε.', statesAdded: 2 });
        return { start, end, label: EPSILON, precedence: 3 };
      }
      case 'empty': {
        const start = newState();
        const end = newState();
        steps.push({ title: 'Empty language ∅', detail: 'Create two states with no path between them. The fragment accepts no strings.', statesAdded: 2 });
        return { start, end, label: EMPTY_SET, precedence: 3 };
      }
      case 'concat': {
        const left = build(node.left);
        const right = build(node.right);
        edge(left.end, right.start, EPSILON);
        steps.push({ title: 'Concatenation', detail: `Connect the accept state of the left fragment to the start state of the right fragment with ε.`, statesAdded: 0 });
        return { start: left.start, end: right.end, label: `${left.label}·${right.label}`, precedence: 1 };
      }
      case 'union': {
        const left = build(node.left);
        const right = build(node.right);
        const start = newState();
        const end = newState();
        edge(start, left.start, EPSILON);
        edge(start, right.start, EPSILON);
        edge(left.end, end, EPSILON);
        edge(right.end, end, EPSILON);
        steps.push({ title: 'Union', detail: 'Add a new start state and a new accept state. ε-branches allow the machine to choose either fragment.', statesAdded: 2 });
        return { start, end, label: `${left.label}|${right.label}`, precedence: 0 };
      }
      case 'star': {
        const child = build(node.child);
        const start = newState();
        const end = newState();
        edge(start, child.start, EPSILON);
        edge(start, end, EPSILON);
        edge(child.end, child.start, EPSILON);
        edge(child.end, end, EPSILON);
        steps.push({ title: 'Kleene star', detail: 'Add a new start and accept state. The loops allow zero repetitions (start → end) or any number of repetitions of the child.', statesAdded: 2 });
        return { start, end, label: `${child.label}*`, precedence: 2 };
      }
      case 'plus': {
        const child = build(node.child);
        const start = newState();
        const end = newState();
        edge(start, child.start, EPSILON);
        edge(child.end, child.start, EPSILON);
        edge(child.end, end, EPSILON);
        steps.push({ title: 'One or more (+)', detail: 'R+ = RR*. The child must be traversed at least once; a loop allows more repetitions.', statesAdded: 2 });
        return { start, end, label: `${child.label}+`, precedence: 2 };
      }
      case 'optional': {
        const child = build(node.child);
        const start = newState();
        const end = newState();
        edge(start, child.start, EPSILON);
        edge(start, end, EPSILON);
        edge(child.end, end, EPSILON);
        steps.push({ title: 'Optional (?)', detail: 'R? = R | ε. The bypass ε-edge allows the fragment to be skipped.', statesAdded: 2 });
        return { start, end, label: `${child.label}?`, precedence: 2 };
      }
    }
  };

  const fragment = build(ast);
  const initial = states.find((s) => s.id === fragment.start)!;
  initial.isInitial = true;
  states.find((s) => s.id === fragment.end)!.isAccepting = true;

  // Layout: BFS layers over transitions, so the Thompson machine reads left to right.
  const outgoing = new Map<string, string[]>();
  for (const t of transitions) {
    if (!outgoing.has(t.source)) outgoing.set(t.source, []);
    outgoing.get(t.source)!.push(t.target);
  }
  // First-visit BFS layering is safe for cyclic Thompson machines.
  const depth = new Map<string, number>([[fragment.start, 0]]);
  const queue = [fragment.start];
  while (queue.length) {
    const q = queue.shift()!;
    for (const target of outgoing.get(q) ?? []) {
      if (!depth.has(target)) {
        depth.set(target, (depth.get(q) ?? 0) + 1);
        queue.push(target);
      }
    }
  }
  const layers = new Map<number, string[]>();
  let maxDepth = 0;
  states.forEach((s) => {
    const d = depth.get(s.id) ?? 0;
    maxDepth = Math.max(maxDepth, d);
    if (!layers.has(d)) layers.set(d, []);
    layers.get(d)!.push(s.id);
  });
  for (const s of states) {
    const d = depth.get(s.id) ?? 0;
    const layer = layers.get(d)!;
    s.x = 70 + d * 120;
    s.y = 70 + layer.indexOf(s.id) * 86;
  }
  void maxDepth;

  const machine: Automaton = { states, transitions, alphabet: regexAlphabet(ast) };
  const explanation = [
    `The regex is parsed into a syntax tree with ${steps.length} construction node${steps.length === 1 ? '' : 's'}.`,
    'Thompson construction gives each syntax-tree node its own small ε-NFA fragment.',
    'Concatenation links fragments with ε; union and star add ε-branches and loops.',
    `The final ε-NFA has ${states.length} states and ${transitions.length} transitions. It accepts exactly the language described by the regex.`,
  ];
  return { machine, steps, explanation };
}

/** Literal symbols used in a parsed regex (to show its alphabet). */
export function regexAlphabet(node: RegexNode): string[] {
  const out = new Set<string>();
  const walk = (n: RegexNode) => {
    switch (n.type) {
      case 'symbol':
        out.add(n.symbol);
        break;
      case 'concat':
      case 'union':
        walk(n.left);
        walk(n.right);
        break;
      case 'star':
      case 'plus':
      case 'optional':
        walk(n.child);
        break;
      default:
        break;
    }
  };
  walk(node);
  return [...out];
}

export { META };
