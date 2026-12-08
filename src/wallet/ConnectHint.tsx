import { useAccount } from 'wagmi'
import { wagmiConfig } from './config'

/** Why Deploy is disabled, until an account is connected */
const ConnectHint = () => {
  const { status } = useAccount({ config: wagmiConfig })
  // Not while a previous connection is being restored, or it would flash on every load
  if (status !== 'disconnected') return null
  return <p className="text-sm text-muted-foreground">Connect an account to enable deployments</p>
}

export default ConnectHint
