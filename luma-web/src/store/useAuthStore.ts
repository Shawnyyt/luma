import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { FindUserProfileRsp } from '@/types/api';

interface AuthState {
  token: string | null;
  currentUser: FindUserProfileRsp | null;
  setToken: (token: string | null) => void;
  setCurrentUser: (user: FindUserProfileRsp | null) => void;
  logoutLocal: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      currentUser: null,
      setToken: (token) => set({ token }),
      setCurrentUser: (currentUser) => set({ currentUser }),
      logoutLocal: () => set({ token: null, currentUser: null }),
    }),
    {
      name: 'luma-auth',
    }
  )
);
