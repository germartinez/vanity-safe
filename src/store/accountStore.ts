import { create } from 'zustand'

export type Owner = { address: string }

export type Account = {
  prefix?: string
  suffix?: string
  isCaseSensitive: boolean
  owners: Owner[]
  threshold: number
}

type AccountState = {
  isSearching: boolean
}

type AccountActions = {
  startSearch: () => void
  pauseSearch: () => void
}

export type AccountStoreState = AccountState & AccountActions

const initialState: AccountState = {
  isSearching: false,
}

export const useAccountStore = create<AccountStoreState>((set) => ({
  ...initialState,
  startSearch: () => set({ isSearching: true }),
  pauseSearch: () => set({ isSearching: false }),
}))
