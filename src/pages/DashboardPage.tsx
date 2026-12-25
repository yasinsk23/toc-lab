import {
  ArrowLeftRight,
  ArrowRight,
  Binary,
  BookOpen,
  CheckCircle2,
  CircleDot,
  Cpu,
  FolderOpen,
  GraduationCap,
  ListTree,
  Plus,
  Regex,
  Sparkles,
  Trophy,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { PageId, Project } from '../types';
import { useAppStore } from '../store/appStore';
import { useUiStore } from '../store/uiStore';
import { readRaw } from '../utils/browser';
import { CHALLENGE_PROGRESS_KEY, LEARNING_PROGRESS_KEY, type ChallengeProgress, type LearningProgress } from '../learning/progress';
import { LEARNING_UNITS, totalTopics } from '../learning/content';
import { MACHINE_LABELS } from '../data/samples';

const CHALLENGE_COUNT = 8;

function projectTarget(p: Project): PageId {
  return p.kind === 'automaton' ? 'designer' : p.kind === 'pda' ? 'pda' : 'turing';
}

function projectTone(p: Project): 'purple' | 'green' | '' {
  return p.kind === 'pda' ? 'purple' : p.kind === 'tm' ? 'green' : '';
}

export function DashboardPage() {
  const projects = useAppStore((s) => s.projects);
  const setPage = useAppStore((s) => s.setPage);
  const createAutomatonProject = useAppStore((s) => s.createAutomatonProject);
  const createProject = useAppStore((s) => s.createProject);
  const openProject = useAppStore((s) => s.openProject);
  const current = useAppStore((s) => s.currentProject);

  const learning = readRaw<LearningProgress>(LEARNING_PROGRESS_KEY, { completedTopics: [] });
  const completed = learning.completedTopics?.length ?? 0;
  const topics = totalTopics();
  const learnPct = Math.round((completed / Math.max(1, topics)) * 100);
  const challengeProgress = readRaw<ChallengeProgress>(CHALLENGE_PROGRESS_KEY, {});
  const challengesPassed = Object.values(challengeProgress).filter((c) => c.passed).length;
  const recent = projects.slice(0, 4);

  const open = async (p: Project) => {
    const ok = await openProject(p.id);
    if (ok) setPage(projectTarget(p));
  };

  const newMachine = async (type: 'dfa' | 'nfa' | 'enfa') => {
    await createAutomatonProject(type, 'blank');
    setPage('designer');
  };

  const newPda = async () => {
    await createProject({ kind: 'pda', machineType: 'pda', name: 'Untitled PDA', description: 'A new pushdown automaton project.' });
    setPage('pda');
  };

  const continueLearning = () => {
    if (learning.lastTopic) useUiStore.getState().setLearnFocus(learning.lastTopic);
    setPage('learn');
  };

  const machines: { label: string; hint: string; icon: LucideIcon; action: () => void }[] = [
    { label: 'DFA', hint: 'One path per input. Best place to start.', icon: CircleDot, action: () => void newMachine('dfa') },
    { label: 'NFA', hint: 'Several possible paths at once.', icon: Workflow, action: () => void newMachine('nfa') },
    { label: 'ε-NFA', hint: 'An NFA with empty-string moves.', icon: Sparkles, action: () => void newMachine('enfa') },
    { label: 'PDA', hint: 'Adds a stack to track memory.', icon: Binary, action: () => void newPda() },
  ];

  const coreTools: { title: string; desc: string; icon: LucideIcon; action: () => void }[] = [
    { title: 'Automata Designer', desc: 'Draw a machine on the canvas and run it step by step.', icon: Workflow, action: () => setPage('designer') },
    { title: 'Proof Studio', desc: 'Read a plain-language explanation of the current run.', icon: Sparkles, action: () => setPage('proof') },
    { title: 'Learning Center', desc: 'Short lessons with worked examples and live demos.', icon: GraduationCap, action: () => setPage('learn') },
    { title: 'Challenges', desc: 'Practice tasks checked by real simulation.', icon: Trophy, action: () => setPage('challenges') },
  ];

  const labs: { title: string; desc: string; icon: LucideIcon; action: () => void }[] = [
    { title: 'Conversion Lab', desc: 'NFA → DFA, ε-NFA → NFA, minimization and DFA → regex.', icon: ArrowLeftRight, action: () => setPage('conversions') },
    { title: 'Regular Expressions', desc: 'Parse a regex and build its Thompson ε-NFA.', icon: Regex, action: () => setPage('regex') },
    { title: 'Grammar Lab', desc: 'Derivations, parse trees, ambiguity, simplification and CNF.', icon: ListTree, action: () => setPage('grammar') },
    { title: 'Pushdown Automata Lab', desc: 'Run a PDA and watch the stack change step by step.', icon: Binary, action: () => setPage('pda') },
    { title: 'Turing Machine Lab', desc: 'Run a Turing machine and follow the tape head.', icon: Cpu, action: () => setPage('turing') },
  ];

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <section className="dash-hero">
          <div className="page-eyebrow"><Sparkles size={12} /> Theory of Computation workspace</div>
          <h1>Build machines. Run them. <em>Prove the result.</em></h1>
          <p>
            Design automata, simulate them step by step, and see exactly why a string is accepted or rejected. Everything is stored locally in your browser.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary btn-lg" onClick={() => void newMachine('dfa')}><Plus size={16} /> New DFA</button>
            <button className="btn btn-lg" onClick={continueLearning}><BookOpen size={15} /> {learning.lastTopic ? 'Continue learning' : 'Start learning'}</button>
          </div>
          <div className="hero-meta">
            <span><b>{projects.length}</b> local projects</span>
            <span><b>{completed} / {topics}</b> topics completed</span>
            <span><b>{challengesPassed} / {CHALLENGE_COUNT}</b> challenges passed</span>
          </div>
        </section>

        <section className="dash-section">
          <div className="section-head">
            <h2 className="section-title">Start a new machine</h2>
            <p className="section-sub">Pick a model to open a blank canvas.</p>
          </div>
          <div className="start-grid">
            {machines.map((m) => (
              <button key={m.label} className="start-card" onClick={m.action}>
                <span className="start-icon"><m.icon size={17} /></span>
                <span className="start-text">
                  <strong>{m.label}</strong>
                  <small>{m.hint}</small>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="dash-section">
          <div className="section-head">
            <h2 className="section-title">Explore the workspace</h2>
            <p className="section-sub">Four main tools, plus focused labs for specific topics.</p>
          </div>
          <div className="tool-grid">
            {coreTools.map((t) => (
              <button key={t.title} className="tool-card" onClick={t.action}>
                <span className="tool-icon"><t.icon size={17} /></span>
                <span className="tool-body">
                  <strong>{t.title}</strong>
                  <p>{t.desc}</p>
                </span>
                <ArrowRight size={14} className="tool-arrow" />
              </button>
            ))}
          </div>
          <div className="panel lab-list">
            {labs.map((l) => (
              <button key={l.title} className="lab-row" onClick={l.action}>
                <span className="lab-icon"><l.icon size={15} /></span>
                <span className="lab-text">
                  <strong>{l.title}</strong>
                  <small>{l.desc}</small>
                </span>
                <ArrowRight size={14} className="tool-arrow" />
              </button>
            ))}
          </div>
        </section>

        <div className="dash-grid">
          <div className="panel">
            <div className="panel-head">
              <h3 className="panel-title"><FolderOpen size={14} color="var(--cyan)" /> Recent projects</h3>
              <div style={{ flex: 1 }} />
              <button className="btn btn-sm btn-ghost" onClick={() => setPage('projects')}>View all <ArrowRight size={13} /></button>
            </div>
            <div className="panel-body" style={{ padding: 8 }}>
              {recent.length === 0 ? (
                <div className="table-empty">No projects yet. Pick a machine above to get started.</div>
              ) : recent.map((p) => (
                <div key={p.id} className="project-row" role="button" tabIndex={0} onClick={() => void open(p)} onKeyDown={(e) => { if (e.key === 'Enter') void open(p); }}>
                  <div className={`project-glyph ${projectTone(p)}`}>
                    {p.kind === 'pda' ? <Binary size={16} /> : p.kind === 'tm' ? <Cpu size={16} /> : p.machineType === 'dfa' ? <CircleDot size={16} /> : <Workflow size={16} />}
                  </div>
                  <div className="project-meta">
                    <div className="name">{p.name}</div>
                    <div className="sub">{MACHINE_LABELS[p.machineType] ?? 'Machine'} · {new Date(p.updatedAt).toLocaleDateString()}</div>
                  </div>
                  <span className="badge blue">{p.kind === 'automaton' ? (p.machineType === 'enfa' ? 'ε-NFA' : p.machineType.toUpperCase()) : p.kind.toUpperCase()}</span>
                  {current?.id === p.id ? <span className="badge green">open</span> : null}
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-head"><h3 className="panel-title"><GraduationCap size={14} color="var(--green)" /> Your progress</h3></div>
            <div className="panel-body">
              <div className="small muted" style={{ marginBottom: 6 }}>{completed} of {topics} topics completed ({learnPct}%)</div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${learnPct}%` }} /></div>
              <div className="continue-card">
                {learning.lastTopic ? (
                  <>
                    <div className="tiny dim" style={{ marginBottom: 4 }}>LAST OPENED TOPIC</div>
                    <div className="small strong" style={{ marginBottom: 8 }}>{learning.lastTopic.replace(/-/g, ' ')}</div>
                  </>
                ) : (
                  <div className="small muted" style={{ marginBottom: 8 }}>Start with alphabets and strings, then move up to Turing machines.</div>
                )}
                <button className="btn btn-sm btn-primary" onClick={continueLearning}>
                  {learning.lastTopic ? 'Continue learning' : 'Open the Learning Center'} <ArrowRight size={13} />
                </button>
              </div>
              <div className="dash-note">
                <CheckCircle2 size={13} />
                <span>A word outside the alphabet is <strong className="amber">INVALID INPUT</strong>; a missing DFA edge is <strong className="amber">INCOMPLETE AUTOMATON</strong>. Results come straight from the simulation engine.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
