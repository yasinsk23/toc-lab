import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Info,
  ListTree,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { CFG } from '../types';
import { sampleGrammars } from '../data/samples';
import {
  analyzeCFG,
  buildParseTree,
  deriveString,
  findAmbiguityWitness,
  formatForm,
  formatProduction,
  parseProductionLine,
  simplifyGrammar,
  toChomskyNormalForm,
  validateCFG,
  type DerivationMode,
  type DerivationResult,
  type GrammarTransformResult,
  type ParseTreeNode,
} from '../engine/grammar';

interface Built {
  cfg: CFG;
  lineErrors: string[];
}

function splitVars(text: string): string[] {
  return Array.from(new Set(text.split(/[\s,]+/).filter(Boolean)));
}

function splitTerminals(text: string): string[] {
  return Array.from(new Set(text.split(/[\s,]+/).filter(Boolean).flatMap((t) => (t.length === 1 ? [t] : Array.from(t)))));
}

function buildGrammar(variablesText: string, terminalsText: string, startText: string, rulesText: string): Built {
  const lines = rulesText.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith('#'));
  const lhsFromRules = lines.map((l) => l.split(/->|→/)[0].trim()).filter(Boolean);
  // Ignore a line that has a single arrow but also contains '|' as an error (alternatives must be separate rules).
  const variables = Array.from(new Set([...splitVars(variablesText), ...lhsFromRules]));
  const terminals = splitTerminals(terminalsText);
  const lineErrors: string[] = [];
  const productions: CFG['productions'] = [];
  lines.forEach((line, i) => {
    if (line.includes('|')) {
      lineErrors.push(`Line ${i + 1}: alternatives with "|" are not accepted. Write each alternative as a separate rule.`);
      return;
    }
    const parsed = parseProductionLine(line, variables);
    if (!parsed) {
      lineErrors.push(`Line ${i + 1}: expected "A -> α" (an arrow and one left-side variable).`);
      return;
    }
    productions.push({ id: `p${productions.length}`, left: parsed.left, right: parsed.right });
  });
  const start = startText.trim() || variables[0] || '';
  return { cfg: { variables, terminals, start, productions }, lineErrors };
}

function formatCFG(cfg: CFG): string {
  const lines = [`Variables: ${cfg.variables.join(', ') || '—'}`, `Terminals: ${cfg.terminals.join(', ') || '—'}`, `Start: ${cfg.start || '—'}`, ''];
  for (const p of cfg.productions) lines.push(formatProduction(p));
  return lines.join('\n');
}

function TreeView({ node }: { node: ParseTreeNode }) {
  const cls = node.symbol === 'ε' ? 'epsilon' : node.terminal ? 'terminal' : 'nonterminal';
  return (
    <li>
      <div className={`tree-node ${cls}`} title={node.production ? `Applied rule: ${node.production}` : node.terminal ? 'Terminal leaf' : 'Root'}>
        {node.production ? <span className="tree-prod">{node.production}</span> : null}
        {node.symbol}
      </div>
      {node.children.length > 0 ? (
        <ul>
          {node.children.map((c) => <TreeView key={c.id} node={c} />)}
        </ul>
      ) : null}
    </li>
  );
}

function ParseTree({ tree }: { tree: ParseTreeNode }) {
  return (
    <div className="tree-scroll">
      <ul className="tree"><TreeView node={tree} /></ul>
    </div>
  );
}

interface TransformView {
  kind: 'simplify' | 'cnf';
  result: GrammarTransformResult;
}

export function GrammarLabPage() {
  const samples = useMemo(() => sampleGrammars(), []);
  const [sampleId, setSampleId] = useState(samples[0].id);
  const [variablesText, setVariablesText] = useState('S');
  const [terminalsText, setTerminalsText] = useState('a b');
  const [startText, setStartText] = useState('S');
  const [rulesText, setRulesText] = useState('S -> a S b\nS -> ε');
  const [target, setTarget] = useState('aabb');
  const [mode, setMode] = useState<DerivationMode>('leftmost');
  const [derivation, setDerivation] = useState<DerivationResult | null>(null);
  const [ambiguity, setAmbiguity] = useState<{ ambiguous: boolean; derivations: DerivationResult[]; bounded: boolean; message: string } | null>(null);
  const [transform, setTransform] = useState<TransformView | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const built = useMemo(() => buildGrammar(variablesText, terminalsText, startText, rulesText), [variablesText, terminalsText, startText, rulesText]);
  const cfg = built.cfg;
  const issues = useMemo(() => [...built.lineErrors.map((m) => ({ severity: 'error' as const, message: m })), ...validateCFG(cfg)], [built, cfg]);
  const hasErrors = issues.some((i) => i.severity === 'error');
  const analysis = useMemo(() => {
    if (hasErrors) return null;
    try {
      return analyzeCFG(cfg);
    } catch {
      return null;
    }
  }, [cfg, hasErrors]);

  const loadSample = (id: string) => {
    const s = samples.find((x) => x.id === id);
    if (!s) return;
    setSampleId(id);
    setVariablesText(s.cfg.variables.join(' '));
    setTerminalsText(s.cfg.terminals.join(' '));
    setStartText(s.cfg.start);
    setRulesText(s.cfg.productions.map((p) => `${p.left} -> ${p.right.join(' ') || 'ε'}`).join('\n'));
    setTarget(s.id === 'ambiguous' ? 'a+a*a' : s.id === 'palindrome' ? 'abba' : s.id === 'balanced' ? '(()())' : s.id === 'cnf-demo' ? 'abc' : 'aabb');
    setDerivation(null);
    setAmbiguity(null);
    setTransform(null);
    setActionError(null);
  };

  const clearResults = () => {
    setDerivation(null);
    setAmbiguity(null);
    setTransform(null);
    setActionError(null);
  };

  const runDerive = () => {
    setActionError(null);
    setAmbiguity(null);
    setTransform(null);
    try {
      const res = deriveString(cfg, target, mode);
      setDerivation(res);
    } catch (e) {
      setDerivation(null);
      setActionError(e instanceof Error ? e.message : 'The derivation failed.');
    }
  };

  const runAmbiguity = () => {
    setActionError(null);
    setDerivation(null);
    setTransform(null);
    try {
      const res = findAmbiguityWitness(cfg, target, mode);
      setAmbiguity(res);
    } catch (e) {
      setAmbiguity(null);
      setActionError(e instanceof Error ? e.message : 'The ambiguity search failed.');
    }
  };

  const runTransform = (kind: 'simplify' | 'cnf') => {
    setActionError(null);
    setDerivation(null);
    setAmbiguity(null);
    try {
      const result = kind === 'simplify' ? simplifyGrammar(cfg) : toChomskyNormalForm(cfg);
      setTransform({ kind, result });
    } catch (e) {
      setTransform(null);
      setActionError(e instanceof Error ? e.message : 'The transformation failed.');
    }
  };

  const tree = useMemo(() => (derivation && derivation.success ? buildParseTree(cfg, derivation) : undefined), [cfg, derivation]);
  const ambiguityTrees = useMemo(() => {
    if (!ambiguity) return [];
    return ambiguity.derivations.map((d) => ({ d, tree: buildParseTree(cfg, d) }));
  }, [cfg, ambiguity]);

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><ListTree size={12} /> Context-free grammars</div>
            <h1 className="section-title">Grammar Lab</h1>
            <p className="section-sub">Edit a grammar, run bounded derivations, draw parse trees, test ambiguity, simplify and convert to Chomsky Normal Form.</p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <RefreshCw size={14} color="var(--muted)" />
            <select className="field" style={{ width: 230 }} value={sampleId} onChange={(e) => loadSample(e.target.value)} aria-label="Load a sample grammar">
              {samples.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>

        <div className="two-col" style={{ marginBottom: 16 }}>
          <div className="panel">
            <div className="panel-head"><h3 className="panel-title"><ListTree size={14} color="var(--cyan)" /> Grammar editor</h3></div>
            <div className="panel-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 90px', gap: 8 }}>
                <div>
                  <label className="label" htmlFor="gl-vars">Variables (non-terminals)</label>
                  <input id="gl-vars" className="field mono" value={variablesText} onChange={(e) => { setVariablesText(e.target.value); clearResults(); }} placeholder="S A B" />
                </div>
                <div>
                  <label className="label" htmlFor="gl-terms">Terminals</label>
                  <input id="gl-terms" className="field mono" value={terminalsText} onChange={(e) => { setTerminalsText(e.target.value); clearResults(); }} placeholder="a b" />
                </div>
                <div>
                  <label className="label" htmlFor="gl-start">Start</label>
                  <input id="gl-start" className="field mono" value={startText} onChange={(e) => { setStartText(e.target.value); clearResults(); }} placeholder="S" />
                </div>
              </div>
              <div style={{ marginTop: 12 }}>
                <label className="label" htmlFor="gl-rules">Production rules — one rule per line, for example <span className="mono">S -&gt; a S b</span></label>
                <textarea id="gl-rules" className="field mono" rows={7} value={rulesText} spellCheck={false} onChange={(e) => { setRulesText(e.target.value); clearResults(); }} />
              </div>
              <div className="small muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
                Use <code>-&gt;</code> or <code>→</code>. Write <code>ε</code> for the empty string. With spaces, each token is one symbol. Without spaces, single characters are used unless a known variable matches. Write alternatives as separate rules.
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><h3 className="panel-title"><Info size={14} color="var(--cyan)" /> Parsed grammar and analysis</h3></div>
            <div className="panel-body">
              {issues.length > 0 ? (
                <div style={{ marginBottom: 10 }}>
                  {issues.map((issue, i) => (
                    <div key={i} className={`issue-row ${issue.severity}`}>
                      {issue.severity === 'error' ? <AlertTriangle size={13} /> : <Info size={13} />}
                      <span>{issue.message}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="callout green" style={{ marginBottom: 10 }}><CheckCircle2 size={14} style={{ verticalAlign: -2, marginRight: 6 }} />The grammar is well-formed and ready for derivations.</div>
              )}
              <pre className="mono small" style={{ margin: 0, padding: 10, borderRadius: 8, background: 'var(--panel)', border: '1px solid var(--line)', whiteSpace: 'pre-wrap', maxHeight: 170, overflowY: 'auto' }}>{formatCFG(cfg)}</pre>
              {analysis ? (
                <div style={{ marginTop: 10 }}>
                  <div className="kv"><span className="k">Nullable variables</span><span className="v">{analysis.nullable.join(', ') || 'none'}</span></div>
                  <div className="kv"><span className="k">Generating variables</span><span className="v">{analysis.generating.join(', ') || 'none'}</span></div>
                  <div className="kv"><span className="k">Reachable variables</span><span className="v">{analysis.reachable.join(', ') || 'none'}</span></div>
                  <div className="kv"><span className="k">Unit productions</span><span className="v">{analysis.unitProductions.length ? analysis.unitProductions.map(formatProduction).join('; ') : 'none'}</span></div>
                  <div className="kv"><span className="k">Useless variables</span><span className="v">{analysis.uselessVariables.join(', ') || 'none'}</span></div>
                  <div className="kv"><span className="k">Unused terminals</span><span className="v">{analysis.uselessTerminals.join(', ') || 'none'}</span></div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 16 }}>
          <div className="panel-head"><h3 className="panel-title"><Play size={14} color="var(--cyan)" /> Derivation and ambiguity</h3></div>
          <div className="panel-body">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input className="field mono" style={{ flex: '1 1 160px', maxWidth: 260 }} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="target string, e.g. aabb" aria-label="Target string" />
              <select className="field" style={{ width: 150 }} value={mode} onChange={(e) => setMode(e.target.value as DerivationMode)} aria-label="Derivation order">
                <option value="leftmost">Leftmost</option>
                <option value="rightmost">Rightmost</option>
              </select>
              <button className="btn btn-primary" onClick={runDerive} disabled={hasErrors}><Play size={14} /> Derive</button>
              <button className="btn btn-purple" onClick={runAmbiguity} disabled={hasErrors}><ShieldAlert size={14} /> Find ambiguity witness</button>
              <div style={{ flex: 1 }} />
              <button className="btn" onClick={() => runTransform('simplify')} disabled={hasErrors}><Wand2 size={14} /> Simplify</button>
              <button className="btn" onClick={() => runTransform('cnf')} disabled={hasErrors}><GitBranch size={14} /> Convert to CNF</button>
            </div>
            {actionError ? <div className="callout red" style={{ marginTop: 10 }}><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{actionError}</div> : null}
            <div className="small muted" style={{ marginTop: 8 }}>Derivation search is breadth-first and bounded (40 steps, 8000 expansions). A bounded search that finds nothing does not prove that no derivation exists.</div>
          </div>
        </div>

        {derivation ? (
          <div className="panel" style={{ marginBottom: 16 }}>
            <div className="panel-head">
              <h3 className="panel-title"><Sparkles size={14} color="var(--cyan)" /> {mode === 'leftmost' ? 'Leftmost' : 'Rightmost'} derivation of “{target || 'ε'}”</h3>
              <span className={`badge ${derivation.success ? 'green' : 'amber'}`}>{derivation.success ? 'DERIVED' : 'NOT FOUND'}</span>
            </div>
            <div className="panel-body">
              <div className={`callout ${derivation.success ? 'green' : 'amber'}`} style={{ marginBottom: 12 }}>{derivation.message}</div>
              {derivation.success ? (
                <div className="two-col">
                  <div>
                    <div className="upper muted" style={{ marginBottom: 6 }}>Derivation steps</div>
                    {derivation.steps.map((step, i) => (
                      <div key={i} className="trace-line">
                        <span className="trace-step-no">{i === 0 ? 'S' : i}</span>
                        <div>
                          <span className="mono" style={{ color: 'var(--text)' }}>{formatForm(step.form)}</span>
                          {step.production && step.replacedIndex !== undefined ? (
                            <span className="small muted"> &nbsp;— apply <span className="mono cyan">{formatProduction(step.production)}</span> at position {step.replacedIndex + 1}</span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="upper muted" style={{ marginBottom: 6 }}>Parse tree</div>
                    {tree ? <ParseTree tree={tree} /> : <div className="small muted">No parse tree is available.</div>}
                    <div className="small muted" style={{ marginTop: 8 }}>The yield of the tree, read left to right and ignoring ε, is “{target || 'ε'}”.</div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {ambiguity ? (
          <div className="panel" style={{ marginBottom: 16 }}>
            <div className="panel-head">
              <h3 className="panel-title"><ShieldAlert size={14} color="var(--accent)" /> Ambiguity check for “{target || 'ε'}”</h3>
              <span className={`badge ${ambiguity.ambiguous ? 'amber' : 'blue'}`}>{ambiguity.ambiguous ? 'AMBIGUOUS WITNESS' : ambiguity.bounded ? 'BOUNDED SEARCH' : 'NO WITNESS'}</span>
            </div>
            <div className="panel-body">
              <div className={`callout ${ambiguity.ambiguous ? 'amber' : 'purple'}`} style={{ marginBottom: 12 }}>{ambiguity.message}</div>
              {ambiguity.derivations.length > 0 ? (
                <div style={{ display: 'grid', gridTemplateColumns: ambiguityTrees.length > 1 ? 'repeat(auto-fit, minmax(300px, 1fr))' : '1fr', gap: 14 }}>
                  {ambiguityTrees.map(({ d, tree: t }, i) => (
                    <div key={i}>
                      <div className="strong small" style={{ marginBottom: 6 }}>Derivation {i + 1} · {d.mode}</div>
                      <div className="mono small" style={{ marginBottom: 8, color: 'var(--dim)', lineHeight: 1.7 }}>
                        {d.steps.map((s) => formatForm(s.form)).join('  ⇒  ')}
                      </div>
                      {t ? <ParseTree tree={t} /> : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {transform ? (
          <div className="panel" style={{ marginBottom: 16 }}>
            <div className="panel-head">
              <h3 className="panel-title"><Wand2 size={14} color="var(--cyan)" /> {transform.kind === 'cnf' ? 'Chomsky Normal Form conversion' : 'Grammar simplification'}</h3>
              <span className="badge green">{transform.result.grammar.productions.length} rules</span>
            </div>
            <div className="panel-body">
              <div className="two-col">
                <div>
                  <div className="upper muted" style={{ marginBottom: 6 }}>Steps</div>
                  {transform.result.steps.map((step, i) => (
                    <div key={i} className="issue-row info" style={{ marginBottom: 8, flexDirection: 'column', gap: 4 }}>
                      <div className="strong" style={{ color: 'var(--text)' }}>{step.title}</div>
                      <div className="muted">{step.detail}</div>
                      <pre className="mono tiny" style={{ margin: 0, whiteSpace: 'pre-wrap', color: 'var(--dim)' }}>{step.grammar.productions.map(formatProduction).join('\n')}</pre>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="upper muted" style={{ marginBottom: 6 }}>Resulting grammar</div>
                  <pre className="mono small" style={{ margin: 0, padding: 12, borderRadius: 8, background: 'var(--panel)', border: '1px solid var(--line)', whiteSpace: 'pre-wrap' }}>{formatCFG(transform.result.grammar)}</pre>
                  <div className="upper muted" style={{ margin: '12px 0 6px' }}>Why it preserves the language</div>
                  <ul className="explanation-list">
                    {transform.result.explanation.map((line, i) => <li key={i}><span className="num">{i + 1}</span><span>{line}</span></li>)}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
