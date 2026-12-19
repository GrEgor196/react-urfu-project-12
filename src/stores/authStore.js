import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const useAuthStore = create(
  persist(
    (set) => ({
      token: null,
      username: null,
      sessionVersion: 0,
      setAuth: ({ token, username }) => set((state) => ({ token, username, sessionVersion: state.sessionVersion + 1 })),
      clearAuth: () => set((state) => ({ token: null, username: null, sessionVersion: state.sessionVersion + 1 })),
    }),
    {
      name: 'hexlet-chat-auth',
      partialize: ({ token, username }) => ({ token, username }),
    },
  ),
)

export default useAuthStore
