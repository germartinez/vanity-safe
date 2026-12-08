import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { zeroAddress } from 'viem'
import { safeStorage } from '@/lib/storage'
import type { SafeConfig } from '@/safe/address'
import { DEFAULT_SAFE_VERSION, isSafeVersion } from '@/safe/versions'

/** An address a search found, with everything needed to deploy it later */
export type Finding = {
  address: string
  nonce: number
  config: SafeConfig
  /** The pattern searched for: prefix with 0x, suffix without */
  prefix: string
  suffix: string
  isCaseSensitive: boolean
  /** Milliseconds since the epoch */
  foundAt: number
  /** How long the search ran, pauses excluded; missing for finds saved before it was kept */
  searchMs?: number
  /** Generated for another device's invite, so it can be sent back to that device */
  isForInvite?: boolean
  /** Where it's deployed, by chain ID, with the transaction when it was deployed from here */
  deployments?: Record<number, { hash?: string }>
}

type FindingsState = {
  /** Newest first */
  findings: Finding[]
  /** The address found most recently in this visit; not saved */
  latestAddress?: string
  add: (finding: Finding) => void
  /** A new search started: the last find becomes an ordinary row */
  clearLatest: () => void
  /** Remembers that an address is deployed on a network */
  addDeployment: (address: string, chainId: number, hash?: string) => void
  remove: (address: string) => void
}

/** Drops stored entries this version can't show, e.g. a Safe version safe-deployments dropped */
const isUsable = (value: unknown): value is Finding => {
  const finding = value as Finding | null
  return (
    typeof finding?.address === 'string' &&
    typeof finding.nonce === 'number' &&
    typeof finding.prefix === 'string' &&
    typeof finding.suffix === 'string' &&
    Array.isArray(finding.config?.owners) &&
    isSafeVersion(finding.config.version ?? DEFAULT_SAFE_VERSION)
  )
}

const isSame = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

export const useFindingsStore = create<FindingsState>()(
  persist(
    (set) => ({
      findings: [],
      // The address already pins every parameter, so finding it again moves it to the top
      add: (finding) =>
        set(({ findings }) => {
          // Where it's deployed stays true however often it's found
          const deployments = findings.find((f) => isSame(f.address, finding.address))?.deployments
          return {
            findings: [
              deployments ? { ...finding, deployments } : finding,
              ...findings.filter((f) => !isSame(f.address, finding.address)),
            ],
            latestAddress: finding.address,
          }
        }),
      addDeployment: (address, chainId, hash) =>
        set(({ findings }) => ({
          findings: findings.map((f) => {
            if (!isSame(f.address, address)) return f
            // Finding it already deployed doesn't lose the transaction saved earlier
            const deployment = hash ? { hash } : (f.deployments?.[chainId] ?? {})
            return { ...f, deployments: { ...f.deployments, [chainId]: deployment } }
          }),
        })),
      clearLatest: () => set({ latestAddress: undefined }),
      remove: (address) =>
        set(({ findings }) => ({ findings: findings.filter((f) => !isSame(f.address, address)) })),
    }),
    {
      name: 'vanity-safe:findings',
      version: 2,
      storage: createJSONStorage(() => safeStorage),
      // Version 1 left "no setup call" implicit. Newer Safe versions now default to
      // one, so spell it out or those addresses would resolve to different parameters
      migrate: (persisted, version) => {
        const state = persisted as { findings?: Finding[] } | undefined
        if (version < 2 && Array.isArray(state?.findings)) {
          for (const finding of state.findings) {
            if (!finding?.config) continue
            finding.config.setupTo ??= zeroAddress
            finding.config.setupData ??= '0x'
          }
        }
        return state as FindingsState
      },
      partialize: ({ findings }) => ({ findings }),
      merge: (persisted, current) => {
        const stored = (persisted as { findings?: unknown } | undefined)?.findings
        return { ...current, findings: Array.isArray(stored) ? stored.filter(isUsable) : [] }
      },
    },
  ),
)
