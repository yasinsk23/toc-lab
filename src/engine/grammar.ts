import { EPSILON, type CFG, type Production } from '../types';

export type DerivationMode = 'leftmost' | 'rightmost';

export interface GrammarIssue {
  severity: 'error' | 'warning';
  message: string;
}

export interface DerivationStep {
  form: string[];
  production?: Production;
  replacedIndex?: number;
}

export interface DerivationResult {
  success: boolean;
  mode: DerivationMode;
  target: string[];
  steps: DerivationStep[];
  message: string;
  expansions: number;
  bounded: boolean;
}

export interface GrammarAnalysis {
  issues: GrammarIssue[];
  nullable: string[];
  unitProductions: Production[];
  uselessVariables: string[];
  uselessTerminals: string[];
  generating: string[];
  reachable: string[];
}

export interface GrammarTransformStep {
  title: string;
  detail: string;
  grammar: CFG;
}

export interface GrammarTransformResult {
  grammar: CFG;
  steps: GrammarTransformStep[];
  explanation: string[];
}

/* --------------------------- basic helpers --------------------------- */

export function tokenizeSide(side: string, variables: string[] = []): string[] {
  const trimmed = side.trim();
  if (trimmed === '' || trimmed === EPSILON) return [];
  if (/\s/.test(trimmed)) {
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    if (tokens.length === 1 && tokens[0] === EPSILON) return [];
    return tokens.flatMap((token) => (token === EPSILON ? [] : [token]));
  }
  // No spaces: prefer known multi-character variables, otherwise use single characters.
  const known = [...variables].sort((a, b) => b.length - a.length);
  const out: string[] = [];
  let i = 0;
  while (i < trimmed.length) {
    const match = known.find((v) => v.length > 1 && trimmed.startsWith(v, i));
    if (match) {
      out.push(match);
      i += match.length;
    } else {
      out.push(trimmed[i]);
      i += 1;
    }
  }
  return out;
}

export function formatForm(tokens: string[]): string {
  return tokens.length === 0 ? EPSILON : tokens.join(' ');
}

export function formatProduction(p: Production): string {
  return `${p.left} → ${formatForm(p.right)}`;
}

export function parseProductionLine(line: string, variables: string[] = []): { left: string; right: string[] } | undefined {
  const match = line.split(/->|→/);
  if (match.length !== 2) return undefined;
  const left = match[0].trim();
  if (!left) return undefined;
  const right = tokenizeSide(match[1], variables);
  // Alternatives must be written as separate production rules: S -> a S b and S -> ε.
  if (right.includes('|')) return undefined;
  return { left, right };
}

function prodKey(p: { left: string; right: string[] }): string {
  return `${p.left}\u0000${p.right.join('\u0001')}`;
}

function dedupeProductions(productions: { left: string; right: string[] }[], prefix = 'g'): Production[] {
  const seen = new Set<string>();
  const out: Production[] = [];
  for (const p of productions) {
    const k = prodKey(p);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ id: `${prefix}${out.length}`, left: p.left, right: [...p.right] });
  }
  return out;
}

function freshVariable(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let i = 1;
  while (used.has(`${base}${i}`)) i += 1;
  const name = `${base}${i}`;
  used.add(name);
  return name;
}

export function cloneCFG(cfg: CFG): CFG {
  return {
    variables: [...cfg.variables],
    terminals: [...cfg.terminals],
    start: cfg.start,
    productions: cfg.productions.map((p) => ({ ...p, right: [...p.right] })),
  };
}

export function validateCFG(cfg: CFG): GrammarIssue[] {
  const issues: GrammarIssue[] = [];
  if (cfg.variables.length === 0) issues.push({ severity: 'error', message: 'Define at least one variable (non-terminal).' });
  if (!cfg.variables.includes(cfg.start)) issues.push({ severity: 'error', message: `The start symbol "${cfg.start || '—'}" is not in the variable list.` });
  const duplicates = cfg.variables.filter((v, i) => cfg.variables.indexOf(v) !== i);
  if (duplicates.length) issues.push({ severity: 'error', message: `Duplicate variables: ${[...new Set(duplicates)].join(', ')}.` });
  const overlap = cfg.variables.filter((v) => cfg.terminals.includes(v));
  if (overlap.length) issues.push({ severity: 'error', message: `Variables and terminals overlap: ${overlap.join(', ')}. A symbol cannot be both.` });
  const vars = new Set(cfg.variables);
  const terms = new Set(cfg.terminals);
  if (cfg.productions.length === 0) issues.push({ severity: 'warning', message: 'The grammar has no production rules.' });
  for (const p of cfg.productions) {
    if (!vars.has(p.left)) issues.push({ severity: 'error', message: `Production ${formatProduction(p)} has a left side that is not a variable.` });
    for (const symbol of p.right) {
      if (!vars.has(symbol) && !terms.has(symbol)) {
        issues.push({ severity: 'error', message: `Symbol "${symbol}" in ${formatProduction(p)} is neither a variable nor a terminal.` });
      }
    }
  }
  return issues;
}

export function hasGrammarErrors(issues: GrammarIssue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}

/* --------------------------- analysis --------------------------- */

export function nullableVariables(cfg: CFG): Set<string> {
  const nullable = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of cfg.productions) {
      if (nullable.has(p.left)) continue;
      if (p.right.length === 0 || p.right.every((s) => nullable.has(s))) {
        nullable.add(p.left);
        changed = true;
      }
    }
  }
  return nullable;
}

export function generatingVariables(cfg: CFG): Set<string> {
  const generating = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of cfg.productions) {
      if (generating.has(p.left)) continue;
      if (p.right.every((s) => cfg.terminals.includes(s) || generating.has(s))) {
        generating.add(p.left);
        changed = true;
      }
    }
  }
  return generating;
}

export function reachableVariables(cfg: CFG): Set<string> {
  const reachable = new Set<string>();
  if (!cfg.variables.includes(cfg.start)) return reachable;
  reachable.add(cfg.start);
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of cfg.productions) {
      if (!reachable.has(p.left)) continue;
      for (const s of p.right) {
        if (cfg.variables.includes(s) && !reachable.has(s)) {
          reachable.add(s);
          changed = true;
        }
      }
    }
  }
  return reachable;
}

export function analyzeCFG(cfg: CFG): GrammarAnalysis {
  const nullable = nullableVariables(cfg);
  const generating = generatingVariables(cfg);
  const reachable = reachableVariables(cfg);
  const vars = new Set(cfg.variables);
  const unitProductions = cfg.productions.filter((p) => p.right.length === 1 && vars.has(p.right[0]) && p.right[0] !== p.left);
  const uselessVariables = cfg.variables.filter((v) => !generating.has(v) || !reachable.has(v));
  const usefulVars = new Set(cfg.variables.filter((v) => generating.has(v) && reachable.has(v)));
  const usedTerminals = new Set<string>();
  for (const p of cfg.productions) {
    if (!usefulVars.has(p.left) || !p.right.every((s) => cfg.terminals.includes(s) || usefulVars.has(s))) continue;
    for (const s of p.right) if (cfg.terminals.includes(s)) usedTerminals.add(s);
  }
  const uselessTerminals = cfg.terminals.filter((t) => !usedTerminals.has(t));
  return {
    issues: validateCFG(cfg),
    nullable: cfg.variables.filter((v) => nullable.has(v)),
    unitProductions,
    uselessVariables,
    uselessTerminals,
    generating: [...generating],
    reachable: [...reachable],
  };
}

/* --------------------------- derivations --------------------------- */

interface QueueEntry {
  form: string[];
  parent: number;
  production?: Production;
  replacedIndex?: number;
  depth: number;
}

function variableIndices(cfg: CFG, form: string[]): number[] {
  const vars = new Set(cfg.variables);
  const out: number[] = [];
  form.forEach((s, i) => {
    if (vars.has(s)) out.push(i);
  });
  return out;
}

function allowedByPrefix(cfg: CFG, form: string[], target: string[], mode: DerivationMode): boolean {
  const indices = variableIndices(cfg, form);
  if (indices.length === 0) return form.length === target.length && form.every((s, i) => s === target[i]);
  let terminalCount = 0;
  for (const s of form) if (!cfg.variables.includes(s)) terminalCount += 1;
  if (terminalCount > target.length) return false;
  if (mode === 'leftmost') {
    const firstVar = indices[0];
    if (firstVar > target.length) return false;
    for (let i = 0; i < firstVar; i++) if (form[i] !== target[i]) return false;
  } else {
    const lastVar = indices[indices.length - 1];
    const suffixLength = form.length - lastVar - 1;
    if (suffixLength > target.length) return false;
    for (let j = 0; j < suffixLength; j++) {
      if (form[lastVar + 1 + j] !== target[target.length - suffixLength + j]) return false;
    }
  }
  return true;
}

function expandEntry(cfg: CFG, entry: QueueEntry, mode: DerivationMode, index: number): { form: string[]; prod: Production; replacedIndex: number }[] {
  const vars = new Set(cfg.variables);
  const indices = entry.form.map((s, i) => (vars.has(s) ? i : -1)).filter((i) => i >= 0);
  if (indices.length === 0) return [];
  const position = mode === 'leftmost' ? indices[0] : indices[indices.length - 1];
  const symbol = entry.form[position];
  const out: { form: string[]; prod: Production; replacedIndex: number }[] = [];
  for (const prod of cfg.productions) {
    if (prod.left !== symbol) continue;
    const form = [...entry.form.slice(0, position), ...prod.right, ...entry.form.slice(position + 1)];
    out.push({ form, prod, replacedIndex: position });
  }
  void index;
  return out;
}

/**
 * Bounded breadth-first derivation search in leftmost or rightmost order.
 * Leftmost derivations prune any form whose terminal prefix differs from the
 * target; rightmost derivations prune by the terminal suffix.
 */
export function deriveString(cfg: CFG, targetString: string, mode: DerivationMode = 'leftmost', maxSteps = 40, maxExpansions = 8000): DerivationResult {
  const target = Array.from(targetString.replace(/\s+/g, ''));
  const targetTokens = targetString.trim() === '' ? [] : target;
  const issues = validateCFG(cfg);
  if (hasGrammarErrors(issues)) {
    return { success: false, mode, target: targetTokens, steps: [], message: issues.find((i) => i.severity === 'error')!.message, expansions: 0, bounded: false };
  }
  const start: string[] = [cfg.start];
  const entries: QueueEntry[] = [{ form: start, parent: -1, depth: 0 }];
  const visited = new Set<string>([start.join('\u0000')]);
  let head = 0;
  let found = -1;

  while (head < entries.length && head < maxExpansions) {
    const entry = entries[head];
    if (entry.form.length === targetTokens.length && entry.form.every((s, i) => s === targetTokens[i])) {
      found = head;
      break;
    }
    if (entry.depth >= maxSteps) {
      head += 1;
      continue;
    }
    const expansions = expandEntry(cfg, entry, mode, head);
    for (const e of expansions) {
      if (!allowedByPrefix(cfg, e.form, targetTokens, mode)) continue;
      const key = e.form.join('\u0000');
      if (visited.has(key)) continue;
      visited.add(key);
      entries.push({ form: e.form, parent: head, production: e.prod, replacedIndex: e.replacedIndex, depth: entry.depth + 1 });
    }
    head += 1;
  }

  if (found < 0) {
    const bounded = head >= maxExpansions || entries.some((e) => e.depth >= maxSteps);
    return {
      success: false,
      mode,
      target: targetTokens,
      steps: [],
      message: bounded
        ? `No ${mode} derivation was found within the search bound (${maxExpansions} sentential forms, ${maxSteps} steps). This is not a proof that none exists.`
        : `No ${mode} derivation of "${targetTokens.join('') || EPSILON}" exists in this grammar.`,
      expansions: head,
      bounded,
    };
  }

  const chain: QueueEntry[] = [];
  let cursor = found;
  while (cursor >= 0) {
    chain.push(entries[cursor]);
    cursor = entries[cursor].parent;
  }
  chain.reverse();
  const steps: DerivationStep[] = chain.map((e) => ({ form: e.form, production: e.production, replacedIndex: e.replacedIndex }));
  return {
    success: true,
    mode,
    target: targetTokens,
    steps,
    message: `${mode === 'leftmost' ? 'Leftmost' : 'Rightmost'} derivation found in ${steps.length - 1} step${steps.length - 1 === 1 ? '' : 's'}.`,
    expansions: head + 1,
    bounded: false,
  };
}

/**
 * Bounded search for two distinct derivations of one string (a witness of
 * ambiguity). It is a witness finder, not a decision procedure for ambiguity.
 */
export function findAmbiguityWitness(cfg: CFG, targetString: string, mode: DerivationMode = 'leftmost', maxSteps = 28, maxExpansions = 14000): { ambiguous: boolean; derivations: DerivationResult[]; bounded: boolean; message: string } {
  return findMultipleDerivations(cfg, targetString, mode, 2, maxSteps, maxExpansions);
}

export function findMultipleDerivations(cfg: CFG, targetString: string, mode: DerivationMode, wanted: number, maxSteps = 28, maxExpansions = 14000): { ambiguous: boolean; derivations: DerivationResult[]; bounded: boolean; message: string } {
  const target = targetString.trim() === '' ? [] : Array.from(targetString.replace(/\s+/g, ''));
  const issues = validateCFG(cfg);
  if (hasGrammarErrors(issues)) {
    return { ambiguous: false, derivations: [], bounded: false, message: issues.find((i) => i.severity === 'error')!.message };
  }
  interface Node {
    form: string[];
    parent: number;
    production?: Production;
    replacedIndex?: number;
    depth: number;
  }
  const nodes: Node[] = [{ form: [cfg.start], parent: -1, depth: 0 }];
  // Each queued node is one distinct derivation path. A form is expanded at
  // most `wanted` times, which keeps the search finite while allowing two
  // derivations that reconverge on the same sentential form to be counted.
  const emitted = new Map<string, number>([[cfg.start, 1]]);
  const signatures = new Set<string>();
  const results: DerivationResult[] = [];
  let head = 0;
  let bounded = false;

  while (head < nodes.length) {
    if (head >= maxExpansions) {
      bounded = true;
      break;
    }
    const node = nodes[head];
    if (node.form.length === target.length && node.form.every((s, i) => s === target[i])) {
      // Reconstruct this derivation.
      const chain: Node[] = [];
      let cursor = head;
      while (cursor >= 0) {
        chain.push(nodes[cursor]);
        cursor = nodes[cursor].parent;
      }
      chain.reverse();
      const signature = chain.map((c) => `${c.production?.id ?? 'start'}@${c.replacedIndex ?? -1}`).join('|');
      if (!signatures.has(signature)) {
        signatures.add(signature);
        results.push({
          success: true,
          mode,
          target,
          steps: chain.map((c) => ({ form: c.form, production: c.production, replacedIndex: c.replacedIndex })),
          message: `Derivation ${results.length + 1} found.`,
          expansions: head + 1,
          bounded: false,
        });
      }
      if (results.length >= wanted) break;
      head += 1;
      continue;
    }
    if (node.depth >= maxSteps) {
      bounded = true;
      head += 1;
      continue;
    }
    for (const e of expandEntry(cfg, node, mode, head)) {
      if (!allowedByPrefix(cfg, e.form, target, mode)) continue;
      const nextKey = e.form.join('\u0000');
      const existing = emitted.get(nextKey) ?? 0;
      if (existing >= wanted) continue;
      if (nodes.length >= maxExpansions + 1) {
        bounded = true;
        break;
      }
      emitted.set(nextKey, existing + 1);
      nodes.push({ form: e.form, parent: head, production: e.prod, replacedIndex: e.replacedIndex, depth: node.depth + 1 });
    }
    if (nodes.length >= maxExpansions + 1) break;
    head += 1;
  }

  const ambiguous = results.length >= wanted;
  let message: string;
  if (ambiguous) message = `Found ${results.length} distinct ${mode} derivations of "${target.join('') || EPSILON}". This string has more than one derivation, so the grammar is ambiguous.`;
  else if (bounded) message = `Only ${results.length} derivation${results.length === 1 ? '' : 's'} found within the search bound. The search is bounded, so this does not prove the grammar is unambiguous.`;
  else message = results.length === 1 ? `Only one ${mode} derivation of "${target.join('') || EPSILON}" exists, so this string gives no ambiguity witness. The grammar may still be ambiguous on another string.` : `No ${mode} derivation of "${target.join('') || EPSILON}" was found.`;
  return { ambiguous, derivations: results, bounded, message };
}

/* --------------------------- parse tree --------------------------- */

export interface ParseTreeNode {
  id: string;
  symbol: string;
  terminal: boolean;
  production?: string;
  children: ParseTreeNode[];
}

export function buildParseTree(cfg: CFG, derivation: DerivationResult): ParseTreeNode | undefined {
  if (!derivation.success || derivation.steps.length === 0) return undefined;
  const vars = new Set(cfg.variables);
  let counter = 0;
  const make = (symbol: string): ParseTreeNode => ({
    id: `n${counter++}`,
    symbol,
    terminal: !vars.has(symbol),
    children: [],
  });
  const root = make(derivation.steps[0].form[0]);
  const leaves: ParseTreeNode[] = [root];
  for (const step of derivation.steps.slice(1)) {
    if (step.replacedIndex === undefined || !step.production) continue;
    const leaf = leaves[step.replacedIndex];
    if (!leaf) continue;
    leaf.production = formatProduction(step.production);
    const children = step.production.right.map((symbol) => make(symbol));
    if (children.length === 0) children.push(make(EPSILON));
    leaf.children = children;
    leaves.splice(step.replacedIndex, 1, ...children.filter((c) => c.symbol !== EPSILON));
  }
  return root;
}

/* --------------------------- simplification / CNF --------------------------- */

function stripUseless(cfg: CFG): { grammar: CFG; removedVars: string[]; removedTerminals: string[] } {
  const vars = new Set(cfg.variables);
  const generating = generatingVariables(cfg);
  const reachable = reachableVariables(cfg);
  const removedVars = cfg.variables.filter((v) => !generating.has(v) || !reachable.has(v));
  const useful = new Set(cfg.variables.filter((v) => generating.has(v) && reachable.has(v)));
  const kept: CFG = { ...cfg, variables: cfg.variables.filter((v) => useful.has(v)), productions: [] };
  const usedTerminals = new Set<string>();
  for (const p of cfg.productions) {
    if (!useful.has(p.left)) continue;
    if (!p.right.every((s) => vars.has(s) ? useful.has(s) : cfg.terminals.includes(s))) continue;
    const copy = { ...p, right: [...p.right] };
    kept.productions.push(copy);
    for (const s of copy.right) if (cfg.terminals.includes(s)) usedTerminals.add(s);
  }
  const removedTerminals = cfg.terminals.filter((t) => !usedTerminals.has(t));
  kept.terminals = cfg.terminals.filter((t) => usedTerminals.has(t));
  if (!kept.variables.includes(cfg.start)) {
    // The start variable does not generate any terminal string: the language is empty.
    kept.variables = [cfg.start];
    kept.productions = [];
    kept.terminals = [];
  }
  return { grammar: kept, removedVars, removedTerminals };
}

function eliminateEpsilon(cfg: CFG): { grammar: CFG; startNullable: boolean; removed: number } {
  const nullable = nullableVariables(cfg);
  const startNullable = nullable.has(cfg.start);
  const candidates: { left: string; right: string[] }[] = [];
  for (const p of cfg.productions) {
    const positions = p.right.map((s, i) => (nullable.has(s) ? i : -1)).filter((i) => i >= 0);
    if (positions.length > 10) throw new Error('A production has too many nullable symbols for ε-elimination.');
    const variants = new Set<string>();
    for (let mask = 0; mask < 1 << positions.length; mask++) {
      const drop = new Set(positions.filter((_, bit) => mask & (1 << bit)));
      const right = p.right.filter((_, i) => !drop.has(i));
      variants.add(JSON.stringify(right));
    }
    for (const variant of variants) {
      const right = JSON.parse(variant) as string[];
      if (right.length === 0 && p.left !== cfg.start) continue;
      if (right.length === 0 && p.left === cfg.start && !startNullable) continue;
      candidates.push({ left: p.left, right });
    }
  }
  const removed = cfg.productions.filter((p) => p.right.length === 0).length;
  const grammar: CFG = { ...cfg, productions: dedupeProductions(candidates, 'e') };
  return { grammar, startNullable, removed };
}

function eliminateUnits(cfg: CFG): { grammar: CFG; removed: number } {
  const vars = new Set(cfg.variables);
  const unit = (p: Production) => p.right.length === 1 && vars.has(p.right[0]);
  const removed = cfg.productions.filter(unit).length;
  const candidates: { left: string; right: string[] }[] = [];
  for (const a of cfg.variables) {
    const closure = new Set<string>([a]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const p of cfg.productions) {
        if (p.right.length === 1 && vars.has(p.right[0]) && closure.has(p.left) && !closure.has(p.right[0])) {
          closure.add(p.right[0]);
          changed = true;
        }
      }
    }
    for (const b of closure) {
      for (const p of cfg.productions) {
        if (p.left === b && !unit(p)) candidates.push({ left: a, right: [...p.right] });
      }
    }
  }
  return { grammar: { ...cfg, productions: dedupeProductions(candidates, 'u') }, removed };
}

/** Remove useless symbols and unit productions (useful for teaching simplification). */
export function simplifyGrammar(cfg: CFG): GrammarTransformResult {
  if (hasGrammarErrors(validateCFG(cfg))) throw new Error(validateCFG(cfg).find((i) => i.severity === 'error')!.message);
  const steps: GrammarTransformStep[] = [];
  const first = stripUseless(cloneCFG(cfg));
  steps.push({
    title: 'Remove useless symbols',
    detail: first.removedVars.length || first.removedTerminals.length
      ? `Removed non-generating or unreachable variables${first.removedVars.length ? `: ${first.removedVars.join(', ')}` : ''}${first.removedTerminals.length ? `; unused terminals: ${first.removedTerminals.join(', ')}` : ''}.`
      : 'Every variable is reachable and can generate a terminal string. No symbols were removed.',
    grammar: cloneCFG(first.grammar),
  });
  const units = eliminateUnits(first.grammar);
  steps.push({
    title: 'Remove unit productions',
    detail: units.removed
      ? `Removed ${units.removed} unit production${units.removed === 1 ? '' : 's'} of the form A → B. Replaced them with B's non-unit productions for every A that reaches B by units.`
      : 'The grammar has no unit productions.',
    grammar: cloneCFG(units.grammar),
  });
  const final = stripUseless(units.grammar);
  steps.push({
    title: 'Final check',
    detail: 'Remove any symbols made useless by the previous transformations.',
    grammar: cloneCFG(final.grammar),
  });
  return {
    grammar: cloneCFG(final.grammar),
    steps,
    explanation: [
      'A variable is useful only if it is reachable from the start symbol and can derive a terminal string.',
      'A unit production A → B only renames a variable. Replacing it by all non-unit productions of B preserves the language.',
      'The resulting grammar generates the same language and has no unit productions or useless symbols.',
    ],
  };
}

/** Convert a CFG to Chomsky Normal Form, with a record of each transformation. */
export function toChomskyNormalForm(cfg: CFG): GrammarTransformResult {
  const initialIssues = validateCFG(cfg);
  if (hasGrammarErrors(initialIssues)) throw new Error(initialIssues.find((i) => i.severity === 'error')!.message);
  const steps: GrammarTransformStep[] = [];
  const explanation: string[] = [];
  let current = cloneCFG(cfg);

  // 1. Remove useless symbols first (keeps later steps small and safe).
  const stripped = stripUseless(current);
  current = stripped.grammar;
  steps.push({
    title: '1 · Remove useless symbols',
    detail: stripped.removedVars.length
      ? `Removed variables that cannot generate a terminal string or cannot be reached: ${stripped.removedVars.join(', ')}.`
      : 'All variables are reachable and generating. Nothing was removed.',
    grammar: cloneCFG(current),
  });
  if (current.productions.length === 0) {
    explanation.push('The start variable cannot derive any terminal string, so the language is empty. The empty grammar is already in a normal-form-like shape, but it generates no strings.');
    return { grammar: current, steps, explanation };
  }

  // 2. Eliminate ε-productions (keep S → ε only when the start symbol is nullable).
  const eps = eliminateEpsilon(current);
  current = eps.grammar;
  steps.push({
    title: '2 · Eliminate ε-productions',
    detail: eps.removed === 0 && !eps.startNullable
      ? 'No variable is nullable, so there are no ε-productions to remove.'
      : `For every nullable symbol, add variants of each production with that symbol omitted. ${eps.startNullable ? 'The start symbol is nullable, so S → ε is kept for now.' : ''}`,
    grammar: cloneCFG(current),
  });
  explanation.push('A nullable variable can derive ε. For each production, every subset of nullable symbols on the right side may be omitted. Empty right sides are removed except when the start symbol is nullable.');

  // 3. Eliminate unit productions.
  const units = eliminateUnits(current);
  current = units.grammar;
  steps.push({
    title: '3 · Eliminate unit productions',
    detail: units.removed
      ? `Removed ${units.removed} unit production${units.removed === 1 ? '' : 's'} A → B. For each A, compute the unit closure and copy B's non-unit productions.`
      : 'No unit productions are present.',
    grammar: cloneCFG(current),
  });
  explanation.push('A unit production A → B is replaced by every non-unit production of B (and of variables reachable from B through units). This removes renaming chains.');

  // 4. Remove useless symbols again.
  const stripped2 = stripUseless(current);
  current = stripped2.grammar;
  steps.push({
    title: '4 · Remove useless symbols again',
    detail: stripped2.removedVars.length
      ? `Removed variables that became useless: ${stripped2.removedVars.join(', ')}.`
      : 'No variable became useless.',
    grammar: cloneCFG(current),
  });

  // 5. Start symbol must not occur on any right side, and every rule must be
  // non-unit. When needed, add a fresh start that copies the old start's
  // non-unit productions (instead of adding the unit rule S0 → S).
  const startOnRhs = current.productions.some((p) => p.right.includes(current.start));
  const startNullable = current.productions.some((p) => p.left === current.start && p.right.length === 0);
  if (startOnRhs || startNullable) {
    const oldStart = current.start;
    const used = new Set([...current.variables, ...current.terminals]);
    const newStart = freshVariable(`${oldStart}0`, used);
    const kept = current.productions.filter((p) => !(p.left === oldStart && p.right.length === 0));
    const copied: { left: string; right: string[] }[] = kept
      .filter((p) => p.left === oldStart)
      .map((p) => ({ left: newStart, right: [...p.right] }));
    if (startNullable) copied.push({ left: newStart, right: [] });
    current = {
      ...current,
      variables: [newStart, ...current.variables],
      start: newStart,
      productions: dedupeProductions([...kept.map((p) => ({ left: p.left, right: [...p.right] })), ...copied], 's'),
    };
    steps.push({
      title: '5 · New start symbol',
      detail: `The old start symbol ${oldStart} was nullable or appeared on a right side. Add ${newStart} and copy ${oldStart}'s non-unit productions to ${newStart}.${startNullable ? ` Remove ${oldStart} → ε and add ${newStart} → ε.` : ''} Now the start symbol never appears on a right side and there is no unit rule ${newStart} → ${oldStart}.`,
      grammar: cloneCFG(current),
    });
    explanation.push('To keep the start symbol off all right sides, a fresh start symbol S0 is added and receives copies of S\'s non-unit productions (and S0 → ε when S was nullable). This avoids adding a unit rule S0 → S.');
  } else {
    steps.push({ title: '5 · Start symbol check', detail: 'The start symbol does not appear on any right side and is not nullable. No new start symbol is needed.', grammar: cloneCFG(current) });
  }

  // 6. Replace terminals in right sides of length >= 2.
  const usedVars = new Set(current.variables);
  const terminalVars = new Map<string, string>();
  const replaced: Production[] = [];
  const extra: { left: string; right: string[] }[] = [];
  for (const p of current.productions) {
    if (p.right.length < 2) {
      replaced.push({ ...p, right: [...p.right] });
      continue;
    }
    const right = p.right.map((s) => {
      if (!current.terminals.includes(s)) return s;
      let v = terminalVars.get(s);
      if (!v) {
        v = freshVariable(`T_${s.replace(/[^A-Za-z0-9]/g, 'x')}`, usedVars);
        terminalVars.set(s, v);
        extra.push({ left: v, right: [s] });
      }
      return v;
    });
    replaced.push({ ...p, right });
  }
  current = { ...current, variables: [...current.variables, ...terminalVars.values()], productions: dedupeProductions([...replaced, ...extra], 't') };
  steps.push({
    title: '6 · Replace terminals in long right sides',
    detail: terminalVars.size
      ? `For each terminal that appears in a right side of length 2 or more, add a variable: ${[...terminalVars.entries()].map(([t, v]) => `${v} → ${t}`).join(', ')}.`
      : 'No terminal appears inside a right side of length 2 or more.',
    grammar: cloneCFG(current),
  });
  explanation.push('In CNF, a terminal may appear on a right side only as the whole right side. New variables Ta → a replace terminals in longer right sides.');

  // 7. Binarize right sides longer than 2.
  const usedForBinary = new Set(current.variables);
  const binaryProductions: { left: string; right: string[] }[] = [];
  let helperCount = 0;
  for (const p of current.productions) {
    if (p.right.length <= 2) {
      binaryProductions.push({ left: p.left, right: [...p.right] });
      continue;
    }
    // A → X1 X2 ... Xn becomes A → X1 B1, B1 → X2 B2, ..., B(n-2) → X(n-1) Xn.
    let lhs = p.left;
    for (let i = 0; i < p.right.length - 2; i++) {
      let helper = `B${++helperCount}`;
      while (usedForBinary.has(helper)) helper = `B${++helperCount}`;
      usedForBinary.add(helper);
      binaryProductions.push({ left: lhs, right: [p.right[i], helper] });
      lhs = helper;
    }
    binaryProductions.push({ left: lhs, right: [p.right[p.right.length - 2], p.right[p.right.length - 1]] });
  }
  const newVars = [...usedForBinary].filter((v) => !current.variables.includes(v));
  current = { ...current, variables: [...current.variables, ...newVars], productions: dedupeProductions(binaryProductions, 'b') };
  steps.push({
    title: '7 · Binarize long right sides',
    detail: helperCount
      ? `Split right sides longer than two symbols into chains of binary productions with ${newVars.length} new helper variable${newVars.length === 1 ? '' : 's'}.`
      : 'Every right side has length 0, 1, or 2.',
    grammar: cloneCFG(current),
  });
  explanation.push('A → X1X2…Xn is split into A → X1B1, B1 → X2B2, …, Bn−2 → Xn−1Xn. Every rule now has at most two symbols on the right.');

  explanation.unshift('Chomsky Normal Form requires every production to be A → BC (two variables) or A → a (one terminal), with S → ε allowed only for the start symbol.');
  return { grammar: current, steps, explanation };
}
