import { type Address, type Hex, zeroAddress } from 'viem'
import type { SafeConfig } from '@/safe/address'
import type { SafeVersion } from '@/safe/versions'

export type Owner = { address: string }

export type Account = {
  prefix?: string
  suffix?: string
  isCaseSensitive: boolean
  owners: Owner[]
  threshold: number
  // Advanced; missing values fall back to the default Safe version
  safeVersion?: SafeVersion
  factory?: string
  singleton?: string
  /** Empty for no fallback handler */
  fallbackHandler?: string
  setupTo?: string
  setupData?: string
}

/** Turns the form values into the inputs of the address calculation */
export const toSafeConfig = (account: Account): SafeConfig => ({
  owners: account.owners.map((owner) => owner.address as Address),
  threshold: account.threshold,
  version: account.safeVersion,
  factory: (account.factory || undefined) as Address | undefined,
  singleton: (account.singleton || undefined) as Address | undefined,
  // An empty field means no fallback handler, not the version default
  fallbackHandler:
    account.fallbackHandler === undefined
      ? undefined
      : ((account.fallbackHandler || zeroAddress) as Address),
  // Empty setup fields mean no setup call, not the version default (which may have one)
  setupTo:
    account.setupTo === undefined ? undefined : ((account.setupTo || zeroAddress) as Address),
  setupData: account.setupData === undefined ? undefined : ((account.setupData || '0x') as Hex),
})
