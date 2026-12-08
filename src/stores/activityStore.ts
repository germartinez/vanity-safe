import { create } from 'zustand'

// What's running on this device, for everything that has to wait, lock or liven up meanwhile

type ActivityState = {
  isSearching: boolean
  /** The speed test is running; like a search, it keeps the GPU or CPU busy */
  isTesting: boolean
}

type ActivityActions = {
  startSearch: () => void
  pauseSearch: () => void
  setTesting: (isTesting: boolean) => void
}

type ActivityStore = ActivityState & ActivityActions

const initialState: ActivityState = {
  isSearching: false,
  isTesting: false,
}

export const useActivityStore = create<ActivityStore>((set) => ({
  ...initialState,
  startSearch: () => set({ isSearching: true }),
  pauseSearch: () => set({ isSearching: false }),
  setTesting: (isTesting) => set({ isTesting }),
}))
