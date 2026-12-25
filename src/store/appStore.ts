import { create } from 'zustand';
import type { Automaton, MachineType, PDA, PageId, Project, TuringMachine } from '../types';
import { dbDeleteProject, dbGetAllProjects, dbGetProject, dbPutProject } from '../projects/db';
import {
  blankAutomaton,
  makeProject,
  parseImportedProject,
  seedProjects,
  starterAutomaton,
  uid,
} from '../data/samples';
import { useSimulationStore } from './simulationStore';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
}

interface AppState {
  page: PageId;
  projects: Project[];
  currentProject: Project | null;
  isDirty: boolean;
  libraryReady: boolean;
  past: Project[];
  future: Project[];
  setPage: (page: PageId) => void;
  loadLibrary: () => Promise<void>;
  createProject: (input: {
    kind: Project['kind'];
    machineType: Project['machineType'];
    name?: string;
    description?: string;
    automaton?: Automaton;
    pda?: PDA;
    tm?: TuringMachine;
  }) => Promise<Project>;
  createAutomatonProject: (type: MachineType, variant: 'sample' | 'blank', name?: string) => Promise<Project>;
  openProject: (id: string) => Promise<boolean>;
  saveCurrent: () => Promise<void>;
  updateCurrent: (updater: (draft: Project) => void, opts?: { history?: boolean }) => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
  deleteProject: (id: string) => Promise<void>;
  duplicateProject: (id: string) => Promise<Project | undefined>;
  renameProject: (id: string, name: string) => Promise<void>;
  importProjectJSON: (text: string) => Promise<Project>;
  exportCurrentJSON: () => string | null;
  closeProject: () => void;
  replaceAutomaton: (type: MachineType, template: Automaton, opts?: { name?: string; description?: string }) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  page: 'dashboard',
  projects: [],
  currentProject: null,
  isDirty: false,
  libraryReady: false,
  past: [],
  future: [],

  setPage: (page) => set({ page }),

  loadLibrary: async () => {
    if (get().libraryReady) return;
    let projects: Project[] = [];
    try {
      projects = await dbGetAllProjects();
      if (projects.length === 0) {
        projects = seedProjects();
        for (const p of projects) await dbPutProject(p);
      }
    } catch (error) {
      console.error('Could not open IndexedDB. Falling back to in-memory projects.', error);
      projects = seedProjects();
    }
    set({ projects: sortProjects(projects), libraryReady: true });
  },

  createProject: async (input) => {
    if (get().isDirty) await get().saveCurrent().catch(() => undefined);
    const project = makeProject({
      name: input.name ?? 'Untitled machine',
      description: input.description ?? '',
      kind: input.kind,
      machineType: input.machineType,
      automaton: input.automaton,
      pda: input.pda,
      tm: input.tm,
    });
    project.lastOpenedAt = Date.now();
    try {
      await dbPutProject(project);
    } catch (error) {
      console.error('Project save failed', error);
    }
    useSimulationStore.getState().clearResult();
    set((s) => ({
      currentProject: project,
      projects: sortProjects([project, ...s.projects.filter((p) => p.id !== project.id)]),
      isDirty: false,
      past: [],
      future: [],
    }));
    return project;
  },

  createAutomatonProject: async (type, variant, name) => {
    const automaton = variant === 'blank' ? blankAutomaton(type) : starterAutomaton(type);
    const labels: Record<MachineType, string> = { dfa: 'DFA', nfa: 'NFA', enfa: 'ε-NFA' };
    const defaultName = variant === 'blank' ? `Untitled ${labels[type]}` : `New ${labels[type]} from sample`;
    return get().createProject({
      kind: 'automaton',
      machineType: type,
      name: name ?? defaultName,
      description: variant === 'blank' ? 'A new automaton project.' : 'Starter sample — edit or replace it.',
      automaton,
    });
  },

  openProject: async (id) => {
    if (get().isDirty) await get().saveCurrent().catch(() => undefined);
    let project = get().projects.find((p) => p.id === id);
    try {
      project = (await dbGetProject(id)) ?? project;
    } catch (error) {
      console.error('Could not read project from IndexedDB', error);
    }
    if (!project) return false;
    const opened: Project = { ...clone(project), lastOpenedAt: Date.now() };
    try {
      await dbPutProject(opened);
    } catch {
      // Keep working in memory.
    }
    useSimulationStore.getState().clearResult();
    set((s) => ({
      currentProject: opened,
      projects: sortProjects([opened, ...s.projects.filter((p) => p.id !== opened.id)]),
      isDirty: false,
      past: [],
      future: [],
    }));
    return true;
  },

  saveCurrent: async () => {
    const current = get().currentProject;
    if (!current) return;
    try {
      await dbPutProject(current);
    } catch (error) {
      console.error('Project save failed', error);
      throw error;
    }
    set((s) => ({
      projects: sortProjects(s.projects.some((p) => p.id === current.id) ? s.projects.map((p) => (p.id === current.id ? current : p)) : [current, ...s.projects]),
      isDirty: false,
    }));
  },

  updateCurrent: (updater, opts) => {
    const { currentProject, past } = get();
    if (!currentProject) return;
    const useHistory = opts?.history !== false;
    const draft = clone(currentProject);
    updater(draft);
    draft.updatedAt = Date.now();
    const nextPast = useHistory ? [...past, clone(currentProject)].slice(-60) : past;
    useSimulationStore.getState().clearResult();
    set({ currentProject: draft, isDirty: true, past: nextPast, future: [] });
  },

  checkpoint: () => {
    const { currentProject, past, future } = get();
    if (!currentProject) return;
    set({ past: [...past, clone(currentProject)].slice(-60), future: [] });
    void future;
  },

  undo: () => {
    const { past, future, currentProject } = get();
    if (!currentProject || past.length === 0) return;
    const previous = past[past.length - 1];
    useSimulationStore.getState().clearResult();
    set({
      currentProject: clone(previous),
      past: past.slice(0, -1),
      future: [clone(currentProject), ...future].slice(0, 60),
      isDirty: true,
    });
  },

  redo: () => {
    const { past, future, currentProject } = get();
    if (!currentProject || future.length === 0) return;
    const next = future[0];
    useSimulationStore.getState().clearResult();
    set({
      currentProject: clone(next),
      future: future.slice(1),
      past: [...past, clone(currentProject)].slice(-60),
      isDirty: true,
    });
  },

  deleteProject: async (id) => {
    try {
      await dbDeleteProject(id);
    } catch (error) {
      console.error('Project delete failed', error);
    }
    const isCurrent = get().currentProject?.id === id;
    if (isCurrent) useSimulationStore.getState().clearResult();
    set((s) => ({
      projects: s.projects.filter((p) => p.id !== id),
      currentProject: isCurrent ? null : s.currentProject,
      past: isCurrent ? [] : s.past,
      future: isCurrent ? [] : s.future,
      isDirty: isCurrent ? false : s.isDirty,
    }));
  },

  duplicateProject: async (id) => {
    const source = get().projects.find((p) => p.id === id);
    if (!source) return undefined;
    const now = Date.now();
    const copy: Project = {
      ...clone(source),
      id: uid('proj'),
      name: `${source.name} (copy)`,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      sample: false,
    };
    try {
      await dbPutProject(copy);
    } catch (error) {
      console.error('Project duplicate failed', error);
    }
    set((s) => ({ projects: sortProjects([copy, ...s.projects]) }));
    return copy;
  },

  renameProject: async (id, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const now = Date.now();
    const update = (p: Project): Project => (p.id === id ? { ...p, name: trimmed, updatedAt: now } : p);
    const current = get().currentProject;
    const nextCurrent = current && current.id === id ? update(current) : current;
    const nextProjects = sortProjects(get().projects.map(update));
    const saved = nextProjects.find((p) => p.id === id);
    if (saved) {
      try {
        await dbPutProject(saved);
      } catch (error) {
        console.error('Project rename failed', error);
      }
    }
    set({ projects: nextProjects, currentProject: nextCurrent, isDirty: current?.id === id ? false : get().isDirty });
  },

  importProjectJSON: async (text) => {
    const parsed = parseImportedProject(text);
    if (!parsed.ok) throw new Error(parsed.error);
    if (get().isDirty) await get().saveCurrent().catch(() => undefined);
    const project = parsed.project;
    project.name = `${project.name} (imported)`.slice(0, 120);
    project.lastOpenedAt = Date.now();
    try {
      await dbPutProject(project);
    } catch (error) {
      console.error('Imported project could not be saved', error);
    }
    useSimulationStore.getState().clearResult();
    set((s) => ({
      currentProject: project,
      projects: sortProjects([project, ...s.projects.filter((p) => p.id !== project.id)]),
      past: [],
      future: [],
      isDirty: false,
    }));
    return project;
  },

  exportCurrentJSON: () => {
    const current = get().currentProject;
    if (!current) return null;
    return JSON.stringify({ ...current, exportedBy: 'TOC LAB', schemaVersion: 1, exportedAt: new Date().toISOString() }, null, 2);
  },

  closeProject: () => {
    useSimulationStore.getState().clearResult();
    set({ currentProject: null, past: [], future: [], isDirty: false });
  },

  replaceAutomaton: (type, template, opts) => {
    get().updateCurrent((draft) => {
      draft.kind = 'automaton';
      draft.machineType = type;
      draft.automaton = clone(template);
      if (opts?.name) draft.name = opts.name;
      if (opts?.description !== undefined) draft.description = opts.description;
    }, { history: true });
  },
}));
