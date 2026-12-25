import type { Automaton, MachineType, SimulationResult } from '../types';
import { initialStates, stateName, validateAutomaton } from '../engine/automata';

function esc(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setLabel(machine: Automaton, ids: string[], type: MachineType): string {
  if (ids.length === 0) return '∅';
  if (type === 'dfa') return stateName(machine, ids[0]);
  return `{${ids.map((id) => stateName(machine, id)).join(', ')}}`;
}

/** Self-contained HTML execution report generated from the actual trace. */
export function buildProofReportHtml(projectName: string, machine: Automaton, type: MachineType, result: SimulationResult): string {
  const typeLabel = type === 'dfa' ? 'DFA' : type === 'nfa' ? 'NFA' : 'ε-NFA';
  const date = new Date().toLocaleString();
  const rows = result.steps.map((row, i) => {
    const read = row.symbol === null ? 'ε (empty input)' : esc(row.symbol);
    const next = row.missing ? 'No transition defined' : setLabel(machine, row.to, type);
    const active = i === result.maxProgress - 1 ? ' class="active"' : '';
    return `<tr${active}><td>${i}</td><td>${esc(setLabel(machine, row.from, type))}</td><td>${read}</td><td>${next}</td></tr>`;
  }).join('');
  const explanation = result.explanation.map((line) => `<li>${esc(line)}</li>`).join('');
  const initials = initialStates(machine).map((id) => stateName(machine, id)).join(', ') || 'none';
  const accepting = machine.states.filter((s) => s.isAccepting).map((s) => s.name).join(', ') || 'none';
  const issues = validateAutomaton(machine, type);
  const issueRows = issues.length
    ? `<ul>${issues.map((i) => `<li><strong>${esc(i.severity)}:</strong> ${esc(i.message)}</li>`).join('')}</ul>`
    : '<p>No validation issues.</p>';
  const path = result.acceptingPath?.length ? `<h2>Accepting path</h2><p class="mono">${result.acceptingPath.map((p, idx) => (idx === 0 ? esc(stateName(machine, p.stateId)) : `${p.via === 'ε' ? ' --ε--> ' : ` --${esc(p.symbol)}--> `}${esc(stateName(machine, p.stateId))}`)).join('')}</p>` : '';
  const verdictClass = result.verdict === 'ACCEPTED' ? 'ok' : result.verdict === 'REJECTED' ? 'bad' : 'warn';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(projectName)} — Execution report</title>
<style>
  body{font-family:Inter,Segoe UI,Arial,sans-serif;color:#3E2C35;max-width:900px;margin:36px auto;padding:0 24px;line-height:1.55}
  header{border-bottom:2px solid #B56F45;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-end}
  h1{margin:0;font-size:24px} h2{font-size:15px;margin:24px 0 8px;text-transform:uppercase;letter-spacing:.06em;color:#7A5A62}
  .muted{color:#9C8785;font-size:13px}.verdict{display:inline-block;font-weight:800;font-size:17px;letter-spacing:.04em;padding:7px 13px;border-radius:8px;margin:6px 0}
  .ok{background:#E6F1E7;color:#4F7A5A;border:1px solid #A9D4B0}.bad{background:#FBEAE7;color:#8A3D38;border:1px solid #EDB0A9}.warn{background:#FAEDD8;color:#7A4A1F;border:1px solid #ECC27F}
  table{border-collapse:collapse;width:100%;font-size:13px;margin-top:6px} th,td{border:1px solid #DCCBC5;padding:7px 9px;text-align:left} th{background:#F7EFE8;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
  tr.active td{background:#FDF3E7} .mono,code{font-family:Consolas,monospace} pre{background:#F7EFE8;padding:10px;border-radius:6px;overflow:auto}
  .facts{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:10px 0}.fact{border:1px solid #F7EFE8;border-radius:7px;padding:8px 10px}.fact b{display:block;font-size:15px}.fact span{font-size:11px;color:#9C8785;text-transform:uppercase;letter-spacing:.05em}
  footer{margin-top:28px;border-top:1px solid #DCCBC5;padding-top:10px;color:#9C8785;font-size:12px}
  @media print{body{margin:0;max-width:none} .noprint{display:none}}
</style></head><body>
<header><div><div class="muted">TOC LAB · Proof Studio · Execution report</div><h1>${esc(projectName)}</h1><div class="muted">${typeLabel} over Σ = {${esc(machine.alphabet.join(', ') || '∅')}} · generated ${esc(date)}</div></div><button class="noprint" style="padding:8px 14px;border:1px solid #B56F45;background:#B56F45;color:#fff;border-radius:6px;font-weight:600;cursor:pointer" onclick="window.print()">Print / Save as PDF</button></header>
<div class="verdict ${verdictClass}">${esc(result.verdict)}</div>
<p>${esc(result.reason)}</p>
<div class="facts"><div class="fact"><b class="mono">${esc(result.input === '' ? 'ε' : result.input)}</b><span>Input w</span></div><div class="fact"><b>${result.steps.length}</b><span>Trace rows</span></div><div class="fact"><b class="mono">${esc(result.initialStates.map((id) => stateName(machine, id)).join(', ') || '—')}</b><span>Initial</span></div><div class="fact"><b class="mono">${esc(setLabel(machine, result.finalStates, type))}</b><span>Final set</span></div></div>
<h2>Machine M = (Q, Σ, δ, ${esc(initials)}, F)</h2>
<table><thead><tr><th>States Q</th><th>Alphabet Σ</th><th>Initial</th><th>Accepting F</th></tr></thead><tbody><tr><td class="mono">${esc(machine.states.map((s) => s.name).join(', '))}</td><td class="mono">${esc(machine.alphabet.join(', '))}</td><td class="mono">${esc(initials)}</td><td class="mono">${esc(accepting)}</td></tr></tbody></table>
<h2>Transition function δ</h2>
<table><thead><tr><th>From</th><th>Symbol</th><th>To</th></tr></thead><tbody>${machine.transitions.map((t) => `<tr><td class="mono">${esc(stateName(machine, t.source))}</td><td class="mono">${esc(t.symbol)}</td><td class="mono">${esc(stateName(machine, t.target))}</td></tr>`).join('') || '<tr><td colspan="3">No transitions</td></tr>'}</tbody></table>
<h2>Execution trace</h2>
<table><thead><tr><th>Step</th><th>Current state(s)</th><th>Input read</th><th>Next state(s)</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No computation steps were executed.</td></tr>'}</tbody></table>
${path}
<h2>Mathematical explanation</h2><ol>${explanation || `<li>${esc(result.reason)}</li>`}</ol>
<h2>Validation</h2>${issueRows}
<footer>Generated from the machine definition by the TOC LAB automata engine. Every trace row is computed from Q, Σ, δ, q0 and F above; no result is hardcoded.</footer>
</body></html>`;
}
