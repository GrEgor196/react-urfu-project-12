import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { persist } from 'zustand/middleware'
import useAppStores from './StoresContext.js'

export const createAuthStore = () => createStore(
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

export default function useAuthStore(selector) {
  return useStore(useAppStores().authStore, selector)
}
