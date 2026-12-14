import { create } from 'zustand';

export interface NotePreviewMeta {
  likeTotal?: number;
  collectTotal?: number;
}

interface UiState {
  loginModalOpen: boolean;
  activeNoteId: string | null;
  activeNotePreview: NotePreviewMeta | null;
  searchHistory: string[];
  openLoginModal: () => void;
  closeLoginModal: () => void;
  openNoteModal: (noteId: string, preview?: NotePreviewMeta) => void;
  closeNoteModal: () => void;
  addSearchHistory: (keyword: string) => void;
  clearSearchHistory: () => void;
}

const HISTORY_KEY = 'luma-search-history';

function readHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as string[]) : ['京都', '桌面改造', '富士胶片'];
  } catch {
    return [];
  }
}

export const useUiStore = create<UiState>((set) => ({
  loginModalOpen: false,
  activeNoteId: null,
  activeNotePreview: null,
  searchHistory: readHistory(),
  openLoginModal: () => set({ loginModalOpen: true }),
  closeLoginModal: () => set({ loginModalOpen: false }),
  openNoteModal: (noteId, preview) =>
    set({ activeNoteId: noteId, activeNotePreview: preview ?? null }),
  closeNoteModal: () => set({ activeNoteId: null, activeNotePreview: null }),
  addSearchHistory: (keyword) =>
    set((state) => {
      const trimmed = keyword.trim();
      if (!trimmed) return state;
      const next = [trimmed, ...state.searchHistory.filter((item) => item !== trimmed)].slice(0, 10);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return { searchHistory: next };
    }),
  clearSearchHistory: () => {
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      // ignore
    }
    set({ searchHistory: [] });
  },
}));
