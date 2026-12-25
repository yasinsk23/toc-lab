import { create } from 'zustand';
import type { ConversionId } from '../types';
import { loadJSON, saveJSON } from '../utils/browser';
import { uid } from '../data/samples';

export interface AppSettings {
  gridSnap: boolean;
  autosave: boolean;
  speedMs: number;
  showMiniMap: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  gridSnap: true,
  autosave: true,
  speedMs: 650,
  showMiniMap: true,
};

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  kind: ToastKind;
  message: string;
}

export type ExportDiagramFn = (format: 'png' | 'svg') => Promise<void>;
export type FitCanvasFn = () => void;

interface UiState {
  libraryOpen: boolean;
  inspectorOpen: boolean;
  helpOpen: boolean;
  transitionDialog: { open: boolean; sourceId: string | null; targetId: string | null };
  conversionTab: ConversionId;
  learnFocus: string | null;
  challengeFocus: string | null;
  settings: AppSettings;
  toast: Toast | null;
  exportDiagram?: ExportDiagramFn;
  fitCanvas?: FitCanvasFn;
  toggleLibrary: () => void;
  setLibraryOpen: (open: boolean) => void;
  toggleInspector: () => void;
  setInspectorOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  openTransitionDialog: (sourceId?: string | null, targetId?: string | null) => void;
  closeTransitionDialog: () => void;
  setConversionTab: (tab: ConversionId) => void;
  setLearnFocus: (id: string | null) => void;
  setChallengeFocus: (id: string | null) => void;
  setSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  resetSettings: () => void;
  pushToast: (message: string, kind?: ToastKind) => void;
  clearToast: () => void;
  setExportApi: (api: { exportDiagram?: ExportDiagramFn; fitCanvas?: FitCanvasFn }) => void;
}

const settings = loadJSON<AppSettings>('toc-lab-settings', DEFAULT_SETTINGS);

export const useUiStore = create<UiState>((set) => ({
  libraryOpen: true,
  inspectorOpen: true,
  helpOpen: false,
  transitionDialog: { open: false, sourceId: null, targetId: null },
  conversionTab: 'nfa-to-dfa',
  learnFocus: null,
  challengeFocus: null,
  settings,
  toast: null,
  exportDiagram: undefined,
  fitCanvas: undefined,
  toggleLibrary: () => set((s) => ({ libraryOpen: !s.libraryOpen })),
  setLibraryOpen: (open) => set({ libraryOpen: open }),
  toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),
  setInspectorOpen: (open) => set({ inspectorOpen: open }),
  setHelpOpen: (open) => set({ helpOpen: open }),
  openTransitionDialog: (sourceId = null, targetId = null) => set({ transitionDialog: { open: true, sourceId, targetId } }),
  closeTransitionDialog: () => set({ transitionDialog: { open: false, sourceId: null, targetId: null } }),
  setConversionTab: (tab) => set({ conversionTab: tab }),
  setLearnFocus: (id) => set({ learnFocus: id }),
  setChallengeFocus: (id) => set({ challengeFocus: id }),
  setSetting: (key, value) =>
    set((s) => {
      const next = { ...s.settings, [key]: value };
      saveJSON('toc-lab-settings', next);
      return { settings: next };
    }),
  resetSettings: () => {
    saveJSON('toc-lab-settings', DEFAULT_SETTINGS);
    set({ settings: { ...DEFAULT_SETTINGS } });
  },
  pushToast: (message, kind = 'info') => {
    const toast: Toast = { id: uid('toast'), kind, message };
    set({ toast });
    setTimeout(() => {
      set((s) => (s.toast?.id === toast.id ? { toast: null } : s));
    }, 3800);
  },
  clearToast: () => set({ toast: null }),
  setExportApi: (api) => set({ exportDiagram: api.exportDiagram, fitCanvas: api.fitCanvas }),
}));
