import { create } from 'zustand'

const useChatStore = create((set) => ({
  currentChannelId: null,
  setCurrentChannelId: (currentChannelId) => set({ currentChannelId }),
  reset: () => set({ currentChannelId: null }),
}))

export default useChatStore
