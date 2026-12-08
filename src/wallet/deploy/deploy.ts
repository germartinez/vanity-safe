import {
  type Address,
  BaseError,
  type Chain,
  ContractFunctionRevertedError,
  ContractFunctionZeroDataError,
  type EIP1193Provider,
  ExecutionRevertedError,
  type Hash,
  InsufficientFundsError,
  UserRejectedRequestError,
  createPublicClient,
  createWalletClient,
  custom,
  getAddress,
  isAddressEqual,
  parseAbi,
  zeroAddress,
} from 'viem'
import * as viemChains from 'viem/chains'
import { networks } from '@/safe/networks'
import { type SafeConfig, encodeSafeSetup, resolveSafeConfig } from '@/safe/address'
import { getSafeVersion } from '@/safe/versions'

const factoryAbi = parseAbi([
  'function createProxyWithNonce(address _singleton, bytes initializer, uint256 saltNonce) returns (address proxy)',
])

export type Network = { id: number; name: string; explorer?: string; known: boolean }

// Names and explorers: the networks offered, then viem's for a wallet on any other
const knownChains = [...networks, ...(Object.values(viemChains) as Chain[])]
const networkFor = (chainId: number): Network => {
  const known = knownChains.find((candidate) => candidate.id === chainId)
  return {
    id: chainId,
    name: known?.name ?? `chain ${chainId}`,
    explorer: known?.blockExplorers?.default.url,
    known: !!known,
  }
}

/**
 * Whether a failed read is the wallet's RPC not answering, rather than an answer that
 * says no: a revert or too little balance
 */
const isRpcFailure = (error: unknown) =>
  !(
    error instanceof BaseError &&
    error.walk(
      (cause) =>
        cause instanceof ContractFunctionRevertedError ||
        cause instanceof ContractFunctionZeroDataError ||
        cause instanceof ExecutionRevertedError ||
        cause instanceof InsufficientFundsError,
    )
  )

export type DeployStep =
  | { step: 'connecting' }
  | { step: 'checking'; network: Network }
  | { step: 'confirm'; network: Network }
  | { step: 'pending'; network: Network; hash: Hash }

export type DeployResult =
  | { status: 'deployed'; network: Network; hash: Hash }
  | { status: 'already-deployed'; network: Network }

/** A problem worth showing to the user as is */
export class DeployError extends Error {}

const short = (address: Address) => `${address.slice(0, 6)}…${address.slice(-4)}`
const checksum = (address: Address) => getAddress(address.toLowerCase())

/**
 * Deploys the Safe through the user's wallet, which is also the only RPC used. Before
 * asking it to sign, checks that every contract exists on the connected network and
 * simulates the call, refusing unless the factory would deploy to exactly
 * `expectedAddress`.
 */
export const deploySafe = async ({
  provider,
  config,
  saltNonce,
  expectedAddress,
  onStep,
}: {
  provider: EIP1193Provider
  config: SafeConfig
  saltNonce: number
  expectedAddress: Address
  onStep: (step: DeployStep) => void
}): Promise<DeployResult> => {
  // What was being done, so a wallet error can say where it happened
  let stage = 'Connecting to the wallet'
  // The network being read through the wallet's own RPC, so its failures are named as such
  let reading: Network | undefined
  let sentHash: Hash | undefined
  try {
    onStep({ step: 'connecting' })
    const wallet = createWalletClient({ transport: custom(provider) })
    const [account] = await wallet.requestAddresses()
    const chainId = await wallet.getChainId()
    const network = networkFor(chainId)
    const client = createPublicClient({ transport: custom(provider) })

    onStep({ step: 'checking', network })
    stage = `Checking the contracts on ${network.name}`
    reading = network

    const hasCode = async (address: Address) => {
      const code = await client.getCode({ address })
      return !!code && code !== '0x'
    }
    if (await hasCode(expectedAddress)) return { status: 'already-deployed', network }

    // With the version's own contracts, only deploy where safe-deployments lists them
    const version = getSafeVersion(config.version)
    const usesVersionContracts =
      (!config.factory || isAddressEqual(config.factory, version.factory)) &&
      (!config.singleton || isAddressEqual(config.singleton, version.singleton))
    if (usesVersionContracts && !version.chainIds.includes(chainId)) {
      throw new DeployError(
        `${version.label} isn't deployed on ${network.name}${network.known ? ` (chain ${chainId})` : ''} according to safe-deployments.`,
      )
    }

    const resolved = resolveSafeConfig(config)
    const factory = checksum(resolved.factory)
    const singleton = checksum(resolved.singleton)
    const required: [string, Address][] = [
      ['proxy factory', factory],
      ['singleton', singleton],
      ['fallback handler', resolved.fallbackHandler],
      ['setup call target', resolved.setupTo],
    ]
    for (const [label, address] of required) {
      if (address.toLowerCase() === zeroAddress) continue
      if (!(await hasCode(checksum(address)))) {
        throw new DeployError(`There is no ${label} at ${short(address)} on ${network.name}.`)
      }
    }

    stage = `Simulating the deployment on ${network.name}`
    const { request, result } = await client.simulateContract({
      account,
      address: factory,
      abi: factoryAbi,
      functionName: 'createProxyWithNonce',
      args: [singleton, encodeSafeSetup(config), BigInt(saltNonce)],
    })
    if (!isAddressEqual(result, expectedAddress)) {
      throw new DeployError(
        `On ${network.name} this would deploy to ${short(result)}, not ${short(expectedAddress)}. Check the advanced settings.`,
      )
    }

    onStep({ step: 'confirm', network })
    stage = 'Sending the transaction'
    reading = undefined
    // Refuse if the wallet switched networks since the checks. Done by hand rather than
    // by passing `chain`, which adds a chainId field some wallets reject as invalid
    if ((await wallet.getChainId()) !== chainId) {
      throw new DeployError('The wallet switched networks after the checks. Try again.')
    }
    const hash = await wallet.writeContract({ ...request, chain: null })

    onStep({ step: 'pending', network, hash })
    stage = `Waiting for the transaction (${hash})`
    reading = network
    sentHash = hash
    const receipt = await client.waitForTransactionReceipt({ hash })
    if (receipt.status !== 'success') throw new DeployError('The transaction reverted.')
    if (!(await hasCode(expectedAddress))) {
      throw new DeployError('The transaction went through, but there is no Safe at the address.')
    }
    return { status: 'deployed', network, hash }
  } catch (error) {
    if (error instanceof DeployError) throw error
    // viem wraps wallet errors, so look through the whole cause chain
    const rejected =
      error instanceof BaseError
        ? !!error.walk(
            (cause) =>
              cause instanceof UserRejectedRequestError ||
              (cause as { code?: number }).code === 4001,
          )
        : (error as { code?: number })?.code === 4001
    if (rejected) throw new DeployError('The request was rejected in the wallet.')
    // Kept in the console in full for debugging
    console.error(`[deploy] ${stage} failed`, error)
    const details = error as
      { shortMessage?: string; message?: string; details?: string } | null | undefined
    const summary = details?.shortMessage ?? details?.message ?? String(error)
    // `details` is the wallet's or node's own reason, often the useful part
    const reason =
      details?.details && !summary.includes(details.details) ? ` (${details.details})` : ''
    // Already sent, so trying again right away could pay twice. An RPC that's down shows up
    // here as a timeout, as viem keeps asking until then
    if (reading && sentHash) {
      throw new DeployError(
        `The transaction was sent (${sentHash}), but your wallet's RPC for ${reading.name} didn't confirm it. Look it up in an explorer before trying again.`,
      )
    }
    if (reading && isRpcFailure(error)) {
      throw new DeployError(
        `Your wallet's RPC for ${reading.name} failed: ${summary}${reason} Nothing was sent. Change the RPC URL for ${reading.name} in your wallet's settings, then try again.`,
      )
    }
    throw new DeployError(`${stage} failed: ${summary}${reason}`)
  }
}

/**
 * The transaction that deployed an account, for one that was deployed elsewhere. Found
 * through the wallet's RPC: first the block where the account starts having code, by
 * halving the chain's history, then that block's factory event. Undefined if the RPC
 * doesn't keep history that far back.
 */
export const findDeployment = async (
  provider: EIP1193Provider,
  config: SafeConfig,
  address: Address,
): Promise<Hash | undefined> => {
  const client = createPublicClient({ transport: custom(provider, { retryCount: 1 }) })
  let before = -1n
  let since = await client.getBlockNumber()
  while (since - before > 1n) {
    const middle = (before + since) / 2n
    // An RPC without history that old fails here. Counted as "not yet", since only a block
    // with the account's own event is accepted in the end
    const code = await client.getCode({ address, blockNumber: middle }).catch(() => undefined)
    if (code && code !== '0x') since = middle
    else before = middle
  }
  const logs = await client.getLogs({
    address: checksum(resolveSafeConfig(config).factory),
    fromBlock: since,
    toBlock: since,
  })
  // The account is indexed in newer factories' events and plain data in older ones'
  const account = address.slice(2).toLowerCase()
  const created = logs.find((log) =>
    [...log.topics, log.data].some((part) => part?.toLowerCase().includes(account)),
  )
  return created?.transactionHash ?? undefined
}
