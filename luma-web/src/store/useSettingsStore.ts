import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const defaultUseMock =
  (import.meta.env.VITE_USE_MOCK ?? 'true').toLowerCase() === 'true';

interface SettingsState {
  useMock: boolean;
  setUseMock: (value: boolean) => void;
  toggleMock: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      useMock: defaultUseMock,
      setUseMock: (useMock) => set({ useMock }),
      toggleMock: () => set((state) => ({ useMock: !state.useMock })),
    }),
    {
      name: 'luma-settings',
    }
  )
);
