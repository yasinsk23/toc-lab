import { describe, expect, it } from 'vitest';
import { EPSILON, type Automaton } from '../types';
import {
  automataAgree,
  epsilonClosure,
  findAcceptingPath,
  simulateAutomaton,
  validateAutomaton,
} from './automata';
import {
  checkEquivalence,
  dfaToRegex,
  enfaToNfa,
  minimizeDFA,
  nfaToDfa,
} from './conversions';
import { parseRegex, regexAlphabet, regexToNfa } from './regex';
import {
  analyzeCFG,
  buildParseTree,
  deriveString,
  findAmbiguityWitness,
  parseProductionLine,
  simplifyGrammar,
  toChomskyNormalForm,
  validateCFG,
} from './grammar';
import { simulatePDA, validatePDA, createAnBnPDA, createAnBnEmptyStackPDA } from './pda';
import { createEvenBsTM, createZeroOneNTM, simulateTM, validateTM } from './turing';
import type { CFG } from '../types';

function A(states: [string, boolean, boolean][], transitions: [string, string, string][], alphabet: string[]): Automaton {
  return {
    alphabet,
    states: states.map(([id, isInitial, isAccepting], i) => ({ id, name: id, x: i * 100, y: 0, isInitial, isAccepting })),
    transitions: transitions.map(([source, target, symbol], i) => ({ id: `t${i}`, source, target, symbol })),
  };
}

const endsWith1 = A(
  [
    ['q0', true, false],
    ['q1', false, true],
  ],
  [
    ['q0', 'q0', '0'],
    ['q0', 'q1', '1'],
    ['q1', 'q0', '0'],
    ['q1', 'q1', '1'],
  ],
  ['0', '1'],
);

const containsAB = A(
  [
    ['q0', true, false],
    ['q1', false, false],
    ['q2', false, true],
  ],
  [
    ['q0', 'q0', 'a'],
    ['q0', 'q0', 'b'],
    ['q0', 'q1', 'a'],
    ['q1', 'q2', 'b'],
  ],
  ['a', 'b'],
);

const endsWithAEnfa = A(
  [
    ['q0', true, false],
    ['q1', false, false],
    ['q2', false, true],
  ],
  [
    ['q0', 'q0', 'a'],
    ['q0', 'q0', 'b'],
    ['q0', 'q1', EPSILON],
    ['q1', 'q2', 'a'],
  ],
  ['a', 'b'],
);

const cyclicEnfa = A(
  [
    ['q0', true, true],
    ['q1', false, false],
    ['q2', false, true],
  ],
  [
    ['q0', 'q1', EPSILON],
    ['q1', 'q2', EPSILON],
    ['q2', 'q0', EPSILON],
    ['q1', 'q1', 'a'],
  ],
  ['a'],
);

const incompleteDfa = A(
  [
    ['q0', true, false],
    ['q1', false, true],
  ],
  [['q0', 'q1', '0']],
  ['0', '1'],
);

const nonDet = A(
  [
    ['q0', true, false],
    ['q1', false, false],
    ['q2', false, true],
  ],
  [
    ['q0', 'q0', 'a'],
    ['q0', 'q1', 'a'],
    ['q1', 'q2', 'b'],
  ],
  ['a', 'b'],
);

describe('DFA engine', () => {
  it('accepts strings ending in 1 and rejects others', () => {
    expect(simulateAutomaton(endsWith1, 'dfa', '1011').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(endsWith1, 'dfa', '1010').verdict).toBe('REJECTED');
    expect(simulateAutomaton(endsWith1, 'dfa', '1').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(endsWith1, 'dfa', '0').verdict).toBe('REJECTED');
  });

  it('handles the empty string', () => {
    const r = simulateAutomaton(endsWith1, 'dfa', '');
    expect(r.verdict).toBe('REJECTED');
    expect(r.steps).toHaveLength(1);
    const even0 = A([['q0', true, true], ['q1', false, false]], [['q0', 'q1', '0'], ['q1', 'q0', '0']], ['0']);
    expect(simulateAutomaton(even0, 'dfa', '').verdict).toBe('ACCEPTED');
  });

  it('produces a real trace with from, symbol and to states', () => {
    const r = simulateAutomaton(endsWith1, 'dfa', '1011');
    expect(r.steps.map((s) => [s.from[0], s.symbol, s.to[0]])).toEqual([
      ['q0', '1', 'q1'],
      ['q1', '0', 'q0'],
      ['q0', '1', 'q1'],
      ['q1', '1', 'q1'],
    ]);
    expect(r.explanation.length).toBeGreaterThan(4);
  });

  it('distinguishes invalid input from rejection', () => {
    const r = simulateAutomaton(endsWith1, 'dfa', '102');
    expect(r.verdict).toBe('INVALID INPUT');
    expect(r.accepted).toBe(false);
  });

  it('reports an incomplete DFA instead of rejecting a missing transition', () => {
    const r = simulateAutomaton(incompleteDfa, 'dfa', '01');
    expect(r.verdict).toBe('INCOMPLETE AUTOMATON');
    expect(r.reason).toContain('No transition');
    expect(validateAutomaton(incompleteDfa, 'dfa').some((i) => i.code === 'incomplete-dfa')).toBe(true);
  });

  it('detects conflicting deterministic transitions and multiple initial states', () => {
    const conflict = A([['q0', true, true], ['q1', false, false], ['q2', false, false]], [['q0', 'q1', 'a'], ['q0', 'q2', 'a']], ['a']);
    expect(validateAutomaton(conflict, 'dfa').some((i) => i.code === 'conflicting-transitions')).toBe(true);
    expect(simulateAutomaton(conflict, 'dfa', 'a').verdict).toBe('INCOMPLETE AUTOMATON');
    const twoInitial = A([['q0', true, true], ['q1', true, false]], [], ['a']);
    expect(validateAutomaton(twoInitial, 'dfa').some((i) => i.code === 'multiple-initial')).toBe(true);
  });

  it('rejects symbols outside the alphabet and epsilon in a DFA', () => {
    expect(validateAutomaton(endsWith1, 'dfa').filter((i) => i.severity === 'error')).toHaveLength(0);
    const bad = A([['q0', true, true]], [['q0', 'q0', 'c']], ['a']);
    expect(validateAutomaton(bad, 'dfa').some((i) => i.code === 'symbol-not-in-alphabet')).toBe(true);
    const epsDfa = A([['q0', true, true]], [['q0', 'q0', EPSILON]], ['a']);
    expect(validateAutomaton(epsDfa, 'dfa').some((i) => i.code === 'epsilon-not-allowed')).toBe(true);
  });
});

describe('NFA and ε-NFA engine', () => {
  it('NFA accepts when at least one path accepts', () => {
    expect(simulateAutomaton(containsAB, 'nfa', 'aab').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(containsAB, 'nfa', 'abab').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(containsAB, 'nfa', 'baa').verdict).toBe('REJECTED');
    expect(simulateAutomaton(containsAB, 'nfa', '').verdict).toBe('REJECTED');
  });

  it('NFA tracks a set of states and multiple transitions', () => {
    const r = simulateAutomaton(containsAB, 'nfa', 'ab');
    expect(r.steps[0].from).toEqual(['q0']);
    expect([...r.steps[0].to].sort()).toEqual(['q0', 'q1']);
    expect(r.acceptingPath?.some((p) => p.stateId === 'q1')).toBe(true);
    expect(simulateAutomaton(nonDet, 'nfa', 'ab').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(nonDet, 'nfa', 'aa').verdict).toBe('REJECTED');
  });

  it('explains rejection when every path fails', () => {
    const r = simulateAutomaton(containsAB, 'nfa', 'abb');
    expect(r.verdict).toBe('REJECTED');
    expect(r.explanation.join(' ')).toContain('Every possible computation path');
  });

  it('NFA accepts empty string when the initial state is accepting', () => {
    const nfa = A([['q0', true, true], ['q1', false, true]], [['q0', 'q1', 'a']], ['a']);
    expect(simulateAutomaton(nfa, 'nfa', '').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(nfa, 'nfa', 'a').verdict).toBe('ACCEPTED');
  });

  it('computes ε-closures, including cycles', () => {
    expect(epsilonClosure(endsWithAEnfa, ['q0']).sort()).toEqual(['q0', 'q1']);
    expect(epsilonClosure(cyclicEnfa, ['q0']).sort()).toEqual(['q0', 'q1', 'q2']);
    expect(epsilonClosure(cyclicEnfa, ['q1']).sort()).toEqual(['q0', 'q1', 'q2']);
  });

  it('ε-NFA applies ε-closure before and after reading input', () => {
    expect(simulateAutomaton(endsWithAEnfa, 'enfa', 'a').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(endsWithAEnfa, 'enfa', 'baba').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(endsWithAEnfa, 'enfa', 'ab').verdict).toBe('REJECTED');
    const r = simulateAutomaton(endsWithAEnfa, 'enfa', 'a');
    expect(r.initialStates.sort()).toEqual(['q0', 'q1']);
    expect(r.steps[0].to.sort()).toEqual(['q0', 'q1', 'q2']);
  });

  it('ε-NFA accepts ε through an ε-path from the initial state', () => {
    expect(simulateAutomaton(cyclicEnfa, 'enfa', '').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(cyclicEnfa, 'enfa', 'aaa').verdict).toBe('ACCEPTED');
  });

  it('finds an accepting path for NFAs', () => {
    const path = findAcceptingPath(containsAB, Array.from('ab'), 'nfa');
    expect(path?.map((p) => p.stateId)).toEqual(['q0', 'q1', 'q2']);
    expect(findAcceptingPath(containsAB, Array.from('aab'), 'nfa')?.map((p) => p.stateId)).toEqual(['q0', 'q0', 'q1', 'q2']);
  });
});

describe('conversions', () => {
  const tests = ['', '0', '1', '00', '01', '10', '11', '101', '1011', '1010'];
  const nfaTests = ['', 'a', 'b', 'ab', 'ba', 'aab', 'abb', 'abab', 'baa', 'bbbb'];

  it('NFA → DFA (subset construction) preserves the language', () => {
    const result = nfaToDfa(containsAB, 'nfa');
    expect(result.machine.states.some((s) => s.name.includes('q2'))).toBe(true);
    expect(result.steps.length).toBe(result.machine.states.length);
    expect(automataAgree(containsAB, 'nfa', result.machine, 'dfa', nfaTests)).toBe(true);
    expect(result.machine.transitions).toHaveLength(result.machine.states.length * 2);
    expect(validateAutomaton(result.machine, 'dfa').filter((i) => i.severity === 'error')).toHaveLength(0);
  });

  it('ε-NFA → NFA removes all ε-transitions and preserves the language', () => {
    const result = enfaToNfa(endsWithAEnfa);
    expect(result.machine.transitions.every((t) => t.symbol !== EPSILON)).toBe(true);
    expect(result.machine.transitions.every((t) => endsWithAEnfa.alphabet.includes(t.symbol))).toBe(true);
    expect(checkEquivalence(endsWithAEnfa, 'enfa', result.machine, 'nfa', nfaTests)).toEqual([]);
    expect(result.machine.states.filter((s) => s.isInitial)).toHaveLength(1);
  });

  it('ε-NFA → DFA preserves the language and ε acceptance', () => {
    const nfa = enfaToNfa(endsWithAEnfa);
    const dfa = nfaToDfa(nfa.machine, 'nfa');
    expect(automataAgree(endsWithAEnfa, 'enfa', dfa.machine, 'dfa', nfaTests)).toBe(true);
    const cyclicNfa = enfaToNfa(cyclicEnfa);
    const cyclicDfa = nfaToDfa(cyclicNfa.machine, 'nfa');
    expect(automataAgree(cyclicEnfa, 'enfa', cyclicDfa.machine, 'dfa', ['', 'a', 'aa', 'aaa', 'b', 'ab'])).toBe(true);
    expect(cyclicDfa.machine.states.filter((s) => s.isInitial)[0].isAccepting).toBe(true);
  });

  it('DFA minimization preserves the language and merges equivalent states', () => {
    // States D and E are both accepting sinks and equivalent; C is a non-accepting dead state.
    const dfa = A(
      [
        ['A', true, false],
        ['B', false, false],
        ['C', false, false],
        ['D', false, true],
        ['E', false, true],
      ],
      [
        ['A', 'B', '0'],
        ['A', 'C', '1'],
        ['B', 'B', '0'],
        ['B', 'D', '1'],
        ['C', 'C', '0'],
        ['C', 'C', '1'],
        ['D', 'E', '0'],
        ['D', 'E', '1'],
        ['E', 'D', '0'],
        ['E', 'D', '1'],
      ],
      ['0', '1'],
    );
    const result = minimizeDFA(dfa);
    expect(result.machine.states).toHaveLength(4);
    expect(result.stages[0].title).toBe('Initial partition');
    expect(result.groups.some((g) => g.states.includes('D') && g.states.includes('E'))).toBe(true);
    expect(automataAgree(dfa, 'dfa', result.machine, 'dfa', [...tests, '010', '0110', '111', '000'])).toBe(true);
    expect(result.explanation.join(' ')).toContain('Equivalent states');
  });

  it('DFA minimization removes unreachable states and throws on incomplete DFAs', () => {
    const withDead = A(
      [
        ['q0', true, false],
        ['q1', false, true],
        ['q2', false, false],
        ['unreachable', false, true],
      ],
      [
        ['q0', 'q0', '0'],
        ['q0', 'q1', '1'],
        ['q1', 'q0', '0'],
        ['q1', 'q1', '1'],
        ['q2', 'q2', '0'],
        ['q2', 'q2', '1'],
        ['unreachable', 'unreachable', '0'],
        ['unreachable', 'unreachable', '1'],
      ],
      ['0', '1'],
    );
    const result = minimizeDFA(withDead);
    expect(result.unreachable).toEqual(['q2', 'unreachable']);
    expect(result.machine.states).toHaveLength(2);
    expect(automataAgree(withDead, 'dfa', result.machine, 'dfa', tests)).toBe(true);
    expect(() => minimizeDFA(incompleteDfa)).toThrow(/complete DFA/);
  });

  it('minimizing an already minimal DFA changes nothing', () => {
    const result = minimizeDFA(endsWith1);
    expect(result.machine.states).toHaveLength(2);
    expect(automataAgree(endsWith1, 'dfa', result.machine, 'dfa', tests)).toBe(true);
  });

  it('DFA → regex gives a regular expression with the same language', () => {
    const source = A(
      [
        ['q0', true, false],
        ['q1', false, false],
        ['q2', false, true],
      ],
      [
        ['q0', 'q0', '0'],
        ['q0', 'q1', '1'],
        ['q1', 'q1', '0'],
        ['q1', 'q2', '1'],
        ['q2', 'q0', '0'],
        ['q2', 'q1', '1'],
      ],
      ['0', '1'],
    ); // strings over {0,1} that contain 11
    const result = dfaToRegex(source);
    expect(result.steps).toHaveLength(3);
    expect(result.regex).not.toBe('∅');
    const nfa = regexToNfa(result.regex);
    for (const s of ['', '0', '1', '01', '10', '11', '011', '110', '1011', '0101', '111']) {
      expect(simulateAutomaton(nfa.machine, 'enfa', s).accepted).toBe(simulateAutomaton(source, 'dfa', s).accepted);
    }
  });

  it('DFA → regex handles the empty language and ε', () => {
    const emptyLang = A([['q0', true, false]], [['q0', 'q0', 'a']], ['a']);
    const r1 = dfaToRegex(emptyLang);
    expect(r1.regex).toBe('∅');
    expect(simulateAutomaton(regexToNfa(r1.regex).machine, 'enfa', '').verdict).toBe('REJECTED');
    expect(simulateAutomaton(regexToNfa(r1.regex).machine, 'enfa', 'a').accepted).toBe(false);

    const epsilonLang = A([['q0', true, true]], [['q0', 'q0', 'a']], ['a']);
    const r2 = dfaToRegex(epsilonLang);
    const nfa = regexToNfa(r2.regex);
    expect(simulateAutomaton(nfa.machine, 'enfa', '').accepted).toBe(true);
    expect(simulateAutomaton(nfa.machine, 'enfa', 'a').accepted).toBe(true);
    expect(simulateAutomaton(nfa.machine, 'enfa', 'aa').accepted).toBe(true);
  });
});

describe('regular expression engine', () => {
  it('parses union, concatenation and star with precedence', () => {
    const ast = parseRegex('ab|c*');
    expect(ast.type).toBe('union');
    if (ast.type === 'union') {
      expect(ast.left.type).toBe('concat');
      expect(ast.right.type).toBe('star');
    }
    expect(regexAlphabet(parseRegex('(a|b)*abb'))).toEqual(['a', 'b']);
    expect(parseRegex('a+').type).toBe('plus');
    expect(parseRegex('a?').type).toBe('optional');
  });

  it('rejects invalid syntax with clear errors', () => {
    expect(() => parseRegex('a|')).toThrow();
    expect(() => parseRegex('(ab')).toThrow();
    expect(() => parseRegex('*a')).toThrow();
    expect(() => parseRegex('')).toThrow();
    expect(() => parseRegex('a)')).toThrow();
    expect(() => parseRegex('()')).toThrow();
  });

  it('regex → NFA accepts exactly the language (a|b)*abb', () => {
    const { machine } = regexToNfa('(a|b)*abb');
    const accepted = ['abb', 'aabb', 'babb', 'abababb', 'bbabb'];
    const rejected = ['', 'ab', 'abba', 'baba', 'aab', 'bb'];
    for (const s of accepted) expect(simulateAutomaton(machine, 'enfa', s).verdict).toBe('ACCEPTED');
    for (const s of rejected) expect(simulateAutomaton(machine, 'enfa', s).verdict).toBe('REJECTED');
    expect(validateAutomaton(machine, 'enfa').filter((i) => i.severity === 'error')).toHaveLength(0);
  });

  it('supports ε, ∅, + and ?', () => {
    expect(simulateAutomaton(regexToNfa('ε').machine, 'enfa', '').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(regexToNfa('ε').machine, 'enfa', 'a').accepted).toBe(false);
    expect(simulateAutomaton(regexToNfa('∅').machine, 'enfa', '').verdict).toBe('REJECTED');
    expect(simulateAutomaton(regexToNfa('a+').machine, 'enfa', 'aaa').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(regexToNfa('a+').machine, 'enfa', '').verdict).toBe('REJECTED');
    expect(simulateAutomaton(regexToNfa('ab?').machine, 'enfa', 'a').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(regexToNfa('ab?').machine, 'enfa', 'ab').verdict).toBe('ACCEPTED');
    expect(simulateAutomaton(regexToNfa('ab?').machine, 'enfa', 'abb').verdict).toBe('REJECTED');
  });

  it('regex → DFA via subset construction preserves the language', () => {
    const nfa = regexToNfa('(0|1)*1').machine;
    const dfa = nfaToDfa(nfa, 'enfa').machine;
    for (const s of ['', '0', '1', '00', '01', '10', '11', '000', '0101', '1110']) {
      expect(simulateAutomaton(dfa, 'dfa', s).accepted).toBe(simulateAutomaton(nfa, 'enfa', s).accepted);
    }
    expect(validateAutomaton(dfa, 'dfa').filter((i) => i.severity === 'error')).toHaveLength(0);
  });
});

function grammar(start: string, variables: string[], terminals: string[], rules: string[]): CFG {
  const productions = rules.map((r, i) => {
    const parsed = parseProductionLine(r, variables)!;
    return { id: `p${i}`, left: parsed.left, right: parsed.right };
  });
  return { start, variables, terminals, productions };
}

const anbn = grammar('S', ['S'], ['a', 'b'], ['S -> a S b', 'S -> ε']);
const ambiguous = grammar('E', ['E'], ['a', '+', '*', '(', ')'], ['E -> E + E', 'E -> E * E', 'E -> ( E )', 'E -> a']);

describe('CFG engine', () => {
  it('tokenizes compact and spaced productions', () => {
    expect(parseProductionLine('S -> aSb', ['S'])?.right).toEqual(['a', 'S', 'b']);
    expect(parseProductionLine('S → a S b', ['S'])?.right).toEqual(['a', 'S', 'b']);
    expect(parseProductionLine('S -> ε', ['S'])?.right).toEqual([]);
    expect(parseProductionLine('S -> a | b')).toBeUndefined();
    expect(parseProductionLine('S -> a S b | ε')).toBeUndefined();
  });

  it('validates grammar structure', () => {
    expect(validateCFG(anbn)).toHaveLength(0);
    const bad = grammar('S', ['S'], ['a'], ['S -> a X']);
    expect(validateCFG(bad).some((i) => i.severity === 'error')).toBe(true);
    const overlap = { ...anbn, terminals: ['a', 'S'] };
    expect(validateCFG(overlap).some((i) => i.message.includes('overlap'))).toBe(true);
  });

  it('finds leftmost and rightmost derivations of a^n b^n', () => {
    const lm = deriveString(anbn, 'aabb', 'leftmost');
    expect(lm.success).toBe(true);
    expect(lm.steps.map((s) => s.form.join(' '))).toEqual(['S', 'a S b', 'a a S b b', 'a a b b']);
    const rm = deriveString(anbn, 'aabb', 'rightmost');
    expect(rm.success).toBe(true);
    expect(rm.steps[1].form.join(' ')).toBe('a S b');
    expect(deriveString(anbn, 'aab', 'leftmost').success).toBe(false);
    expect(deriveString(anbn, '', 'leftmost').success).toBe(true);
  });

  it('returns bounded failure for an underivable string', () => {
    const r = deriveString(anbn, 'ba', 'leftmost');
    expect(r.success).toBe(false);
    expect(r.message.toLowerCase()).toContain('no leftmost derivation');
  });

  it('builds a parse tree with the correct frontier', () => {
    const d = deriveString(anbn, 'aabb', 'leftmost');
    const tree = buildParseTree(anbn, d)!;
    expect(tree.symbol).toBe('S');
    expect(tree.children).toHaveLength(3);
    const frontier: string[] = [];
    const walk = (n: typeof tree) => (n.children.length ? n.children.forEach(walk) : frontier.push(n.symbol));
    walk(tree);
    expect(frontier.filter((s) => s !== EPSILON).join('')).toBe('aabb');
    expect(frontier).toContain(EPSILON);
  });

  it('analyzes nullable, unit and useless symbols', () => {
    const g = grammar('S', ['S', 'A', 'B', 'U'], ['a', 'b'], ['S -> A', 'A -> B', 'B -> a', 'U -> b']);
    const a = analyzeCFG(g);
    expect(a.nullable).toEqual([]);
    expect(a.unitProductions.map((p) => `${p.left}->${p.right[0]}`).sort()).toEqual(['A->B', 'S->A']);
    expect(a.uselessVariables).toEqual(['U']);
    const nullable = grammar('S', ['S', 'A', 'B', 'U'], ['a', 'b'], ['S -> A', 'A -> B', 'B -> ε', 'U -> b']);
    const b = analyzeCFG(nullable);
    expect(b.nullable).toEqual(['S', 'A', 'B']);
    expect(b.uselessVariables).toEqual(['U']);
    expect(analyzeCFG(ambiguous).nullable).toEqual([]);
  });

  it('finds two distinct derivations as an ambiguity witness', () => {
    const w = findAmbiguityWitness(ambiguous, 'a+a*a');
    expect(w.ambiguous).toBe(true);
    expect(w.derivations).toHaveLength(2);
    expect(w.message).toContain('ambiguous');
    const unamb = findAmbiguityWitness(anbn, 'aabb', 'leftmost');
    expect(unamb.ambiguous).toBe(false);
  });

  it('simplifies a grammar and preserves the language', () => {
    const g = grammar('S', ['S', 'A', 'B', 'U'], ['a', 'b'], ['S -> A', 'A -> B', 'B -> a', 'U -> b']);
    const result = simplifyGrammar(g);
    expect(result.grammar.productions.some((p) => p.right.length === 1 && result.grammar.variables.includes(p.right[0]))).toBe(false);
    expect(result.grammar.variables).not.toContain('U');
    expect(deriveString(result.grammar, 'a', 'leftmost').success).toBe(true);
    expect(deriveString(result.grammar, 'aa', 'leftmost').success).toBe(false);
  });

  it('converts to Chomsky Normal Form and preserves the language', () => {
    const g = grammar('S', ['S', 'A'], ['a', 'b', 'c'], ['S -> a S b', 'S -> A', 'A -> b c', 'A -> ε']);
    const result = toChomskyNormalForm(g);
    const cnf = result.grammar;
    for (const p of cnf.productions) {
      const isStartEps = p.left === cnf.start && p.right.length === 0;
      const isTerminal = p.right.length === 1 && cnf.terminals.includes(p.right[0]);
      const isBinary = p.right.length === 2 && p.right.every((s) => cnf.variables.includes(s));
      expect(isStartEps || isTerminal || isBinary, `Not CNF: ${p.left} → ${p.right.join(' ')}`).toBe(true);
      expect(p.right.includes(cnf.start), 'Start symbol appears on a right side').toBe(false);
    }
    for (const s of ['', 'ab', 'aabb', 'aaabbb', 'bc', 'abc', 'aab', 'abb']) {
      const original = deriveString(g, s, 'leftmost', 30, 12000).success;
      const converted = deriveString(cnf, s, 'leftmost', 40, 20000).success;
      expect(converted, `string "${s}"`).toBe(original);
    }
    expect(result.steps.length).toBeGreaterThanOrEqual(6);
  });

  it('CNF with nullable start produces a fresh start and keeps ε only there', () => {
    const g = grammar('S', ['S'], ['a'], ['S -> a S', 'S -> ε']);
    const cnf = toChomskyNormalForm(g).grammar;
    expect(cnf.start).not.toBe('S');
    expect(cnf.productions.some((p) => p.left === 'S' && p.right.length === 0)).toBe(false);
    expect(cnf.productions.some((p) => p.left === cnf.start && p.right.length === 0)).toBe(true);
    expect(deriveString(cnf, '', 'leftmost').success).toBe(true);
    expect(deriveString(cnf, 'aaa', 'leftmost').success).toBe(true);
  });
});

describe('PDA engine', () => {
  const pda = createAnBnPDA();

  it('validates the sample PDA', () => {
    expect(validatePDA(pda).filter((i) => i.severity === 'error')).toHaveLength(0);
    expect(validatePDA({ ...pda, initialStackSymbol: 'X' }).some((i) => i.message.includes('initial stack'))).toBe(true);
  });

  it('accepts a^n b^n by final state', () => {
    for (const s of ['ab', 'aabb', 'aaabbb']) expect(simulatePDA(pda, s).verdict, s).toBe('ACCEPTED');
    for (const s of ['', 'a', 'b', 'ba', 'aab', 'abb', 'aabbb']) expect(simulatePDA(pda, s).verdict, s).toBe('REJECTED');
  });

  it('returns a trace with stack changes and detects invalid input', () => {
    const r = simulatePDA(pda, 'aabb');
    expect(r.verdict).toBe('ACCEPTED');
    expect(r.trace[0].config.stack).toEqual(['Z']);
    expect(r.trace[r.trace.length - 1].config.stack).toEqual(['Z']);
    expect(r.trace.length).toBeGreaterThan(4);
    expect(simulatePDA(pda, 'aabbc').verdict).toBe('INVALID INPUT');
  });

  it('accepts a^n b^n by empty stack', () => {
    const empty = createAnBnEmptyStackPDA();
    expect(simulatePDA(empty, 'aabb').verdict).toBe('ACCEPTED');
    expect(simulatePDA(empty, 'aabb').trace.at(-1)!.config.stack).toEqual([]);
    expect(simulatePDA(empty, 'aaabbb').verdict).toBe('ACCEPTED');
    expect(simulatePDA(empty, 'aab').verdict).toBe('REJECTED');
  });

  it('supports nondeterministic ε-transitions', () => {
    const nd = {
      ...pda,
      transitions: [...pda.transitions, { id: 'extra', from: 'p0', to: 'p0', input: EPSILON, pop: EPSILON, push: 'A' }],
    };
    expect(validatePDA(nd).filter((i) => i.severity === 'error')).toHaveLength(0);
    // The extra branch only grows the stack; the accepting branch still works.
    expect(simulatePDA(nd, 'ab').verdict).toBe('ACCEPTED');
  });

  it('reports missing transitions and empty-stack checks correctly', () => {
    const noZCheck = { ...pda, transitions: pda.transitions.filter((t) => t.id !== 'pt0') };
    // Without popping Z on the first a, the machine can never push onto the stack / accept nonempty strings.
    expect(simulatePDA(noZCheck, 'ab').verdict).toBe('REJECTED');
  });
});

describe('Turing machine engine', () => {
  const tm = createZeroOneNTM();

  it('validates the sample TM', () => {
    expect(validateTM(tm).filter((i) => i.severity === 'error')).toHaveLength(0);
    expect(validateTM(createEvenBsTM()).filter((i) => i.severity === 'error')).toHaveLength(0);
  });

  it('decides 0^n 1^n', () => {
    for (const s of ['01', '0011', '000111', '00001111']) expect(simulateTM(tm, s).verdict, s).toBe('ACCEPTED');
    for (const s of ['', '0', '1', '10', '001', '011', '00111', '1100']) expect(simulateTM(tm, s).verdict, s).toBe('REJECTED');
  });

  it('moves the head left and right and writes symbols', () => {
    const r = simulateTM(tm, '0011');
    expect(r.verdict).toBe('ACCEPTED');
    expect(r.trace[1].read).toBe('0');
    expect(r.trace[1].write).toBe('X');
    expect(r.trace[1].move).toBe('R');
    expect(r.trace[1].head).toBe(1);
    expect(r.trace[1].tape['0']).toBe('X');
    expect(r.trace.some((s) => s.move === 'L')).toBe(true);
    expect(r.trace.some((s) => s.move === 'R')).toBe(true);
  });

  it('reports invalid input and step limits', () => {
    expect(simulateTM(tm, '2').verdict).toBe('INVALID INPUT');
    const looping = {
      ...tm,
      stepLimit: 25,
      transitions: [
        { id: 'loop', from: 't0', to: 't0', read: '0', write: '0', move: 'R' as const },
        { id: 'loopBlank', from: 't0', to: 't0', read: '⊔', write: '⊔', move: 'L' as const },
      ],
    };
    const r = simulateTM(looping, '000');
    expect(r.verdict).toBe('STEP LIMIT');
    expect(r.halted).toBe(false);
    expect(r.steps).toBe(25);
  });

  it('detects deterministic conflicts and bad alphabets', () => {
    const conflict = { ...tm, transitions: [...tm.transitions, { id: 'dup', from: 't0', to: 't0', read: '0', write: '0', move: 'R' as const }] };
    expect(validateTM(conflict).some((i) => i.message.includes('Deterministic conflict'))).toBe(true);
    const bad = { ...tm, blank: '0' };
    expect(validateTM(bad).filter((i) => i.severity === 'error').length).toBeGreaterThan(0);
  });

  it('simulates a second sample machine (even number of b)', () => {
    const even = createEvenBsTM();
    expect(simulateTM(even, '').verdict).toBe('ACCEPTED');
    expect(simulateTM(even, 'bb').verdict).toBe('ACCEPTED');
    expect(simulateTM(even, 'abab').verdict).toBe('ACCEPTED');
    expect(simulateTM(even, 'b').verdict).toBe('REJECTED');
    expect(simulateTM(even, 'abba').verdict).toBe('ACCEPTED');
  });
});
