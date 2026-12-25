import { create } from 'zustand';
import type { Automaton, MachineType, SimulationResult } from '../types';
import { simulateAutomaton } from '../engine/automata';

interface SimulationState {
  input: string;
  result: SimulationResult | null;
  resultProjectId: string | null;
  progress: number;
  isPlaying: boolean;
  speedMs: number;
  setInput: (input: string) => void;
  setSpeed: (speedMs: number) => void;
  run: (machine: Automaton, type: MachineType, projectId: string | null, input?: string) => void;
  clearResult: () => void;
  reset: () => void;
  play: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  setProgress: (progress: number) => void;
  advance: () => void;
}

export const SIM_SPEEDS = [
  { label: 'Slow', value: 1400 },
  { label: 'Normal', value: 850 },
  { label: 'Fast', value: 450 },
  { label: 'Very fast', value: 180 },
];

export const useSimulationStore = create<SimulationState>((set, get) => ({
  input: '',
  result: null,
  resultProjectId: null,
  progress: 0,
  isPlaying: false,
  speedMs: 650,
  setInput: (input) => set({ input }),
  setSpeed: (speedMs) => set({ speedMs }),
  run: (machine, type, projectId, inputArg) => {
    const input = inputArg ?? get().input;
    const result = simulateAutomaton(machine, type, input);
    set({ result, resultProjectId: projectId, progress: result.maxProgress, isPlaying: false, input });
  },
  clearResult: () => set({ result: null, resultProjectId: null, progress: 0, isPlaying: false }),
  reset: () => set({ progress: 0, isPlaying: false }),
  play: () => {
    const { result, progress } = get();
    if (!result || result.maxProgress === 0) return;
    set({ isPlaying: true, progress: progress >= result.maxProgress ? 0 : progress });
  },
  pause: () => set({ isPlaying: false }),
  next: () => {
    const { result, progress } = get();
    if (!result) return;
    set({ progress: Math.min(result.maxProgress, progress + 1), isPlaying: false });
  },
  previous: () => {
    const { progress } = get();
    set({ progress: Math.max(0, progress - 1), isPlaying: false });
  },
  setProgress: (progress) => {
    const { result } = get();
    set({ progress: Math.max(0, Math.min(result?.maxProgress ?? 0, progress)), isPlaying: false });
  },
  advance: () => {
    const { result, progress, isPlaying } = get();
    if (!result || !isPlaying) return;
    if (progress < result.maxProgress) {
      const next = progress + 1;
      set({ progress: next, isPlaying: next < result.maxProgress });
    } else {
      set({ isPlaying: false });
    }
  },
}));
