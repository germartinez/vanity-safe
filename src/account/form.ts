import { zeroAddress } from 'viem'
import { DEFAULT_SAFE_VERSION, type SafeVersion, getSafeVersion } from '@/safe/versions'

export const SettingsFields = {
  prefix: 'prefix',
  suffix: 'suffix',
  owners: 'owners',
  threshold: 'threshold',
  isCaseSensitive: 'isCaseSensitive',
  // Advanced
  safeVersion: 'safeVersion',
  factory: 'factory',
  singleton: 'singleton',
  fallbackHandler: 'fallbackHandler',
  setupTo: 'setupTo',
  setupData: 'setupData',
} as const

export type SettingsForm = {
  [SettingsFields.prefix]: string
  [SettingsFields.suffix]: string
  [SettingsFields.owners]: { address: string }[]
  [SettingsFields.threshold]: number
  [SettingsFields.isCaseSensitive]: boolean
  [SettingsFields.safeVersion]: SafeVersion
  [SettingsFields.factory]: string
  [SettingsFields.singleton]: string
  [SettingsFields.fallbackHandler]: string
  [SettingsFields.setupTo]: string
  [SettingsFields.setupData]: string
}

/** The contract fields a Safe version fills in */
export const contractDefaults = (version: SafeVersion) => {
  const { factory, singleton, fallbackHandler, setupTo, setupData } = getSafeVersion(version)
  const hasSetupCall = setupTo !== zeroAddress
  return {
    factory,
    singleton,
    fallbackHandler,
    // Empty fields mean no setup call
    setupTo: hasSetupCall ? setupTo : '',
    setupData: hasSetupCall ? setupData : '',
  }
}

export const advancedDefaults = {
  [SettingsFields.safeVersion]: DEFAULT_SAFE_VERSION,
  ...contractDefaults(DEFAULT_SAFE_VERSION),
} satisfies Partial<SettingsForm>

/** A new account, with nothing filled in and the default contracts */
export const blankAccount = (): SettingsForm => ({
  [SettingsFields.prefix]: '',
  [SettingsFields.suffix]: '',
  [SettingsFields.owners]: [{ address: '' }],
  [SettingsFields.threshold]: 1,
  [SettingsFields.isCaseSensitive]: false,
  ...advancedDefaults,
})

/** Whether an account is still a new one: nothing filled in or changed */
export const isBlankAccount = (account: SettingsForm) => {
  const blank = blankAccount()
  return (Object.keys(blank) as (keyof SettingsForm)[]).every((name) =>
    name === SettingsFields.owners
      ? account.owners.length === 1 && !account.owners[0]?.address
      : account[name] === blank[name],
  )
}
