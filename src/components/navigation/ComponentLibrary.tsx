import type { ReactNode } from 'react';
import {
  ArrowLeftRight,
  Binary,
  BookOpen,
  Braces,
  CheckCircle2,
  Circle,
  CircleDot,
  FileCode2,
  GitBranch,
  GraduationCap,
  Layers,
  ListTree,
  Minimize2,
  Network,
  Play,
  Plus,
  Regex,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
  Workflow,
} from 'lucide-react';
import type { ConversionId, MachineType, PageId } from '../../types';
import { useAppStore } from '../../store/appStore';
import { useUiStore } from '../../store/uiStore';
import { useSimulationStore } from '../../store/simulationStore';
import { validateAutomaton } from '../../engine/automata';
import {
  blankAutomaton,
  sampleContains11,
  sampleEnfaEndsWithA,
  sampleEndsWith1,
  sampleMinimizeMe,
  starterAutomaton,
} from '../../data/samples';

interface LibItem {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  draggable?: boolean;
  title?: string;
}

function Category({ title, icon, items, hint }: { title: string; icon: ReactNode; items: LibItem[]; hint?: string }) {
  return (
    <div className="lib-category">
      <div className="lib-cat-title">{icon}{title}</div>
      {hint ? <div className="lib-hint">{hint}</div> : null}
      {items.map((item) => (
        <button
          key={item.label}
          className="lib-item"
          onClick={item.onClick}
          title={item.title}
          draggable={item.draggable}
          onDragStart={(e) => {
            if (!item.draggable) return;
            e.dataTransfer.setData('application/toclab-node', 'state');
            e.dataTransfer.effectAllowed = 'copy';
          }}
        >
          <span className="li-icon">{item.icon}</span>
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
}

export function ComponentLibrary() {
  const setPage = useAppStore((s) => s.setPage);
  const current = useAppStore((s) => s.currentProject);
  const updateCurrent = useAppStore((s) => s.updateCurrent);
  const replaceAutomaton = useAppStore((s) => s.replaceAutomaton);
  const pushToast = useUiStore((s) => s.pushToast);
  const setLibraryOpen = useUiStore((s) => s.setLibraryOpen);
  const openTransitionDialog = useUiStore((s) => s.openTransitionDialog);
  const setConversionTab = useUiStore((s) => s.setConversionTab);
  const runSimulation = useSimulationStore((s) => s.run);

  const hasAutomaton = !!current && current.kind === 'automaton' && !!current.automaton;
  const needMachine = () => {
    if (!hasAutomaton) {
      pushToast('Create or open an automaton project first. Use “New DFA” on the Dashboard or pick a template here.', 'info');
      return false;
    }
    return true;
  };
  const setType = (type: MachineType) => {
    if (!needMachine()) return;
    updateCurrent((draft) => { draft.machineType = type; });
    pushToast(`Machine type set to ${type === 'dfa' ? 'DFA' : type === 'nfa' ? 'NFA' : 'ε-NFA'}. Existing transitions were not changed.`, 'info');
  };
  const loadTemplate = (type: MachineType, template: 'sample' | 'blank', name: string) => {
    if (!hasAutomaton) {
      void useAppStore.getState().createAutomatonProject(type, template, name).then(() => useAppStore.getState().setPage('designer'));
      return;
    }
    replaceAutomaton(type, template === 'blank' ? blankAutomaton(type) : starterAutomaton(type), { name: current?.sample ? name : (template === 'blank' ? `Untitled ${type === 'dfa' ? 'DFA' : type === 'nfa' ? 'NFA' : 'ε-NFA'}` : current?.name), description: template === 'blank' ? 'A new automaton project.' : current?.description });
    pushToast(`${name} loaded into the workspace. Undo (Ctrl+Z) restores the previous machine.`, 'success');
  };
  const go = (page: PageId) => setPage(page);
  const convert = (tab: ConversionId) => {
    setConversionTab(tab);
    setPage('conversions');
  };
  const validateNow = () => {
    if (!needMachine()) return;
    const project = current!;
    const type: MachineType = project.machineType === 'nfa' || project.machineType === 'enfa' ? project.machineType : 'dfa';
    const issues = validateAutomaton(project.automaton!, type);
    const errors = issues.filter((i) => i.severity === 'error').length;
    const warnings = issues.filter((i) => i.severity === 'warning').length;
    if (errors === 0 && warnings === 0) pushToast(`Valid ${type === 'enfa' ? 'ε-NFA' : type.toUpperCase()}: no errors and no warnings.`, 'success');
    else pushToast(`Validation found ${errors} error${errors === 1 ? '' : 's'} and ${warnings} warning${warnings === 1 ? '' : 's'}. Open the Inspector or the Validation tab of the console for details.`, errors > 0 ? 'error' : 'info');
  };
  const simulateNow = () => {
    if (!needMachine()) return;
    const project = current!;
    runSimulation(project.automaton!, project.machineType as MachineType, project.id);
    const result = useSimulationStore.getState().result;
    if (result) pushToast(`${result.verdict}: ${result.reason}`, result.accepted ? 'success' : result.verdict === 'REJECTED' ? 'info' : 'error');
  };

  return (
    <aside className="component-library" aria-label="Component library">
      <div className="library-head">
        <div className="panel-title"><Layers size={14} color="var(--cyan)" /> Component Library</div>
        <button className="icon-btn sm" onClick={() => setLibraryOpen(false)} title="Hide library" aria-label="Hide library"><X size={14} /></button>
      </div>
      <div className="library-scroll">
        <Category
          title="Finite Automata"
          icon={<Circle size={11} />}
          hint="Drag State onto the canvas. Select a state, then drag from its right handle to another state to connect."
          items={[
            { label: 'State', icon: <Plus size={13} />, draggable: true, title: 'Drag onto the canvas to create a state' },
            { label: 'Transition', icon: <GitBranch size={13} />, onClick: () => { if (needMachine()) openTransitionDialog(); else needMachine(); } },
            { label: 'DFA mode', icon: <CircleDot size={13} />, onClick: () => setType('dfa'), title: 'Deterministic: no ε, one move per state and symbol' },
            { label: 'NFA mode', icon: <Network size={13} />, onClick: () => setType('nfa'), title: 'Nondeterministic: several moves per state and symbol' },
            { label: 'ε-NFA mode', icon: <Sparkles size={13} />, onClick: () => setType('enfa'), title: 'Nondeterministic with ε-transitions' },
            { label: 'Blank DFA', icon: <FileCode2 size={13} />, onClick: () => loadTemplate('dfa', 'blank', 'Untitled DFA') },
            { label: 'Blank NFA', icon: <FileCode2 size={13} />, onClick: () => loadTemplate('nfa', 'blank', 'Untitled NFA') },
            { label: 'Blank ε-NFA', icon: <FileCode2 size={13} />, onClick: () => loadTemplate('enfa', 'blank', 'Untitled ε-NFA') },
          ]}
        />
        <Category
          title="Templates"
          icon={<Sparkles size={11} />}
          items={[
            { label: 'DFA · ends with 1', icon: <CircleDot size={13} />, onClick: () => { if (!hasAutomaton) { void useAppStore.getState().createProject({ kind: 'automaton', machineType: 'dfa', name: 'DFA · Binary strings ending in 1', automaton: sampleEndsWith1() }).then(() => useAppStore.getState().setPage('designer')); } else replaceAutomaton('dfa', sampleEndsWith1(), { name: current?.sample ? 'DFA · Binary strings ending in 1' : current?.name }); } },
            { label: 'NFA · contains ab', icon: <Network size={13} />, onClick: () => { if (!hasAutomaton) { void useAppStore.getState().createProject({ kind: 'automaton', machineType: 'nfa', name: 'NFA · Strings containing ab', automaton: starterAutomaton('nfa') }).then(() => useAppStore.getState().setPage('designer')); } else replaceAutomaton('nfa', starterAutomaton('nfa'), { name: current?.sample ? 'NFA · Strings containing ab' : current?.name }); } },
            { label: 'ε-NFA · ends with a', icon: <Sparkles size={13} />, onClick: () => { if (!hasAutomaton) { void useAppStore.getState().createProject({ kind: 'automaton', machineType: 'enfa', name: 'ε-NFA · Strings ending in a', automaton: sampleEnfaEndsWithA() }).then(() => useAppStore.getState().setPage('designer')); } else replaceAutomaton('enfa', sampleEnfaEndsWithA(), { name: current?.sample ? 'ε-NFA · Strings ending in a' : current?.name }); } },
            { label: 'DFA · contains 11', icon: <CircleDot size={13} />, onClick: () => { if (needMachine()) replaceAutomaton('dfa', sampleContains11(), { name: current?.sample ? 'DFA · Strings containing 11' : current?.name }); } },
            { label: 'DFA · minimizable', icon: <Minimize2 size={13} />, onClick: () => { if (needMachine()) replaceAutomaton('dfa', sampleMinimizeMe(), { name: current?.sample ? 'DFA · Minimization example' : current?.name }); } },
          ]}
        />
        <Category
          title="Conversion Tools"
          icon={<ArrowLeftRight size={11} />}
          items={[
            { label: 'NFA → DFA', icon: <Workflow size={13} />, onClick: () => convert('nfa-to-dfa') },
            { label: 'ε-NFA → NFA', icon: <Workflow size={13} />, onClick: () => convert('enfa-to-nfa') },
            { label: 'ε-NFA → DFA', icon: <Workflow size={13} />, onClick: () => convert('enfa-to-dfa') },
            { label: 'Minimize DFA', icon: <Minimize2 size={13} />, onClick: () => convert('minimize') },
            { label: 'DFA → Regex', icon: <Regex size={13} />, onClick: () => convert('dfa-to-regex') },
            { label: 'Regex → NFA', icon: <Braces size={13} />, onClick: () => convert('regex-to-nfa') },
          ]}
        />
        <Category
          title="Formal Languages"
          icon={<Regex size={11} />}
          items={[
            { label: 'Regular Expressions', icon: <Regex size={13} />, onClick: () => go('regex') },
            { label: 'Pumping Lemma guide', icon: <BookOpen size={13} />, onClick: () => go('learn') },
          ]}
        />
        <Category
          title="Grammars"
          icon={<ListTree size={11} />}
          items={[
            { label: 'CFG Lab', icon: <ListTree size={13} />, onClick: () => go('grammar') },
            { label: 'Parse Tree Visualizer', icon: <ListTree size={13} />, onClick: () => go('grammar') },
            { label: 'CNF Converter', icon: <Wand2 size={13} />, onClick: () => go('grammar') },
          ]}
        />
        <Category
          title="Pushdown Automata"
          icon={<Binary size={11} />}
          items={[{ label: 'PDA Lab', icon: <Binary size={13} />, onClick: () => go('pda') }]}
        />
        <Category
          title="Turing Machines"
          icon={<GraduationCap size={11} />}
          items={[{ label: 'Turing Machine Lab', icon: <GraduationCap size={13} />, onClick: () => go('turing') }]}
        />
        <Category
          title="Simulation Tools"
          icon={<Play size={11} />}
          items={[
            { label: 'Validate machine', icon: <ShieldCheck size={13} />, onClick: validateNow },
            { label: 'Run on current input', icon: <Play size={13} />, onClick: simulateNow },
            { label: 'Open Proof Studio', icon: <CheckCircle2 size={13} />, onClick: () => { if (needMachine()) go('proof'); } },
          ]}
        />
        <div className="lib-hint" style={{ marginTop: 12, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
          Every library tool runs a real algorithm on your machine. Nothing is a static demo.
        </div>
      </div>
    </aside>
  );
}
