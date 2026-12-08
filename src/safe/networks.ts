import { type Chain, defineChain } from 'viem'
import * as viemChains from 'viem/chains'
import { DEFAULT_SAFE_VERSION, SAFE_VERSIONS } from './versions'

// The networks an account can be deployed on: exactly the ones safe-deployments lists for
// the Safe version offered

const network = (
  id: number,
  name: string,
  symbol: string,
  rpc: string,
  explorer?: string,
  testnet = false,
) =>
  defineChain({
    id,
    name,
    nativeCurrency: { name: symbol, symbol, decimals: 18 },
    rpcUrls: { default: { http: [rpc] } },
    blockExplorers: explorer ? { default: { name: 'Explorer', url: explorer } } : undefined,
    testnet,
  })

// The ones viem doesn't know, from chainid.network, chainlist.org and Safe's own network
// list (December 2026). The RPC is only for a wallet that has to add the network first
const missingFromViem: Chain[] = [
  network(
    63,
    'Mordor',
    'METC',
    'https://rpc.mordor.etccooperative.org',
    'https://etc-mordor.blockscout.com',
    true,
  ),
  network(677, 'BOT Chain', 'BOT', 'https://rpc.botchain.ai', 'https://scan.botchain.ai'),
  network(
    756,
    'Capx Testnet',
    'CAPX',
    'https://capx-testnet-c1.rpc.caldera.xyz/http',
    'https://testnet.capxscan.com',
    true,
  ),
  network(
    757,
    'Capx',
    'CAPX',
    'https://capx-mainnet.calderachain.xyz/http',
    'https://capxscan.com',
  ),
  network(1672, 'Pharos', 'PROS', 'https://rpc.pharos.xyz', 'https://pharosscan.xyz'),
  network(
    4221,
    'GenLayer Bradbury Testnet',
    'GEN',
    'https://rpc.testnet-chain.genlayer.com',
    'https://scan.testnet-chain.genlayer.com',
    true,
  ),
  network(
    4441,
    'LitVM LiteForge Testnet',
    'zkLTC',
    'https://rpc.testnet.liteforge.zeeve.net',
    'https://explorer.testnet.liteforge.zeeve.net',
    true,
  ),
  network(6498, 'Mizuhiki', 'MIZU', 'https://rpc.mizuhiki.io', 'https://mizuhiki.blockscout.com'),
  network(
    9069,
    'Apex Fusion Nexus',
    'AP3X',
    'https://rpc.nexus.mainnet.apexfusion.org',
    'https://explorer.nexus.mainnet.apexfusion.org',
  ),
  network(
    9302,
    'Galactica Reticulum Testnet',
    'GNET',
    'https://evm-rpc-http-reticulum.galactica.com',
    'https://explorer-reticulum.galactica.com',
    true,
  ),
  network(
    13441,
    'Bridgeless',
    'BRIDGE',
    'https://eth-rpc.node0.mainnet.bridgeless.com',
    'https://explorer.mainnet.bridgeless.com',
  ),
  network(
    13505,
    'Gravity Sepolia',
    'G',
    'https://rpc-sepolia.gravity.xyz',
    'https://explorer-sepolia.gravity.xyz',
    true,
  ),
  network(
    32380,
    'PAIX Development Network',
    'PAIX',
    'https://devnet.ppaix.com',
    'https://blockscout.ppaix.com',
    true,
  ),
  network(
    33002,
    'Zero',
    'ZRO',
    'https://public.evm.zero.layerzero.network',
    'https://explorer.evm.zero.layerzero.network',
  ),
  network(
    49088,
    'Bifrost Testnet',
    'BFC',
    'https://public-01.testnet.bifrostnetwork.com/rpc',
    'https://explorer.testnet.bifrostnetwork.com',
    true,
  ),
  network(88811, 'Unit Zero', 'UNIT0', 'https://rpc.unit0.dev', undefined),
  network(
    88817,
    'Unit Zero Testnet',
    'UNIT0',
    'https://rpc-testnet.unit0.dev',
    'https://explorer-testnet.unit0.dev',
    true,
  ),
  network(
    222888,
    'Moca Chain Testnet',
    'MOCA',
    'https://testnet-rpc.mocachain.org',
    'https://testnet-scan.mocachain.org',
    true,
  ),
  network(
    369369,
    'Denergy Network',
    'WATT',
    'https://rpc.d.energy',
    'https://explorer.denergychain.com',
  ),
  network(
    613419,
    'Galactica',
    'GNET',
    'https://galactica-mainnet.g.alchemy.com/public',
    'https://explorer.galactica.com',
  ),
  network(
    843843,
    'Galactica Testnet',
    'GNET',
    'https://galactica-cassiopeia.g.alchemy.com/public',
    'https://galactica-cassiopeia.explorer.alchemy.com',
    true,
  ),
  network(
    936485,
    'Zenith Testnet',
    'ZTH',
    'https://rpc.testnet.zenith.network',
    'https://explorer.testnet.zenith.network',
    true,
  ),
  network(
    6281971,
    'DogeOS Chikyu Testnet',
    'DOGE',
    'https://rpc.testnet.dogeos.com',
    'https://blockscout.testnet.dogeos.com',
    true,
  ),
  network(
    42424242,
    'GenLayer',
    'GEN',
    'https://rpc.chain.genlayer.com',
    'https://scan.chain.genlayer.com',
  ),
  network(
    1666700000,
    'Harmony Testnet Shard 0',
    'ONE',
    'https://api.s0.b.hmny.io',
    'https://explorer.testnet.harmony.one',
    true,
  ),
  network(
    3735928814,
    'Eden Testnet',
    'TIA',
    'https://rpc.testnet.eden.gateway.fm',
    'https://eden-testnet.blockscout.com',
    true,
  ),
]

// viem lists some IDs more than once, reused by retired networks; the first is the current one
const known = [...(Object.values(viemChains) as Chain[]), ...missingFromViem]

export const networks: Chain[] = SAFE_VERSIONS[DEFAULT_SAFE_VERSION].chainIds.map(
  (id) =>
    known.find((chain) => chain.id === id) ??
    // Added by a newer safe-deployments: still offered, under its number until it's named above
    defineChain({
      id,
      name: `Chain ${id}`,
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: { default: { http: [] } },
    }),
)
