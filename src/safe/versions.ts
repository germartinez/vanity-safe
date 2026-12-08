// The Safe versions an account can use, and their published contracts

import { type Address, type Hex, encodeFunctionData, parseAbi, zeroAddress } from 'viem'
// Contract addresses and the chains they're deployed on come from
// @safe-global/safe-deployments. Only the `deployments` and `networkAddresses`
// fields are imported, which keeps the ABIs out of the bundle.
import {
  contractName as fallbackHandler130Name,
  deployments as fallbackHandler130,
  networkAddresses as fallbackHandler130Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.3.0/compatibility_fallback_handler.json'
import {
  contractName as safe130Name,
  deployments as safe130,
  networkAddresses as safe130Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.3.0/gnosis_safe.json'
import {
  contractName as safeL2130Name,
  deployments as safeL2130,
  networkAddresses as safeL2130Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.3.0/gnosis_safe_l2.json'
import {
  contractName as factory130Name,
  deployments as factory130,
  networkAddresses as factory130Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.3.0/proxy_factory.json'
import {
  contractName as fallbackHandler141Name,
  deployments as fallbackHandler141,
  networkAddresses as fallbackHandler141Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.4.1/compatibility_fallback_handler.json'
import {
  contractName as safe141Name,
  deployments as safe141,
  networkAddresses as safe141Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.4.1/safe.json'
import {
  contractName as safeL2141Name,
  deployments as safeL2141,
  networkAddresses as safeL2141Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.4.1/safe_l2.json'
import {
  contractName as factory141Name,
  deployments as factory141,
  networkAddresses as factory141Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.4.1/safe_proxy_factory.json'
import {
  contractName as fallbackHandler150Name,
  deployments as fallbackHandler150,
  networkAddresses as fallbackHandler150Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.5.0/compatibility_fallback_handler.json'
import {
  contractName as safe150Name,
  deployments as safe150,
  networkAddresses as safe150Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.5.0/safe.json'
import {
  contractName as safeL2150Name,
  deployments as safeL2150,
  networkAddresses as safeL2150Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.5.0/safe_l2.json'
import {
  contractName as factory150Name,
  deployments as factory150,
  networkAddresses as factory150Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.5.0/safe_proxy_factory.json'
import {
  contractName as toL2Setup141Name,
  deployments as toL2Setup141,
  networkAddresses as toL2Setup141Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.4.1/safe_to_l2_setup.json'
import {
  contractName as toL2Setup150Name,
  deployments as toL2Setup150,
  networkAddresses as toL2Setup150Networks,
} from '@safe-global/safe-deployments/dist/assets/v1.5.0/safe_to_l2_setup.json'

// SafeProxyFactory.proxyCreationCode() of each version. safe-deployments
// doesn't include it, so it lives here. The tests pin known addresses for some
// versions; deploying always simulates the call before signing.
const PROXY_CREATION_CODE: Record<keyof typeof ASSETS, Hex> = {
  '1.3.0':
    '0x608060405234801561001057600080fd5b506040516101e63803806101e68339818101604052602081101561003357600080fd5b8101908080519060200190929190505050600073ffffffffffffffffffffffffffffffffffffffff168173ffffffffffffffffffffffffffffffffffffffff1614156100ca576040517f08c379a00000000000000000000000000000000000000000000000000000000081526004018080602001828103825260228152602001806101c46022913960400191505060405180910390fd5b806000806101000a81548173ffffffffffffffffffffffffffffffffffffffff021916908373ffffffffffffffffffffffffffffffffffffffff1602179055505060ab806101196000396000f3fe608060405273ffffffffffffffffffffffffffffffffffffffff600054167fa619486e0000000000000000000000000000000000000000000000000000000060003514156050578060005260206000f35b3660008037600080366000845af43d6000803e60008114156070573d6000fd5b3d6000f3fea2646970667358221220d1429297349653a4918076d650332de1a1068c5f3e07c5c82360c277770b955264736f6c63430007060033496e76616c69642073696e676c65746f6e20616464726573732070726f7669646564',
  '1.4.1':
    '0x608060405234801561001057600080fd5b506040516101e63803806101e68339818101604052602081101561003357600080fd5b8101908080519060200190929190505050600073ffffffffffffffffffffffffffffffffffffffff168173ffffffffffffffffffffffffffffffffffffffff1614156100ca576040517f08c379a00000000000000000000000000000000000000000000000000000000081526004018080602001828103825260228152602001806101c46022913960400191505060405180910390fd5b806000806101000a81548173ffffffffffffffffffffffffffffffffffffffff021916908373ffffffffffffffffffffffffffffffffffffffff1602179055505060ab806101196000396000f3fe608060405273ffffffffffffffffffffffffffffffffffffffff600054167fa619486e0000000000000000000000000000000000000000000000000000000060003514156050578060005260206000f35b3660008037600080366000845af43d6000803e60008114156070573d6000fd5b3d6000f3fea264697066735822122003d1488ee65e08fa41e58e888a9865554c535f2c77126a82cb4c0f917f31441364736f6c63430007060033496e76616c69642073696e676c65746f6e20616464726573732070726f7669646564',
  '1.5.0':
    '0x608060405234801561001057600080fd5b506040516101b63803806101b68339818101604052602081101561003357600080fd5b8101908080519060200190929190505050600073ffffffffffffffffffffffffffffffffffffffff168173ffffffffffffffffffffffffffffffffffffffff1614156100ca576040517f08c379a00000000000000000000000000000000000000000000000000000000081526004018080602001828103825260228152602001806101946022913960400191505060405180910390fd5b806000806101000a81548173ffffffffffffffffffffffffffffffffffffffff021916908373ffffffffffffffffffffffffffffffffffffffff16021790555050607b806101196000396000f3fe608060405260005463a619486e60003560e01c14156024578060601b606c5260206060f35b3660008037600080366000845af43d6000803e806040573d6000fd5b3d6000f3fea2646970667358221220e61834ebd2d8cd909d362bf67c47ef58fd665df38e6dd036ce65611101d072e964736f6c63430007060033496e76616c69642073696e676c65746f6e20616464726573732070726f7669646564',
}

type DeploymentType = 'canonical' | 'eip155' | 'zksync'
type DeploymentAsset = {
  deployments: Partial<Record<DeploymentType, { address: string }>>
  networkAddresses: Record<string, string | string[]>
  /** Path under src/assets in the safe-deployments repository */
  file: string
  /** The contract's name, e.g. SafeProxyFactory */
  name: string
}

const asset = (
  deployments: DeploymentAsset['deployments'],
  networkAddresses: DeploymentAsset['networkAddresses'],
  file: string,
  name: string,
): DeploymentAsset => ({ deployments, networkAddresses, file, name })

/** The safe-deployments release installed; keep in step with package.json (a test checks) */
export const SAFE_DEPLOYMENTS_TAG = 'v1.37.68'

/**
 * Where an address is published in safe-deployments on GitHub, so anyone can check it is
 * official. The canonical address is on line 7 of every file (a test checks).
 */
const sourceUrl = (contract: DeploymentAsset, type: DeploymentType = 'canonical') =>
  `https://github.com/safe-global/safe-deployments/blob/${SAFE_DEPLOYMENTS_TAG}/src/assets/${contract.file}${type === 'canonical' ? '#L7' : ''}`

type VersionAssets = {
  factory: DeploymentAsset
  singleton: DeploymentAsset
  singletonL2: DeploymentAsset
  fallbackHandler: DeploymentAsset
  /** SafeToL2Setup, from 1.4.1 on */
  toL2Setup?: DeploymentAsset
}

const ASSETS: Record<'1.3.0' | '1.4.1' | '1.5.0', VersionAssets> = {
  '1.3.0': {
    factory: asset(factory130, factory130Networks, 'v1.3.0/proxy_factory.json', factory130Name),
    singleton: asset(safe130, safe130Networks, 'v1.3.0/gnosis_safe.json', safe130Name),
    singletonL2: asset(safeL2130, safeL2130Networks, 'v1.3.0/gnosis_safe_l2.json', safeL2130Name),
    fallbackHandler: asset(
      fallbackHandler130,
      fallbackHandler130Networks,
      'v1.3.0/compatibility_fallback_handler.json',
      fallbackHandler130Name,
    ),
  },
  '1.4.1': {
    factory: asset(
      factory141,
      factory141Networks,
      'v1.4.1/safe_proxy_factory.json',
      factory141Name,
    ),
    singleton: asset(safe141, safe141Networks, 'v1.4.1/safe.json', safe141Name),
    singletonL2: asset(safeL2141, safeL2141Networks, 'v1.4.1/safe_l2.json', safeL2141Name),
    fallbackHandler: asset(
      fallbackHandler141,
      fallbackHandler141Networks,
      'v1.4.1/compatibility_fallback_handler.json',
      fallbackHandler141Name,
    ),
    toL2Setup: asset(
      toL2Setup141,
      toL2Setup141Networks,
      'v1.4.1/safe_to_l2_setup.json',
      toL2Setup141Name,
    ),
  },
  '1.5.0': {
    factory: asset(
      factory150,
      factory150Networks,
      'v1.5.0/safe_proxy_factory.json',
      factory150Name,
    ),
    singleton: asset(safe150, safe150Networks, 'v1.5.0/safe.json', safe150Name),
    singletonL2: asset(safeL2150, safeL2150Networks, 'v1.5.0/safe_l2.json', safeL2150Name),
    fallbackHandler: asset(
      fallbackHandler150,
      fallbackHandler150Networks,
      'v1.5.0/compatibility_fallback_handler.json',
      fallbackHandler150Name,
    ),
    toL2Setup: asset(
      toL2Setup150,
      toL2Setup150Networks,
      'v1.5.0/safe_to_l2_setup.json',
      toL2Setup150Name,
    ),
  },
}

/** Chains where this contract is deployed with this deployment type */
const chainsWith = (contract: DeploymentAsset, type: DeploymentType) =>
  Object.entries(contract.networkAddresses)
    .filter(([, types]) => ([] as string[]).concat(types).includes(type))
    .map(([chainId]) => Number(chainId))

export type SafeContracts = {
  label: string
  factory: Address
  singleton: Address
  fallbackHandler: Address
  /** The delegate call made by setup; the zero address for none */
  setupTo: Address
  setupData: Hex
  proxyCreationCode: Hex
  /** Chains where every contract it needs is deployed, per safe-deployments */
  chainIds: number[]
  /** Links to where each default is published in safe-deployments */
  sources: Partial<
    Record<'factory' | 'singleton' | 'fallbackHandler' | 'setupTo' | 'setupData', string>
  >
}

// zkSync derives CREATE2 addresses differently, so its deployments can't be searched
const SEARCHABLE_TYPES: DeploymentType[] = ['canonical', 'eip155']

const toL2SetupAbi = parseAbi(['function setupToL2(address l2Singleton)'])

/** Chains where every one of these contracts is deployed with this type */
const commonChains = (parts: DeploymentAsset[], type: DeploymentType) => {
  const [first, ...rest] = parts.map((part) => new Set(chainsWith(part, type)))
  return [...first].filter((id) => rest.every((set) => set.has(id))).sort((a, b) => a - b)
}

/** The only version offered: the latest release, as in safe-deployments, with Safe{Wallet}'s setup */
export const DEFAULT_SAFE_VERSION = '1.5.0'

const buildVersions = () => {
  const versions: Record<string, SafeContracts> = {}
  const add = (
    id: string,
    label: string,
    parts: DeploymentAsset[],
    type: DeploymentType,
    contracts: Omit<
      SafeContracts,
      'label' | 'chainIds' | 'factory' | 'fallbackHandler' | 'sources'
    > & {
      sources?: SafeContracts['sources']
      factory: DeploymentAsset
      fallbackHandler: DeploymentAsset
    },
  ) => {
    const factory = contracts.factory.deployments[type]?.address as Address | undefined
    const fallbackHandler = contracts.fallbackHandler.deployments[type]?.address as
      Address | undefined
    if (!factory || !fallbackHandler) return
    versions[id] = {
      ...contracts,
      label,
      factory,
      fallbackHandler,
      chainIds: commonChains(parts, type),
      sources: {
        factory: sourceUrl(contracts.factory, type),
        fallbackHandler: sourceUrl(contracts.fallbackHandler, type),
        ...contracts.sources,
      },
    }
  }

  for (const [version, assets] of Object.entries(ASSETS).reverse()) {
    const proxyCreationCode = PROXY_CREATION_CODE[version as keyof typeof ASSETS]
    const l1 = assets.singleton.deployments.canonical?.address as Address | undefined
    const l2 = assets.singletonL2.deployments.canonical?.address as Address | undefined
    const toL2Setup = assets.toL2Setup?.deployments.canonical?.address as Address | undefined

    // What Safe{Wallet} creates: the L1 singleton, switched to the L2 one during setup
    // on every network but Ethereum, so the address is the same on all of them
    if (assets.toL2Setup && l1 && l2 && toL2Setup) {
      add(
        version,
        `Safe ${version}`,
        [
          assets.factory,
          assets.singleton,
          assets.singletonL2,
          assets.fallbackHandler,
          assets.toL2Setup,
        ],
        'canonical',
        {
          factory: assets.factory,
          fallbackHandler: assets.fallbackHandler,
          singleton: l1,
          setupTo: toL2Setup,
          setupData: encodeFunctionData({
            abi: toL2SetupAbi,
            functionName: 'setupToL2',
            args: [l2],
          }),
          proxyCreationCode,
          sources: {
            singleton: sourceUrl(assets.singleton),
            setupTo: sourceUrl(assets.toL2Setup),
            // The data is setupToL2(<the L2 singleton>)
            setupData: sourceUrl(assets.singletonL2),
          },
        },
      )
    }

    // A fixed singleton with no setup call. Still offered for 1.3.0, which has no
    // SafeToL2Setup. For newer versions only the L2 one is kept, hidden, so addresses
    // saved with it still resolve; saved L1 ones carry their singleton and resolve
    // under the version's id
    for (const isL2 of [true, false]) {
      if (assets.toL2Setup && !isL2) continue
      for (const type of SEARCHABLE_TYPES) {
        const singletonAsset = isL2 ? assets.singletonL2 : assets.singleton
        const singleton = singletonAsset.deployments[type]?.address as Address | undefined
        if (!singleton) continue
        const id = `${version}${isL2 ? '-l2' : ''}${type === 'canonical' ? '' : `-${type}`}`
        add(
          id,
          [`Safe ${version}`, isL2 && 'L2', type !== 'canonical' && type]
            .filter(Boolean)
            .join(' · '),
          [assets.factory, singletonAsset, assets.fallbackHandler],
          type,
          {
            factory: assets.factory,
            fallbackHandler: assets.fallbackHandler,
            singleton,
            setupTo: zeroAddress,
            setupData: '0x',
            proxyCreationCode,
            sources: { singleton: sourceUrl(singletonAsset, type) },
          },
        )
      }
    }
  }
  return versions
}

export const SAFE_VERSIONS: Readonly<Record<string, SafeContracts>> = buildVersions()

// Every published address of every contract above, for naming addresses people enter
const CONTRACT_NAMES = new Map(
  Object.entries(ASSETS).flatMap(([version, assets]) =>
    Object.values(assets).flatMap((contract: DeploymentAsset | undefined) =>
      Object.values(contract?.deployments ?? {}).map(
        (deployment) => [deployment.address.toLowerCase(), `${contract!.name} ${version}`] as const,
      ),
    ),
  ),
)

/** The Safe contract published at this address, e.g. "SafeProxyFactory 1.5.0", if any */
export const contractName = (address: string): string | undefined =>
  CONTRACT_NAMES.get(address.toLowerCase())

/** An id from SAFE_VERSIONS, e.g. `1.4.1-l2` or `1.3.0-eip155`; the ids come from safe-deployments */
export type SafeVersion = string
export const isSafeVersion = (value: string): value is SafeVersion =>
  Object.hasOwn(SAFE_VERSIONS, value)

/** The version's contracts; throws a clear error for an unknown id instead of failing later */
export const getSafeVersion = (version: SafeVersion = DEFAULT_SAFE_VERSION): SafeContracts => {
  if (!isSafeVersion(version)) throw new Error(`Unknown Safe version "${version}"`)
  return SAFE_VERSIONS[version]
}
