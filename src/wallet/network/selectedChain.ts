import { useAccount } from 'wagmi'
import { create } from 'zustand'
import { wagmiConfig } from '@/wallet/config'

/** The network picked before connecting; once connected, the wallet's own counts */
export const usePickedChain = create<{ chainId?: number; pick: (chainId?: number) => void }>(
  (set) => ({ chainId: undefined, pick: (chainId) => set({ chainId }) }),
)

/** The network the page's selector shows: the wallet's, or the one picked before connecting */
export const useSelectedChain = () => {
  const account = useAccount({ config: wagmiConfig })
  const pickedChainId = usePickedChain((state) => state.chainId)
  const isConnected = !!account.address
  const chainId = isConnected ? account.chainId : pickedChainId
  const chain = wagmiConfig.chains.find((option) => option.id === chainId)
  return { chain, chainId, isConnected }
}
