import { BookOpen, Keyboard, MousePointer2, ShieldCheck, Sparkles } from 'lucide-react';
import { Modal } from './Modal';
import { Math } from './Math';
import { useUiStore } from '../../store/uiStore';

const SHORTCUTS: [string, string][] = [
  ['Ctrl + S', 'Save the current project'],
  ['Ctrl + Z', 'Undo the last machine edit'],
  ['Ctrl + Shift + Z / Ctrl + Y', 'Redo'],
  ['Delete / Backspace', 'Delete the selected states or transitions'],
  ['F', 'Fit the machine to the canvas'],
  ['Esc', 'Clear the selection or close a dialog'],
  ['Enter (input field)', 'Run the simulation'],
  ['Shift + click / Shift + drag', 'Select several states or drag a selection box'],
  ['Mouse wheel / trackpad', 'Zoom the canvas'],
  ['Drag empty canvas', 'Pan the canvas'],
];

export function HelpModal() {
  const open = useUiStore((s) => s.helpOpen);
  const setOpen = useUiStore((s) => s.setHelpOpen);
  return (
    <Modal open={open} title={<><BookOpen size={16} color="var(--cyan)" /> TOC LAB — Help & quick reference</>} onClose={() => setOpen(false)} wide>
      <div className="two-col" style={{ alignItems: 'start' }}>
        <div>
          <h4 style={{ margin: '0 0 8px', fontSize: 13 }}><MousePointer2 size={14} style={{ verticalAlign: -2, marginRight: 5 }} color="var(--cyan)" /> Build an automaton</h4>
          <ol className="lesson-list" style={{ paddingLeft: 18, margin: '0 0 14px', color: 'var(--muted)', lineHeight: 1.7, fontSize: 12.5 }}>
            <li><strong>Add states</strong> from the library (drag “State” onto the canvas) or with <em>Add state</em>. The first state becomes initial automatically.</li>
            <li><strong>Rename states</strong>, mark them <em>initial</em> or <em>accepting</em>, and edit the alphabet in the Inspector.</li>
            <li><strong>Add transitions</strong> with <em>Add transition</em>, or drag from a state’s right handle to another state. Choose the symbol in the dialog.</li>
            <li><strong>Validate</strong> in the Inspector. Errors block simulation; an incomplete DFA is reported as <em>INCOMPLETE AUTOMATON</em>, never as rejected.</li>
            <li><strong>Simulate</strong> in the console: enter a string and press Run, then use the transport controls to inspect each step.</li>
            <li><strong>Explain</strong> the result in Proof Studio, and download an execution report if needed.</li>
          </ol>
          <div className="callout purple" style={{ marginBottom: 14 }}>
            <Sparkles size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
            Proof Studio derives every trace row, explanation line and verdict from the current machine. Nothing is hardcoded or faked.
          </div>
          <h4 style={{ margin: '0 0 8px', fontSize: 13 }}><ShieldCheck size={14} style={{ verticalAlign: -2, marginRight: 5 }} color="var(--green)" /> Formal models</h4>
          <Math block tex="M = (Q,\ \Sigma,\ \delta,\ q_0,\ F)" />
          <div className="small muted" style={{ marginTop: -4 }}>
            DFA: δ : Q × Σ → Q. NFA: δ : Q × Σ → 2<sup>Q</sup>. ε-NFA: δ : Q × (Σ ∪ {'{ε}'}) → 2<sup>Q</sup>. The empty string is written ε and the empty language ∅.
          </div>
        </div>
        <div>
          <h4 style={{ margin: '0 0 8px', fontSize: 13 }}><Keyboard size={14} style={{ verticalAlign: -2, marginRight: 5 }} color="var(--cyan)" /> Keyboard shortcuts</h4>
          <div className="table-wrap" style={{ marginBottom: 14 }}>
            <table className="data">
              <tbody>
                {SHORTCUTS.map(([key, action]) => (
                  <tr key={key}><td style={{ whiteSpace: 'nowrap' }}><kbd>{key}</kbd></td><td>{action}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <h4 style={{ margin: '0 0 8px', fontSize: 13 }}>Good to know</h4>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--muted)', lineHeight: 1.7, fontSize: 12.5 }}>
            <li><strong>Saved locally.</strong> Projects use IndexedDB in this browser. Settings and learning progress use LocalStorage. No account is needed.</li>
            <li><strong>Autosave.</strong> Edits are saved after a short pause. Ctrl+S saves immediately. The indicator in the top bar shows the state.</li>
            <li><strong>Import safety.</strong> Imported JSON is validated with a strict schema and never executed as code.</li>
            <li><strong>Challenges.</strong> Solutions are checked by simulating the required inputs and checking structural rules, not by comparing diagrams.</li>
            <li><strong>Limits.</strong> NFA simulation tracks sets of states. PDA simulation is bounded in steps and configurations. Turing machines halt at their configured step limit.</li>
            <li><strong>Computability Explorer</strong> lives inside the Learning Center. The platform explains undecidable problems; it does not claim to solve them.</li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
