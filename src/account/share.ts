import { getAddress, isAddress } from 'viem'
import { readStored, writeStored } from '@/lib/storage'
import { type Account, toSafeConfig } from './account'
import { contractDefaults } from './form'
import {
  validateAddress,
  validateContractAddress,
  validateHexData,
  validateHexString,
  validateOptionalAddress,
  validatePattern,
  validateSetupCall,
} from './validation'
import { type SafeConfig, createSafeAddressPredictor, getSafeCreate2Hashes } from '@/safe/address'
import {
  DEFAULT_SAFE_VERSION,
  type SafeVersion,
  getSafeVersion,
  isSafeVersion,
} from '@/safe/versions'

// Searching on more devices without any server. A Safe's address comes only from public
// values, so another device can search for it and can't take anything; a result proves
// itself by recomputing the address.
//
// - An invite link carries the search settings. The other device fills its form with
//   them and searches from its own random start, so the devices are very unlikely to
//   repeat each other's work (each starts somewhere among 2^52 nonces).
// - A result link carries the found nonce and settings back. This device recomputes the
//   address, checks the pattern, and only adds it if it invited help for that exact Safe,
//   so a stranger's link can't slip someone else's Safe into the list.

/** The search settings, as the form holds them */
export type SharedSearch = {
  prefix: string
  suffix: string
  isCaseSensitive: boolean
  owners: { address: string }[]
  threshold: number
  safeVersion?: string
  factory?: string
  singleton?: string
  fallbackHandler?: string
  setupTo?: string
  setupData?: string
}

/** A found address and everything needed to check and deploy it */
export type SharedResult = {
  address: string
  nonce: number
  prefix: string
  suffix: string
  isCaseSensitive: boolean
  config: SafeConfig
}

export type ShareLink =
  | { kind: 'invite'; search: SharedSearch }
  | { kind: 'result'; result: SharedResult }
  | { kind: 'invalid' }

const INVITE_PARAM = 'invite'
const RESULT_PARAM = 'result'

// Base64url of UTF-8 JSON: compact, and safe in a URL and a QR code
const encode = (value: unknown) => {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const decode = (text: string): unknown => {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

/** This page's address with one link parameter, opening the Generate view */
const pageLink = (param: string, value: unknown) => {
  const url = new URL(import.meta.env.BASE_URL, window.location.origin)
  url.search = new URLSearchParams({ [param]: encode(value) }).toString()
  return url.toString()
}

const CONTRACT_FIELDS = ['factory', 'singleton', 'fallbackHandler', 'setupTo', 'setupData'] as const

// Only the fields a search uses. Contract fields that match the Safe version's published
// defaults are left out, which keeps the link (and its QR code) short; the other device
// fills them back in from the same version
const pickSearch = (search: SharedSearch): SharedSearch => {
  const version = isSafeVersion(search.safeVersion ?? '')
    ? search.safeVersion
    : DEFAULT_SAFE_VERSION
  const defaults = contractDefaults(version as SafeVersion)
  const picked: SharedSearch = {
    prefix: search.prefix,
    suffix: search.suffix,
    isCaseSensitive: search.isCaseSensitive,
    owners: search.owners.map(({ address }) => ({ address })),
    threshold: search.threshold,
    safeVersion: version,
  }
  for (const field of CONTRACT_FIELDS) {
    const value = search[field]
    if (value !== undefined && value.toLowerCase() !== defaults[field].toLowerCase())
      picked[field] = value
  }
  return picked
}

/** A shared search with the version's default contracts filled back in */
const expandSearch = (search: SharedSearch): SharedSearch => ({
  ...contractDefaults((search.safeVersion ?? DEFAULT_SAFE_VERSION) as SafeVersion),
  ...search,
})

export const inviteLink = (search: SharedSearch) => pageLink(INVITE_PARAM, pickSearch(search))

export const resultLink = (result: SharedResult) => pageLink(RESULT_PARAM, result)

// Links come from anywhere: every field is checked before anything uses it
const isHexOrEmpty = (value: unknown, withPrefix: boolean) =>
  typeof value === 'string' && (withPrefix ? /^(0x[0-9a-fA-F]*)?$/ : /^[0-9a-fA-F]*$/).test(value)
const isString = (value: unknown): value is string => typeof value === 'string'
const isAddressLike = (value: unknown) => isString(value) && /^0x[0-9a-fA-F]{40}$/.test(value)

/**
 * Whether an invite's settings would pass the form's own checks, read with the version's
 * default contracts filled in. An invite opens with its settings locked, so one the form
 * would reject would leave nothing to do but reset it
 */
const isSharedSearch = (value: unknown): value is SharedSearch => {
  const search = value as Record<string, unknown> | null
  if (!search || typeof search !== 'object') return false
  const { prefix, suffix, owners, threshold, safeVersion } = search
  if (!isString(prefix) || validateHexString(true, prefix) !== true) return false
  if (!isString(suffix) || validateHexString(false, suffix) !== true) return false
  if (validatePattern(prefix, suffix) !== true) return false
  if (typeof search.isCaseSensitive !== 'boolean') return false
  if (!Array.isArray(owners) || owners.length === 0) return false
  const addresses = owners.map((owner: unknown) => (owner as { address?: unknown })?.address)
  if (!addresses.every((address) => isString(address) && validateAddress(address) === true))
    return false
  // Safe.setup reverts on a repeated signer
  if (new Set(addresses.map((address) => (address as string).toLowerCase())).size !== owners.length)
    return false
  if (!Number.isInteger(threshold) || (threshold as number) < 1) return false
  if ((threshold as number) > owners.length) return false
  if (safeVersion !== undefined && !(isString(safeVersion) && isSafeVersion(safeVersion)))
    return false
  const contracts = {
    ...contractDefaults((safeVersion ?? DEFAULT_SAFE_VERSION) as SafeVersion),
    ...search,
  }
  const { factory, singleton, fallbackHandler, setupTo, setupData } = contracts as Record<
    string,
    unknown
  >
  return (
    isString(factory) &&
    validateContractAddress(factory) === true &&
    isString(singleton) &&
    validateContractAddress(singleton) === true &&
    isString(fallbackHandler) &&
    validateOptionalAddress(fallbackHandler) === true &&
    isString(setupTo) &&
    validateOptionalAddress(setupTo) === true &&
    isString(setupData) &&
    validateHexData(setupData) === true &&
    validateSetupCall(setupTo, setupData) === true
  )
}

/** Only the fields a result's Safe is built from, so nothing else in a link is kept */
const SAFE_CONFIG_FIELDS = [
  'owners',
  'threshold',
  'version',
  'factory',
  'singleton',
  'fallbackHandler',
  'setupTo',
  'setupData',
] as const

const isSharedResult = (value: unknown): value is SharedResult => {
  const result = value as SharedResult | null
  const config = result?.config
  return (
    !!result &&
    isAddress(result.address ?? '', { strict: false }) &&
    Number.isSafeInteger(result.nonce) &&
    result.nonce >= 0 &&
    isHexOrEmpty(result.prefix, true) &&
    isHexOrEmpty(result.suffix, false) &&
    typeof result.isCaseSensitive === 'boolean' &&
    !!config &&
    Array.isArray(config.owners) &&
    config.owners.length > 0 &&
    config.owners.every((owner) => isAddress(owner, { strict: false })) &&
    Number.isInteger(config.threshold) &&
    config.threshold >= 1 &&
    config.threshold <= config.owners.length &&
    (config.version === undefined || isSafeVersion(config.version)) &&
    [config.factory, config.singleton, config.fallbackHandler, config.setupTo].every(
      (field) => field === undefined || isAddressLike(field),
    ) &&
    (config.setupData === undefined || validateHexData(config.setupData) === true)
  )
}

/** A checked result with only the fields it's made of */
const pickResult = (result: SharedResult): SharedResult => ({
  address: result.address,
  nonce: result.nonce,
  prefix: result.prefix,
  suffix: result.suffix,
  isCaseSensitive: result.isCaseSensitive,
  config: Object.fromEntries(
    SAFE_CONFIG_FIELDS.filter((field) => result.config[field] !== undefined).map((field) => [
      field,
      result.config[field],
    ]),
  ) as SafeConfig,
})

/** The share link in a page address's query (`?invite=…` or `?result=…`), if any */
export const parseShareLink = (query: string): ShareLink | undefined => {
  const params = new URLSearchParams(query)
  const invite = params.get(INVITE_PARAM)
  const result = params.get(RESULT_PARAM)
  try {
    if (invite) {
      const search = decode(invite)
      // Only the known fields, so nothing else from the link reaches the form
      return isSharedSearch(search)
        ? { kind: 'invite', search: expandSearch(pickSearch(search)) }
        : { kind: 'invalid' }
    }
    if (result) {
      const found = decode(result)
      return isSharedResult(found)
        ? { kind: 'result', result: pickResult(found) }
        : { kind: 'invalid' }
    }
  } catch {
    return { kind: 'invalid' }
  }
  return undefined
}

/** The link this page was opened with, if any */
export const readShareLink = () => parseShareLink(window.location.search)

/** Takes the link parameter out of the address bar, so a reload doesn't apply it again */
export const clearShareLink = () => {
  const url = new URL(window.location.href)
  url.search = ''
  window.history.replaceState(window.history.state, '', url)
}

/** Whether an address has the pattern; with case on, against its EIP-55 checksum casing */
export const matchesPattern = (
  address: string,
  prefix: string,
  suffix: string,
  isCaseSensitive: boolean,
) => {
  const hex = (isCaseSensitive ? getAddress(address) : address.toLowerCase()).slice(2)
  const start = prefix.replace(/^0x/, '')
  const end = suffix
  const want = (part: string) => (isCaseSensitive ? part : part.toLowerCase())
  return hex.startsWith(want(start)) && hex.endsWith(want(end))
}

/** Whether a result is genuine: its nonce gives its address, and the address has the pattern */
export const verifyResult = (result: SharedResult) => {
  try {
    const address = createSafeAddressPredictor(result.config)(BigInt(result.nonce))
    return (
      address.toLowerCase() === result.address.toLowerCase() &&
      matchesPattern(address, result.prefix, result.suffix, result.isCaseSensitive)
    )
  } catch {
    return false
  }
}

/** Two configurations give the same Safe when they hash the same way */
const safeKey = (config: SafeConfig) => {
  const { factory, initializerHash, bytecodeHash } = getSafeCreate2Hashes(config)
  return `${factory.toLowerCase()}:${initializerHash}:${bytecodeHash}`
}

// The Safes this device asked for help with, so only their results are taken. Saved, as a
// result can arrive after a reload
const INVITES_KEY = 'vanity-safe:invites'
const MAX_INVITES = 20

const readInvites = (): string[] => {
  const stored = readStored(INVITES_KEY)
  return Array.isArray(stored) ? stored.filter((key) => typeof key === 'string') : []
}

/** Remembers that this device invited help for this Safe */
export const rememberInvite = (search: SharedSearch) => {
  let key: string
  try {
    key = safeKey(toSafeConfig(search as Account))
  } catch {
    // Settings that give no Safe, e.g. for a moment after a reset while the form still
    // counts as valid: nothing to remember, and nothing to break the page over
    return
  }
  const invites = [key, ...readInvites().filter((other) => other !== key)].slice(0, MAX_INVITES)
  writeStored(INVITES_KEY, invites)
}

/** Whether this device invited help for the Safe a result is for */
export const isInvitedSafe = (config: SafeConfig) => {
  try {
    return readInvites().includes(safeKey(config))
  } catch {
    return false
  }
}

/**
 * A result to share. Config fields that are missing or match the version's published
 * contracts are left out, so the link stays short; reading it fills them back in the same
 * way, so the address is unchanged
 */
export const toSharedResult = (result: SharedResult): SharedResult => {
  const contracts = getSafeVersion(result.config.version)
  const config = Object.fromEntries(
    Object.entries(result.config).filter(([field, value]) => {
      if (value === undefined) return false
      const standard = (contracts as unknown as Record<string, unknown>)[field]
      return !(
        typeof value === 'string' &&
        typeof standard === 'string' &&
        value.toLowerCase() === standard.toLowerCase()
      )
    }),
  ) as SafeConfig
  // Only these: a saved account carries more, such as where it's deployed
  const { address, nonce, prefix, suffix, isCaseSensitive } = result
  return { address, nonce, prefix, suffix, isCaseSensitive, config }
}
