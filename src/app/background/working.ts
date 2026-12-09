import { useActivityStore } from '@/stores/activityStore'

/** Generate or the speed test is running: the only time the background moves */
export const isBusy = ({ isSearching, isTesting } = useActivityStore.getState()) =>
  isSearching || isTesting

/** Whether Generate or the speed test is running, kept current */
export const useIsWorking = () => useActivityStore(isBusy)
