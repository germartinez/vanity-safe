import { networks } from '@web3icons/common'

// Picks the @web3icons network icon for a chain. Kept free of the icon files
// themselves so it can be unit tested.

type IconNetwork = {
  id: string
  name: string
  shortName?: string
  chainId?: number | string
  filePath: string
}

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** The icon file's name, e.g. `network:ethereum` -> `ethereum` */
const fileName = (network: IconNetwork) => network.filePath.split(':')[1]

const byChainId = new Map<number, string>()
// Names in order of trust: id, then full name, then short name. Earlier entries win,
// so "polygon" means Polygon PoS, not Polygon zkEVM (whose short name is "polygon")
const byName = new Map<string, string>()
for (const key of ['id', 'name', 'shortName'] as const) {
  for (const network of networks as IconNetwork[]) {
    const value = network[key]
    if (value && !byName.has(normalise(value))) byName.set(normalise(value), fileName(network))
  }
}
for (const network of networks as IconNetwork[]) {
  const chainId = Number(network.chainId)
  if (chainId && !byChainId.has(chainId)) byChainId.set(chainId, fileName(network))
}

// Words that mark a test network; dropping them leaves the mainnet's name
const TESTNET_WORDS =
  /\b(sepolia|testnet|test|goerli|holesky|hoodi|amoy|fuji|chiado|devnet|alfajores|cardona|curtis|blaze|minato|garnet|bepolia|saigon|nile|mumbai)\b/g

// Ethereum's own test networks carry no "Ethereum" in their name
const ETHEREUM_TESTNETS = new Set(['sepolia', 'holesky', 'hoodi', 'goerli'])

/**
 * The icon file for a chain: by chain ID, then by name, then (for test networks)
 * by its mainnet's name or first word. Undefined when no icon fits.
 */
export const chainIconName = (chain: { id: number; name: string }): string | undefined => {
  const byId = byChainId.get(chain.id)
  if (byId) return byId
  const name = normalise(chain.name)
  if (ETHEREUM_TESTNETS.has(name)) return byChainId.get(1)
  const exact = byName.get(name)
  if (exact) return exact
  const mainnetName = name.replace(TESTNET_WORDS, ' ').replace(/\s+/g, ' ').trim()
  // Only a test network borrows another icon: a mainnet without its own icon gets the
  // letter, never a different network's logo
  if (mainnetName === name) return undefined
  return byName.get(mainnetName) ?? byName.get(mainnetName.split(' ')[0])
}
