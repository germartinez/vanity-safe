import { ArrowUpRight, LoaderCircle } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import type { Address, EIP1193Provider } from 'viem'
import { type Connector, useAccount } from 'wagmi'
import Notice from '@/components/Notice'
import { Button } from '@/components/ui/button'
import type { DeployStep } from './deploy'
import type { SafeConfig } from '@/safe/address'
import { type Finding, useFindingsStore } from '@/stores/findingsStore'
import { wagmiConfig } from '@/wallet/config'
import { safeAppUrl } from './safeApp'
import { useSelectedChain } from '@/wallet/network/selectedChain'

export type DeployStatus = State['status']

type State =
  | { status: 'idle' }
  | { status: 'running'; step: DeployStep }
  | { status: 'error'; message: string; chainId?: number }

const stepText = (step: DeployStep) => {
  switch (step.step) {
    case 'connecting':
      return 'Connecting to the wallet…'
    case 'checking':
      return `Checking the contracts on ${step.network.name}…`
    case 'confirm':
      return 'Confirm the transaction in your wallet…'
    case 'pending':
      return `Deploying on ${step.network.name}…`
  }
}

const quietLink = 'text-muted-foreground underline-offset-4 hover:text-foreground hover:underline'

const ExternalLink = ({ href, children }: { href?: string; children: ReactNode }) =>
  href ? (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-0.5 text-foreground underline-offset-4 hover:underline"
    >
      {children}
      <ArrowUpRight className="size-3" />
    </a>
  ) : null

/**
 * One Deploy button: deploys with the connected account, on the network its wallet is
 * on. Disabled until an account is connected. Where the address is already deployed on
 * the selected network, a note linking to it takes the button's place; that's saved with
 * the address, so it's still there after a reload.
 */
const DeployPanel = ({
  address,
  nonce,
  config,
  deployments,
  onStatusChange,
  render,
}: {
  address: Address
  nonce: number
  config: SafeConfig
  /** The networks it's deployed on, by chain ID */
  deployments?: Finding['deployments']
  onStatusChange?: (status: DeployStatus) => void
  /** Places the Deploy button and the note on how it's going */
  render: (parts: { action: ReactNode; status: ReactNode }) => ReactNode
}) => {
  // The wallet is connected from the page's header; its state is shared through the config
  const { connector, isConnected } = useAccount({ config: wagmiConfig })
  const { chain } = useSelectedChain()
  const deployment = chain && deployments?.[chain.id]
  const addDeployment = useFindingsStore((store) => store.addDeployment)
  const [state, setState] = useState<State>({ status: 'idle' })
  // Bumped to start or cancel a deploy; updates from an older run are ignored
  const runId = useRef(0)

  useEffect(() => {
    onStatusChange?.(state.status)
  }, [state.status, onStatusChange])

  const deployWith = useCallback(
    async (walletConnector: Connector, chainId?: number) => {
      const run = ++runId.current
      const update = (next: State) => {
        if (run === runId.current) setState(next)
      }
      update({ status: 'running', step: { step: 'connecting' } })
      try {
        const [{ deploySafe }, provider] = await Promise.all([
          import('./deploy'),
          walletConnector.getProvider() as Promise<EIP1193Provider>,
        ])
        const result = await deploySafe({
          provider,
          config,
          saltNonce: nonce,
          expectedAddress: address,
          onStep: (step) => update({ status: 'running', step }),
        })
        addDeployment(
          address,
          result.network.id,
          result.status === 'deployed' ? result.hash : undefined,
        )
        update({ status: 'idle' })
      } catch (error) {
        update({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
          chainId,
        })
      }
    },
    [address, config, nonce, addDeployment],
  )

  // Deployed, but not from here: looks up its transaction once, to link to it
  const unknownChainId = isConnected && deployment && !deployment.hash ? chain?.id : undefined
  useEffect(() => {
    if (unknownChainId === undefined || !connector) return
    let cancelled = false
    void (async () => {
      const [{ findDeployment }, provider] = await Promise.all([
        import('./deploy'),
        connector.getProvider() as Promise<EIP1193Provider>,
      ])
      const hash = await findDeployment(provider, config, address)
      if (hash && !cancelled) addDeployment(address, unknownChainId, hash)
    })().catch(() => undefined) // Without it the note just has one link less
    return () => {
      cancelled = true
    }
  }, [unknownChainId, connector, config, address, addDeployment])

  const handleDeploy = () => {
    if (connector) void deployWith(connector, chain?.id)
  }

  // Wallets can leave a request open forever (e.g. a closed popup), so let people give up
  const handleCancel = () => {
    runId.current++
    setState({ status: 'idle' })
  }

  const dismiss = () => setState({ status: 'idle' })

  // An error is about the network it happened on, so it only shows with that one selected
  const isError = state.status === 'error' && !deployment && state.chainId === chain?.id

  // What the note under the address says; the same note changes as the deploy moves on
  let note: ReactNode = null
  if (state.status === 'running') {
    const { step } = state
    note = (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="inline-flex items-center gap-2">
          <LoaderCircle className="size-4 shrink-0 animate-spin text-primary" />
          {stepText(step)}
        </span>
        {/* Once sent there's nothing left to cancel, only the transaction to follow */}
        {step.step === 'pending' ? (
          <ExternalLink href={step.network.explorer && `${step.network.explorer}/tx/${step.hash}`}>
            Transaction
          </ExternalLink>
        ) : (
          <button type="button" onClick={handleCancel} className={quietLink}>
            Cancel
          </button>
        )}
      </div>
    )
  } else if (chain && deployment) {
    const explorer = chain.blockExplorers?.default.url
    note = (
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span>Deployed on {chain.name}</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <ExternalLink href={safeAppUrl(chain.id, address)}>
            Open in Safe{'{'}Wallet{'}'}
          </ExternalLink>
          <ExternalLink href={explorer && deployment.hash && `${explorer}/tx/${deployment.hash}`}>
            Transaction
          </ExternalLink>
        </div>
      </div>
    )
  } else if (isError) {
    // Transaction hashes are long
    note = <span className="wrap-anywhere">{state.message}</span>
  }

  // The button and the note are separate, so a row can put the button inline
  const status = note && (
    <Notice
      tone={isError ? 'error' : 'info'}
      isNew={state.status !== 'idle'}
      onDismiss={isError ? dismiss : undefined}
    >
      {note}
    </Notice>
  )
  const action = state.status !== 'running' && !deployment && (
    <Button type="button" size="sm" onClick={handleDeploy} disabled={!isConnected} className="h-8">
      Deploy
    </Button>
  )

  return render({ action, status })
}

export default DeployPanel
