import '@rainbow-me/rainbowkit/styles.css'
import { RainbowKitProvider, darkTheme, lightTheme } from '@rainbow-me/rainbowkit'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { WagmiProvider } from 'wagmi'
import { wagmiConfig } from './config'

const queryClient = new QueryClient()

// Match the app: its accent color and type, following the system light/dark setting
const shared = {
  accentColor: 'var(--primary)',
  accentColorForeground: 'var(--primary-foreground)',
  borderRadius: 'medium',
  overlayBlur: 'small',
} as const
const theme = {
  lightMode: lightTheme(shared),
  darkMode: darkTheme(shared),
}
theme.lightMode.fonts.body = 'inherit'
theme.darkMode.fonts.body = 'inherit'

/** Wallet connection for deploying */
const WalletProviders = ({
  initialChainId,
  children,
}: {
  /** The network to connect on; the wallet's own when omitted */
  initialChainId?: number
  children: ReactNode
}) => (
  <WagmiProvider config={wagmiConfig}>
    <QueryClientProvider client={queryClient}>
      <RainbowKitProvider
        theme={theme}
        modalSize="compact"
        initialChain={initialChainId}
        appInfo={{ appName: 'HexFlex' }}
        showRecentTransactions={false}
      >
        {children}
      </RainbowKitProvider>
    </QueryClientProvider>
  </WagmiProvider>
)

export default WalletProviders
