import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import useAppStores from './StoresContext.js'

export const createChatStore = () => createStore((set) => ({
  currentChannelId: null,
  modal: null,
  setCurrentChannelId: (currentChannelId) => set({ currentChannelId }),
  openModal: (type, channelId = null) => set({ modal: { type, channelId } }),
  closeModal: () => set({ modal: null }),
  reset: () => set({ currentChannelId: null, modal: null }),
}))

export default function useChatStore(selector) {
  return useStore(useAppStores().chatStore, selector)
}
