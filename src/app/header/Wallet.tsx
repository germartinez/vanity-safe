import { ChevronDown } from 'lucide-react'
import { Suspense, lazy } from 'react'
import { Button } from '@/components/ui/button'

// Wallet code (RainbowKit, wagmi) is large, so the page shows first and this follows
const WalletBar = lazy(() => import('@/wallet').then((m) => ({ default: m.WalletBar })))

/** Connect and the network; the same two buttons hold their place while the code loads */
const Wallet = () => (
  <Suspense
    fallback={
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" className="h-11 px-4" disabled>
          Connect
        </Button>
        <Button type="button" variant="secondary" className="h-11 text-[13px] font-normal" disabled>
          Network
          <ChevronDown />
        </Button>
      </div>
    }
  >
    <WalletBar />
  </Suspense>
)

export default Wallet
