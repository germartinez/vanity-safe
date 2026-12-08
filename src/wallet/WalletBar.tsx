import { useAccountModal, useConnectModal } from '@rainbow-me/rainbowkit'
import makeBlockie from 'ethereum-blockies-base64'
import { ChevronDown } from 'lucide-react'
import { useAccount, useAccountEffect } from 'wagmi'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import NetworkMenu from './network/NetworkMenu'
import WalletProviders from './WalletProviders'
import { usePickedChain } from './network/selectedChain'

const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`

const Controls = () => {
  const { address } = useAccount()
  const { openConnectModal } = useConnectModal()
  const { openAccountModal } = useAccountModal()
  // From here on the wallet's own network counts
  useAccountEffect({ onConnect: () => usePickedChain.getState().pick(undefined) })

  return (
    <div className="flex flex-wrap items-center gap-2">
      {address ? (
        // The identicon and address, in the style addresses have elsewhere. Solid like the
        // network beside it, so the page's background doesn't show through
        <Button
          type="button"
          variant="secondary"
          className="h-11 gap-2.5 pl-2 text-[13px] font-normal normal-nums"
          onClick={openAccountModal}
          title="Account"
        >
          <Avatar className="size-7">
            <AvatarImage src={makeBlockie(address)} alt="" />
          </Avatar>
          {short(address)}
          <ChevronDown />
        </Button>
      ) : (
        <Button type="button" className="h-11 px-4" onClick={openConnectModal}>
          Connect
        </Button>
      )}
      <NetworkMenu />
    </div>
  )
}

/**
 * The page's one wallet: the account, and the network that deployments go to. A network
 * picked before connecting is the one the wallet is asked to connect on; otherwise the
 * wallet stays on its own.
 */
const WalletBar = () => {
  const pickedChainId = usePickedChain((state) => state.chainId)
  return (
    <WalletProviders initialChainId={pickedChainId}>
      <Controls />
    </WalletProviders>
  )
}

export default WalletBar
