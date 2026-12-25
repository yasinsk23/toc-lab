import { useEffect, useState } from 'react';
import { GitBranch } from 'lucide-react';
import { EPSILON, type MachineType } from '../../types';
import { useAppStore } from '../../store/appStore';
import { useUiStore } from '../../store/uiStore';
import { pairKey } from '../../engine/automata';
import { uid } from '../../data/samples';
import { Modal } from '../../components/common/Modal';

export function AddTransitionDialog({ onCreated }: { onCreated: (key: string) => void }) {
  const dialog = useUiStore((s) => s.transitionDialog);
  const close = useUiStore((s) => s.closeTransitionDialog);
  const toast = useUiStore((s) => s.pushToast);
  const current = useAppStore((s) => s.currentProject);
  const updateCurrent = useAppStore((s) => s.updateCurrent);

  const machine = current?.kind === 'automaton' ? current.automaton : undefined;
  const type = (current?.machineType ?? 'dfa') as MachineType;
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [symbol, setSymbol] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!dialog.open || !machine) return;
    const first = dialog.sourceId ?? machine.states.find((s) => s.isInitial)?.id ?? machine.states[0]?.id ?? '';
    const second = dialog.targetId ?? machine.states.find((s) => s.id !== first)?.id ?? first;
    setSource(first);
    setTarget(second);
    setSymbol(machine.alphabet[0] ?? (type === 'enfa' ? EPSILON : ''));
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog.open, dialog.sourceId, dialog.targetId]);

  if (!machine) return null;
  const symbolOptions = [...machine.alphabet, ...(type === 'enfa' ? [EPSILON] : [])];

  const submit = () => {
    if (machine.states.length === 0) {
      setError('Add at least one state first.');
      return;
    }
    if (!source || !target) {
      setError('Choose both a source state and a destination state.');
      return;
    }
    if (!symbol) {
      setError('Choose an input symbol. Add symbols to the alphabet in the Inspector if needed.');
      return;
    }
    if (machine.transitions.some((t) => t.source === source && t.target === target && t.symbol === symbol)) {
      setError(`The transition ${nameOf(source)} --${symbol}--> ${nameOf(target)} already exists.`);
      return;
    }
    if (type === 'dfa') {
      const conflict = machine.transitions.find((t) => t.source === source && t.symbol === symbol);
      if (conflict) {
        setError(`A DFA is deterministic. δ(${nameOf(source)}, ${symbol}) is already defined as ${nameOf(conflict.target)}. Use NFA mode for several moves on the same symbol.`);
        return;
      }
    }
    updateCurrent((draft) => {
      draft.automaton?.transitions.push({ id: uid('t'), source, target, symbol });
    });
    onCreated(pairKey(source, target));
    toast(`Transition ${nameOf(source)} --${symbol}--> ${nameOf(target)} added.`, 'success');
    close();
  };

  const nameOf = (id: string) => machine.states.find((s) => s.id === id)?.name ?? id;
  const conflict = type === 'dfa' && symbol && source ? machine.transitions.find((t) => t.source === source && t.symbol === symbol && t.target !== target) : undefined;

  return (
    <Modal
      open={dialog.open}
      title={<><GitBranch size={15} color="var(--cyan)" /> Add transition</>}
      onClose={close}
      footer={
        <>
          <button className="btn btn-ghost" onClick={close}>Cancel</button>
          <button className="btn btn-primary" onClick={submit}><GitBranch size={14} /> Add transition</button>
        </>
      }
    >
      {machine.states.length === 0 ? (
        <div className="callout amber">This machine has no states yet. Close this dialog and add a state first.</div>
      ) : (
        <>
          <div className="two-col" style={{ gap: 10 }}>
            <div className="form-row">
              <label className="label" htmlFor="tr-source">From state</label>
              <select id="tr-source" className="field mono" value={source} onChange={(e) => { setSource(e.target.value); setError(''); }}>
                {machine.states.map((s) => <option key={s.id} value={s.id}>{s.name}{s.isInitial ? ' (initial)' : ''}{s.isAccepting ? ' (accepting)' : ''}</option>)}
              </select>
            </div>
            <div className="form-row">
              <label className="label" htmlFor="tr-target">To state</label>
              <select id="tr-target" className="field mono" value={target} onChange={(e) => { setTarget(e.target.value); setError(''); }}>
                {machine.states.map((s) => <option key={s.id} value={s.id}>{s.name}{s.isInitial ? ' (initial)' : ''}{s.isAccepting ? ' (accepting)' : ''}</option>)}
              </select>
            </div>
          </div>
          <div className="form-row">
            <label className="label" htmlFor="tr-symbol">Input symbol {type === 'enfa' ? '(ε allowed)' : ''}</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {symbolOptions.length === 0 ? <span className="small amber">The alphabet is empty. Add a symbol in the Inspector first.</span> : null}
              {symbolOptions.map((s) => (
                <button key={s} className={`btn btn-sm mono ${symbol === s ? 'btn-primary' : ''}`} onClick={() => { setSymbol(s); setError(''); }}>{s === EPSILON ? 'ε (epsilon)' : s}</button>
              ))}
            </div>
          </div>
          <div className="callout" style={{ fontSize: 12 }}>
            <span className="mono">{`${nameOf(source)} --${symbol || '?'}--> ${nameOf(target)}`}</span>
            <div style={{ marginTop: 3 }}>
              {type === 'dfa' ? 'DFA rule: each state has at most one transition for a given symbol.' : type === 'nfa' ? 'NFA rule: several transitions for the same state and symbol are allowed.' : 'ε-NFA rule: ε-transitions consume no input. ε-closures are applied automatically during simulation.'}
            </div>
          </div>
          {conflict || error ? (
            <div className="callout amber" style={{ marginTop: 9 }}>
              {error || `DFA conflict: δ(${nameOf(source)}, ${symbol}) is already ${nameOf(conflict!.target)}. Change the machine to NFA mode or choose another symbol or source.`}
            </div>
          ) : null}
          <div className="tiny dim" style={{ marginTop: 10 }}>Tip: you can also drag from a state’s right handle to another state’s left handle on the canvas. This dialog opens with both states selected.</div>
        </>
      )}
    </Modal>
  );
}
