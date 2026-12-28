import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, XCircle } from 'lucide-react';
import type { CFG } from '../types';
import type { TopicDemo } from './types';
import { simulateAutomaton, stateName } from '../engine/automata';
import { regexToNfa, RegexSyntaxError } from '../engine/regex';
import { buildParseTree, deriveString, formatForm, parseProductionLine, type ParseTreeNode } from '../engine/grammar';
import { simulateTM, tmStateName } from '../engine/turing';
import { AutomatonCanvas } from '../components/workspace/AutomatonCanvas';
import { createEvenBsTM, createZeroOneNTM } from '../engine/turing';

function DemoTree({ node }: { node: ParseTreeNode }) {
  const cls = node.symbol === 'ε' ? 'epsilon' : node.terminal ? 'terminal' : 'nonterminal';
  return (
    <li>
      <div className={`tree-node ${cls}`}>{node.symbol}</div>
      {node.children.length > 0 ? <ul>{node.children.map((c) => <DemoTree key={c.id} node={c} />)}</ul> : null}
    </li>
  );
}

function MachineDemo({ demo }: { demo: Extract<TopicDemo, { kind: 'machine' }> }) {
  const [word, setWord] = useState(demo.defaultInput);
  const [tested, setTested] = useState<string | null>(null);
  const result = useMemo(() => (tested === null ? null : simulateAutomaton(demo.machine, demo.machineType, tested)), [demo, tested]);
  return (
    <div>
      <div style={{ height: 220, borderRadius: 9, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--bg)' }}>
        <AutomatonCanvas machine={demo.machine} machineType={demo.machineType} fitKey={`demo-${demo.machineType}-${demo.machine.states.length}-${demo.defaultInput}`} showMiniMap={false} exportName="demo" />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input className="field mono" style={{ maxWidth: 200 }} value={word} onChange={(e) => { setWord(e.target.value); setTested(null); }} placeholder="input word" aria-label="Demo input" onKeyDown={(e) => { if (e.key === 'Enter') setTested(word); }} />
        <button className="btn btn-sm btn-primary" onClick={() => setTested(word)}><Play size={13} /> Run on this input</button>
        <span className="small muted">{demo.note}</span>
      </div>
      {result ? (
        <div style={{ marginTop: 10 }}>
          <div className={`verdict-box ${result.verdict === 'ACCEPTED' ? 'ACCEPTED' : result.verdict === 'REJECTED' ? 'REJECTED' : 'INCOMPLETE'}`}>
            {result.verdict === 'ACCEPTED' ? <CheckCircle2 size={18} color="var(--green)" /> : result.verdict === 'REJECTED' ? <XCircle size={18} color="var(--accent)" /> : <AlertTriangle size={18} color="var(--amber)" />}
            <div>
              <div className="verdict-text">{result.verdict}</div>
              <div className="small muted">{result.reason}</div>
            </div>
          </div>
          {result.steps.length > 0 ? (
            <div className="mono small" style={{ marginTop: 8, color: 'var(--dim)', lineHeight: 1.8, wordBreak: 'break-word' }}>
              {result.steps.map((row, i) => (
                <span key={i}>
                  {i > 0 ? ' ⇒ ' : ''}
                  {row.symbol === null ? `{${row.from.map((id) => stateName(demo.machine, id)).join(', ')}}` : `${row.symbol}: {${row.to.map((id) => stateName(demo.machine, id)).join(', ') || '∅'}}`}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function RegexDemo({ demo }: { demo: Extract<TopicDemo, { kind: 'regex' }> }) {
  const [word, setWord] = useState(demo.defaultInput);
  const built = useMemo(() => {
    try {
      return regexToNfa(demo.regex);
    } catch (e) {
      return e instanceof RegexSyntaxError ? null : null;
    }
  }, [demo.regex]);
  const [tested, setTested] = useState<string | null>(null);
  const result = useMemo(() => (built && tested !== null ? simulateAutomaton(built.machine, 'enfa', tested) : null), [built, tested]);
  if (!built) return <div className="callout red">The demo expression could not be built.</div>;
  return (
    <div>
      <div className="mono" style={{ fontSize: 15, marginBottom: 8 }}>{demo.regex}</div>
      <div style={{ height: 190, borderRadius: 9, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--bg)' }}>
        <AutomatonCanvas machine={built.machine} machineType="enfa" fitKey={`demo-regex-${demo.regex}-${built.machine.states.length}`} showMiniMap={false} exportName="demo-regex" />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input className="field mono" style={{ maxWidth: 180 }} value={word} onChange={(e) => { setWord(e.target.value); setTested(null); }} placeholder="word to test" aria-label="Regex demo input" onKeyDown={(e) => { if (e.key === 'Enter') setTested(word); }} />
        <button className="btn btn-sm btn-primary" onClick={() => setTested(word)}><Play size={13} /> Test word</button>
        <span className="small muted">{demo.note}</span>
      </div>
      {result ? (
        <div style={{ marginTop: 10 }}>
          <span className={`verdict-pill ${result.verdict === 'ACCEPTED' ? 'ACCEPTED' : result.verdict === 'REJECTED' ? 'REJECTED' : 'INVALID'}`}>{result.verdict}</span>
          <span className="small muted" style={{ marginLeft: 8 }}>{result.reason}</span>
        </div>
      ) : null}
    </div>
  );
}

function cmpd(a: string, b: string): boolean {
  return a.startsWith(b) || b.startsWith(a);
}

function pcpSearch(tiles: { top: string; bottom: string }[], maxDepth: number): { found: number[] | null; explored: number; complete: boolean } {
  interface Node { top: string; bottom: string; seq: number[] }
  const queue: Node[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!t.top && !t.bottom) continue;
    if (!cmpd(t.top, t.bottom)) continue;
    if (t.top === t.bottom) return { found: [i], explored: 1, complete: true };
    const key = `${t.top}\u0000${t.bottom}`;
    if (!seen.has(key)) { seen.add(key); queue.push({ top: t.top, bottom: t.bottom, seq: [i] }); }
  }
  let head = 0;
  let explored = queue.length;
  while (head < queue.length) {
    if (queue.length > 8000) return { found: null, explored, complete: false };
    const node = queue[head++];
    if (node.seq.length >= maxDepth) continue;
    for (let i = 0; i < tiles.length; i++) {
      const top = node.top + tiles[i].top;
      const bottom = node.bottom + tiles[i].bottom;
      if (top.length > 60 || bottom.length > 60) continue;
      if (!cmpd(top, bottom)) continue;
      if (top === bottom) return { found: [...node.seq, i], explored, complete: true };
      const key = `${top}\u0000${bottom}`;
      if (seen.has(key)) continue;
      seen.add(key);
      explored += 1;
      queue.push({ top, bottom, seq: [...node.seq, i] });
    }
  }
  return { found: null, explored, complete: true };
}

function PcpDemo() {
  const [tiles, setTiles] = useState([
    { top: 'a', bottom: 'aa' },
    { top: 'ab', bottom: 'b' },
    { top: 'b', bottom: 'a' },
  ]);
  const [depth, setDepth] = useState(6);
  const [result, setResult] = useState<{ found: number[] | null; explored: number; complete: boolean } | null>(null);
  return (
    <div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Tile</th><th>Top string</th><th>Bottom string</th></tr></thead>
          <tbody>
            {tiles.map((t, i) => (
              <tr key={i}>
                <td className="mono">{i + 1}</td>
                <td><input className="field sm mono" value={t.top} aria-label={`Tile ${i + 1} top`} onChange={(e) => { setTiles(tiles.map((x, j) => (j === i ? { ...x, top: e.target.value } : x))); setResult(null); }} /></td>
                <td><input className="field sm mono" value={t.bottom} aria-label={`Tile ${i + 1} bottom`} onChange={(e) => { setTiles(tiles.map((x, j) => (j === i ? { ...x, bottom: e.target.value } : x))); setResult(null); }} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn btn-sm" onClick={() => { setTiles([...tiles, { top: '', bottom: '' }]); setResult(null); }}>Add tile</button>
        {tiles.length > 1 ? <button className="btn btn-sm btn-ghost" onClick={() => { setTiles(tiles.slice(0, -1)); setResult(null); }}>Remove last tile</button> : null}
        <label className="small muted" htmlFor="pcp-depth">Max length</label>
        <input id="pcp-depth" className="field sm mono" style={{ width: 64 }} type="number" min={1} max={12} value={depth} onChange={(e) => setDepth(Math.max(1, Math.min(12, Number(e.target.value) || 1)))} />
        <button className="btn btn-sm btn-primary" onClick={() => setResult(pcpSearch(tiles.filter((t) => t.top || t.bottom), depth))}><Play size={13} /> Search for a match</button>
      </div>
      {result ? (
        <div className={`callout ${result.found ? 'green' : 'amber'}`} style={{ marginTop: 10 }}>
          {result.found ? (
            <>Match found: tile sequence <strong className="mono">{result.found.map((i) => i + 1).join(', ')}</strong>. Top = bottom = <span className="mono">{result.found.reduce((s, i) => s + tiles.filter((t) => t.top || t.bottom)[i].top, '')}</span>. This sequence is a proof that the instance has a solution.</>
          ) : result.complete ? (
            <>No match exists with at most {depth} tile{depth === 1 ? '' : 's'} ({result.explored} prefixes explored). Longer sequences may still match.</>
          ) : (
            <>The search reached its state bound after exploring {result.explored} prefixes without a match. No conclusion follows.</>
          )}
        </div>
      ) : (
        <div className="small muted" style={{ marginTop: 8 }}>A match is a non-empty sequence of tiles whose top strings and bottom strings are equal. The search is bounded and only proves existence when it finds a match.</div>
      )}
    </div>
  );
}

function HaltingDemo() {
  const [which, setWhich] = useState<'zeroone' | 'even'>('zeroone');
  const [word, setWord] = useState('0011');
  const [limit, setLimit] = useState(40);
  const [result, setResult] = useState<ReturnType<typeof simulateTM> | null>(null);
  const machine = useMemo(() => (which === 'zeroone' ? createZeroOneNTM() : createEvenBsTM()), [which]);
  const run = () => {
    const m = { ...machine, stepLimit: limit };
    setResult(simulateTM(m, word));
  };
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="field" style={{ width: 240 }} value={which} onChange={(e) => { setWhich(e.target.value as 'zeroone' | 'even'); setWord(e.target.value === 'zeroone' ? '0011' : 'abab'); setResult(null); }} aria-label="Sample Turing machine">
          <option value="zeroone">TM for 0ⁿ1ⁿ</option>
          <option value="even">TM for “even number of b's”</option>
        </select>
        <input className="field mono" style={{ width: 140 }} value={word} onChange={(e) => { setWord(e.target.value); setResult(null); }} aria-label="Halting demo input" />
        <label className="small muted" htmlFor="halt-limit">Step limit</label>
        <input id="halt-limit" className="field mono" style={{ width: 80 }} type="number" min={1} max={100000} value={limit} onChange={(e) => setLimit(Math.max(1, Math.min(100000, Number(e.target.value) || 1)))} />
        <button className="btn btn-sm btn-primary" onClick={run}><Play size={13} /> Run within limit</button>
      </div>
      {result ? (
        <div className={`callout ${result.verdict === 'ACCEPTED' ? 'green' : result.verdict === 'REJECTED' ? 'red' : 'amber'}`} style={{ marginTop: 10 }}>
          <strong>{result.verdict}</strong> — {result.reason}
          {result.verdict === 'STEP LIMIT' ? <div style={{ marginTop: 4 }}>The simulator stopped at the bound. It does not claim the machine runs forever. With a bigger limit it may still halt.</div> : null}
          <div className="small muted" style={{ marginTop: 4 }}>Final state: {result.finalStateId ? tmStateName(machine, result.finalStateId) : '—'} after {result.steps} step{result.steps === 1 ? '' : 's'}.</div>
        </div>
      ) : null}
    </div>
  );
}

function GrammarDemo({ demo }: { demo: Extract<TopicDemo, { kind: 'grammar' }> }) {
  const cfg: CFG = useMemo(() => {
    const productions = demo.rules.map((rule, i) => {
      const parsed = parseProductionLine(rule, demo.variables);
      return { id: `d${i}`, left: parsed?.left ?? demo.start, right: parsed?.right ?? [] };
    });
    return { variables: demo.variables, terminals: demo.terminals, start: demo.start, productions };
  }, [demo]);
  const [target, setTarget] = useState(demo.defaultTarget);
  const derived = useMemo(() => {
    const r = deriveString(cfg, target, 'leftmost');
    if (!r.success) return { result: r, tree: undefined as ParseTreeNode | undefined };
    return { result: r, tree: buildParseTree(cfg, r) };
  }, [cfg, target]);
  return (
    <div>
      <div className="mono small" style={{ lineHeight: 1.9, marginBottom: 8, color: 'var(--text)' }}>
        {cfg.productions.map((p) => `${p.left} → ${p.right.join(' ') || 'ε'}`).join('   |   ')}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
        <input className="field mono" style={{ maxWidth: 180 }} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="target string" aria-label="Grammar demo target" />
        <span className="small muted">{demo.note}</span>
      </div>
      {derived.result.success ? (
        <div className="two-col">
          <div>
            <div className="upper muted" style={{ marginBottom: 6 }}>Leftmost derivation</div>
            {derived.result.steps.map((s, i) => {
              const prod = s.production;
              return (
                <div key={i} className="mono small" style={{ padding: '3px 0', color: i === derived.result.steps.length - 1 ? 'var(--green)' : 'var(--text)' }}>
                  {formatForm(s.form)}{prod ? <span className="muted"> &nbsp;({prod.left} → {prod.right.join(' ') || 'ε'})</span> : null}
                </div>
              );
            })}
          </div>
          <div>
            <div className="upper muted" style={{ marginBottom: 6 }}>Parse tree</div>
            {derived.tree ? <div className="tree-scroll"><ul className="tree"><DemoTree node={derived.tree} /></ul></div> : null}
          </div>
        </div>
      ) : (
        <div className="callout amber"><AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 6 }} />{derived.result.message}</div>
      )}
    </div>
  );
}

export function TopicDemoView({ demo }: { demo: TopicDemo }) {
  switch (demo.kind) {
    case 'machine': return <MachineDemo demo={demo} />;
    case 'regex': return <RegexDemo demo={demo} />;
    case 'grammar': return <GrammarDemo demo={demo} />;
    case 'halting': return <HaltingDemo />;
    case 'pcp': return <PcpDemo />;
  }
}
