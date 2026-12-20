import { createContext, useContext } from 'react'

export const StoresContext = createContext(null)

export default function useAppStores() {
  const stores = useContext(StoresContext)
  if (!stores) throw new Error('StoresProvider is required')
  return stores
}
