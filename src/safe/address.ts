// What a Safe is made of, and the address that gives

import {
  type Address,
  type Hex,
  concatHex,
  encodeAbiParameters,
  encodeFunctionData,
  getAddress,
  getContractAddress,
  keccak256,
  parseAbi,
  zeroAddress,
} from 'viem'
import { type SafeVersion, getSafeVersion } from './versions'

const safeAbi = parseAbi([
  'function setup(address[] _owners, uint256 _threshold, address to, bytes data, address fallbackHandler, address paymentToken, uint256 payment, address paymentReceiver)',
])

export type SafeConfig = {
  owners: Address[]
  threshold: number
  /** Picks the proxy creation code and the default contracts */
  version?: SafeVersion
  factory?: Address
  singleton?: Address
  /** Zero address for none */
  fallbackHandler?: Address
  /** Optional delegate call made by setup, e.g. to enable modules */
  setupTo?: Address
  setupData?: Hex
}

/** Fills in the version's defaults */
export const resolveSafeConfig = (config: SafeConfig) => {
  const version = getSafeVersion(config.version)
  return {
    owners: config.owners,
    threshold: config.threshold,
    factory: config.factory ?? version.factory,
    singleton: config.singleton ?? version.singleton,
    fallbackHandler: config.fallbackHandler ?? version.fallbackHandler,
    setupTo: config.setupTo ?? version.setupTo,
    setupData: config.setupData ?? version.setupData,
    proxyCreationCode: version.proxyCreationCode,
  }
}

// Casing is validated in the form; normalise so encoding never throws
const normalise = (address: Address) => getAddress(address.toLowerCase())

/** The `initializer` passed to SafeProxyFactory.createProxyWithNonce. */
export const encodeSafeSetup = (config: SafeConfig): Hex => {
  const { owners, threshold, setupTo, setupData, fallbackHandler } = resolveSafeConfig(config)
  return encodeFunctionData({
    abi: safeAbi,
    functionName: 'setup',
    args: [
      owners.map(normalise),
      BigInt(threshold),
      normalise(setupTo),
      setupData,
      normalise(fallbackHandler),
      zeroAddress,
      0n,
      zeroAddress,
    ],
  })
}

/** The parts of the CREATE2 input that don't depend on the salt nonce */
export const getSafeCreate2Hashes = (config: SafeConfig) => {
  const { factory, singleton, proxyCreationCode } = resolveSafeConfig(config)
  return {
    factory: normalise(factory),
    initializerHash: keccak256(encodeSafeSetup(config)),
    bytecodeHash: keccak256(
      concatHex([
        proxyCreationCode,
        encodeAbiParameters([{ type: 'address' }], [normalise(singleton)]),
      ]),
    ),
  }
}

/**
 * Returns a function that maps a salt nonce to the address the Safe proxy
 * factory would deploy to. Readable reference implementation; the search
 * loop uses the byte-level version in search/safeSearch.ts.
 */
export const createSafeAddressPredictor = (config: SafeConfig) => {
  const { factory, initializerHash, bytecodeHash } = getSafeCreate2Hashes(config)

  return (saltNonce: bigint): Address =>
    getContractAddress({
      opcode: 'CREATE2',
      from: factory,
      bytecodeHash,
      salt: keccak256(
        concatHex([initializerHash, encodeAbiParameters([{ type: 'uint256' }], [saltNonce])]),
      ),
    })
}
