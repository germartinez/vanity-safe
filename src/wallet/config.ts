import { connectorsForWallets } from '@rainbow-me/rainbowkit'
import {
  coinbaseWallet,
  injectedWallet,
  metaMaskWallet,
  rabbyWallet,
  rainbowWallet,
  walletConnectWallet,
} from '@rainbow-me/rainbowkit/wallets'
import type { Chain } from 'viem'
import { createConfig, http } from 'wagmi'
import { networks } from '@/safe/networks'

/**
 * WalletConnect (phone wallets via QR code) needs a free project ID from
 * https://dashboard.reown.com. It is public by design. Without one, only
 * browser wallets are offered.
 */
const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined

// Shown first in the network picker; the rest follow alphabetically
const POPULAR = [1, 8453, 42161, 10, 137, 100, 56, 43114, 59144, 534352]

const rank = (chain: Chain) => {
  const position = POPULAR.indexOf(chain.id)
  return position === -1 ? POPULAR.length : position
}
const chains = [...networks].sort(
  (a, b) =>
    rank(a) - rank(b) || Number(!!a.testnet) - Number(!!b.testnet) || a.name.localeCompare(b.name),
) as [Chain, ...Chain[]]

const connectors = connectorsForWallets(
  projectId
    ? [
        {
          groupName: 'Popular',
          wallets: [
            metaMaskWallet,
            rainbowWallet,
            coinbaseWallet,
            rabbyWallet,
            walletConnectWallet,
          ],
        },
      ]
    : [{ groupName: 'Browser wallets', wallets: [injectedWallet] }],
  // Only WalletConnect wallets use the project ID; browser wallets never reach it
  { appName: 'HexFlex', projectId: projectId ?? 'not-configured' },
)

export const wagmiConfig = createConfig({
  chains,
  connectors,
  // Installed wallets that announce themselves (EIP-6963) show up on their own
  multiInjectedProviderDiscovery: true,
  transports: Object.fromEntries(chains.map((chain) => [chain.id, http()])),
})
