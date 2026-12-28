import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  ExternalLink,
  GraduationCap,
} from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useUiStore } from '../store/uiStore';
import { Math as MathTex } from '../components/common/Math';
import { LEARNING_UNITS, findTopic } from '../learning/content';
import { LEARNING_PROGRESS_KEY, type LearningProgress } from '../learning/progress';
import { readRaw, writeRaw } from '../utils/browser';
import { TopicDemoView } from '../learning/TopicDemoView';

function loadProgress(): LearningProgress {
  const p = readRaw<LearningProgress>(LEARNING_PROGRESS_KEY, { completedTopics: [] });
  return { completedTopics: Array.isArray(p.completedTopics) ? p.completedTopics : [], lastTopic: p.lastTopic, lastOpenedAt: p.lastOpenedAt };
}

export function LearningCenterPage() {
  const setPage = useAppStore((s) => s.setPage);
  const learnFocus = useUiStore((s) => s.learnFocus);
  const setLearnFocus = useUiStore((s) => s.setLearnFocus);
  const [progress, setProgress] = useState<LearningProgress>(() => loadProgress());
  const [topicId, setTopicId] = useState<string>(() => (learnFocus && findTopic(learnFocus) ? learnFocus : loadProgress().lastTopic && findTopic(loadProgress().lastTopic!) ? loadProgress().lastTopic! : LEARNING_UNITS[0].topics[0].id));
  const [openUnits, setOpenUnits] = useState<Record<string, boolean>>(() => Object.fromEntries(LEARNING_UNITS.map((u) => [u.id, true])));

  useEffect(() => {
    if (learnFocus && findTopic(learnFocus)) {
      setTopicId(learnFocus);
      setLearnFocus(null);
    }
  }, [learnFocus, setLearnFocus]);

  const found = findTopic(topicId) ?? findTopic(LEARNING_UNITS[0].topics[0].id)!;
  const { unit, topic } = found;

  useEffect(() => {
    const next = { ...progress, lastTopic: topic.id, lastOpenedAt: Date.now() };
    writeRaw(LEARNING_PROGRESS_KEY, next);
    void 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic.id]);

  const save = (next: LearningProgress) => {
    setProgress(next);
    writeRaw(LEARNING_PROGRESS_KEY, next);
  };

  const completed = useMemo(() => new Set(progress.completedTopics), [progress.completedTopics]);
  const isDone = completed.has(topic.id);

  const toggleDone = () => {
    const nextSet = new Set(progress.completedTopics);
    if (nextSet.has(topic.id)) nextSet.delete(topic.id);
    else nextSet.add(topic.id);
    save({ ...progress, completedTopics: [...nextSet], lastTopic: topic.id, lastOpenedAt: Date.now() });
  };

  const openTopic = (id: string) => {
    setTopicId(id);
    save({ ...progress, lastTopic: id, lastOpenedAt: Date.now() });
  };

  const flat = LEARNING_UNITS.flatMap((u) => u.topics.map((t) => ({ unit: u, topic: t })));
  const currentIndex = flat.findIndex((x) => x.topic.id === topic.id);
  const prev = currentIndex > 0 ? flat[currentIndex - 1] : null;
  const next = currentIndex < flat.length - 1 ? flat[currentIndex + 1] : null;

  const startLab = () => {
    if (!topic.lab) return;
    if (topic.lab.proof && !topic.lab.page) return;
    setPage(topic.lab.page);
  };

  return (
    <div className="page-scroll">
      <div className="page-wrap">
        <div className="page-header">
          <div>
            <div className="page-eyebrow"><GraduationCap size={12} /> Learning Center</div>
            <h1 className="section-title">Theory of Computation, unit by unit</h1>
            <p className="section-sub">Seven units with definitions, worked examples, practice questions and live demos that run on the real engines.</p>
          </div>
          <div className="panel" style={{ padding: '10px 14px', minWidth: 220 }}>
            <div className="small muted" style={{ marginBottom: 5 }}>{completed.size} of {flat.length} topics completed</div>
            <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.round((completed.size / flat.length) * 100)}%` }} /></div>
          </div>
        </div>

        <div className="learn-layout">
          <aside aria-label="Course outline">
            {LEARNING_UNITS.map((u) => {
              const open = openUnits[u.id] !== false;
              const doneCount = u.topics.filter((t) => completed.has(t.id)).length;
              return (
                <div key={u.id} className="unit-card">
                  <button className="unit-head" onClick={() => setOpenUnits((s) => ({ ...s, [u.id]: !open }))} aria-expanded={open}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      {open ? <ChevronDown size={13} color="var(--dim)" /> : <ChevronRight size={13} color="var(--dim)" />}
                      <span><span className="unit-num">UNIT {u.number}</span><br />{u.title}</span>
                    </span>
                    <span className="tiny muted">{doneCount}/{u.topics.length}</span>
                  </button>
                  {open ? u.topics.map((t) => (
                    <button key={t.id} className={`topic-link ${t.id === topic.id ? 'active' : ''}`} onClick={() => openTopic(t.id)}>
                      <span className={`topic-check ${completed.has(t.id) ? 'done' : ''}`}>{completed.has(t.id) ? <Check size={9} strokeWidth={3} /> : null}</span>
                      <span style={{ flex: 1, textAlign: 'left' }}>{t.title}</span>
                    </button>
                  )) : null}
                </div>
              );
            })}
          </aside>

          <article className="panel lesson">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className="unit-badge">Unit {unit.number} · {unit.title}</span>
              {unit.explorer ? <span className="badge purple"><Compass size={11} /> Computability Explorer</span> : null}
              <div style={{ flex: 1 }} />
              {topic.lab ? <button className="btn btn-sm" onClick={startLab}><ExternalLink size={13} /> {topic.lab.label}</button> : null}
            </div>
            <h2>{topic.title}</h2>
            <p className="muted" style={{ marginBottom: 12 }}>{topic.summary}</p>
            <p>{topic.intro}</p>

            {topic.sections.map((sec, i) => (
              <section key={i}>
                <h3><BookOpen size={14} color="var(--cyan)" /> {sec.heading}</h3>
                {sec.body.map((p, j) => <p key={j}>{p}</p>)}
                {sec.math ? <MathTex block tex={sec.math} /> : null}
                {sec.bullets ? <ul>{sec.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul> : null}
              </section>
            ))}

            {topic.demo ? (
              <section>
                <h3><GraduationCap size={14} color="var(--accent)" /> Live demo</h3>
                <div className="panel" style={{ padding: 12, background: 'color-mix(in srgb, var(--text) 6%, transparent)' }}>
                  <TopicDemoView demo={topic.demo} />
                </div>
              </section>
            ) : null}

            {unit.explorer && (topic.id === 'u7-halting' || topic.id === 'u7-pcp' || topic.id === 'u7-reductions') ? (
              <section>
                <h3><Compass size={14} color="var(--accent)" /> Computability Explorer</h3>
                <div className="panel" style={{ padding: 12, background: 'color-mix(in srgb, var(--text) 6%, transparent)' }}>
                  {topic.id === 'u7-halting' ? (
                    <TopicDemoView demo={{ kind: 'halting' }} />
                  ) : topic.id === 'u7-pcp' ? (
                    <TopicDemoView demo={{ kind: 'pcp' }} />
                  ) : (
                    <div className="small muted" style={{ lineHeight: 1.7 }}>
                      Decidable questions about finite automata can be answered by algorithms. Try them in the Conversion Lab: subset construction decides NFA equivalence with a DFA, and minimization gives a canonical DFA for equality testing.
                      <div style={{ marginTop: 10 }}><button className="btn btn-sm btn-primary" onClick={() => setPage('conversions')}>Open Conversion Lab <ArrowRight size={13} /></button></div>
                    </div>
                  )}
                </div>
              </section>
            ) : null}

            <section>
              <h3>Worked examples</h3>
              {topic.examples.map((ex, i) => (
                <div key={i} className="exercise" style={{ marginBottom: 8 }}>
                  <div className="strong small" style={{ marginBottom: 4 }}>{ex.title}</div>
                  <div className="small" style={{ color: 'var(--muted)', lineHeight: 1.65 }}>{ex.body}</div>
                </div>
              ))}
            </section>

            <section>
              <h3>Practice</h3>
              {topic.practice.map((p, i) => (
                <details key={i} className="exercise">
                  <summary>{p.question}</summary>
                  <p>{p.answer}</p>
                </details>
              ))}
            </section>

            <div className="hr" />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn" onClick={() => prev && openTopic(prev.topic.id)} disabled={!prev}><ArrowLeft size={14} /> Previous</button>
              <button className="btn" onClick={() => next && openTopic(next.topic.id)} disabled={!next}>Next topic <ArrowRight size={14} /></button>
              <div style={{ flex: 1 }} />
              <button className={`btn ${isDone ? 'btn-ghost' : 'btn-primary'}`} onClick={toggleDone}>
                <Check size={14} /> {isDone ? 'Completed — click to undo' : 'Mark topic as complete'}
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
