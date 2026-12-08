import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blankAccount, contractDefaults } from './form'
import { type Account, toSafeConfig } from './account'
import { type SafeConfig, createSafeAddressPredictor, resolveSafeConfig } from '@/safe/address'
import { DEFAULT_SAFE_VERSION } from '@/safe/versions'
import {
  type SharedSearch,
  inviteLink,
  isInvitedSafe,
  matchesPattern,
  parseShareLink,
  rememberInvite,
  resultLink,
  toSharedResult,
  verifyResult,
} from './share'

const config: SafeConfig = {
  owners: ['0x1111111111111111111111111111111111111111'],
  threshold: 1,
}
const nonce = 42
const address = createSafeAddressPredictor(config)(BigInt(nonce))
// A pattern this address really has: its own first and last two characters
const prefix = address.slice(0, 4).toLowerCase()
const suffix = address.slice(-2).toLowerCase()

describe('matchesPattern', () => {
  it('compares without case unless asked', () => {
    expect(matchesPattern(address, prefix, suffix, false)).toBe(true)
    expect(matchesPattern(address, '0xffff', '', false)).toBe(address.slice(2, 6) === 'ffff')
  })

  it('compares against the checksum casing when case sensitive', () => {
    const checksummed = address.slice(0, 6)
    expect(matchesPattern(address, checksummed, '', true)).toBe(true)
    const flipped = `0x${[...checksummed.slice(2)].map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join('')}`
    // Only differs when the four characters have letters in them
    if (/[a-f]/i.test(checksummed.slice(2)))
      expect(matchesPattern(address, flipped, '', true)).toBe(false)
  })
})

describe('verifyResult', () => {
  const result = toSharedResult({
    address,
    nonce,
    prefix,
    suffix,
    isCaseSensitive: false,
    config,
  })

  it('accepts a genuine result', () => {
    expect(verifyResult(result)).toBe(true)
  })

  it('rejects a result whose nonce gives another address', () => {
    expect(verifyResult({ ...result, nonce: nonce + 1 })).toBe(false)
  })

  it('rejects a result for other signers', () => {
    const other = { ...config, owners: ['0x2222222222222222222222222222222222222222' as const] }
    expect(verifyResult({ ...result, config: other })).toBe(false)
  })

  it('rejects a result without the pattern it claims', () => {
    const wrong = address.slice(2, 4) === 'ff' ? '0xee' : '0xff'
    expect(verifyResult({ ...result, prefix: wrong })).toBe(false)
  })
})

describe('toSharedResult', () => {
  it('leaves out default contracts without changing the address', () => {
    const full: SafeConfig = { ...config, ...resolveSafeConfig(config), version: '1.5.0' }
    const shared = toSharedResult({
      address,
      nonce,
      prefix,
      suffix,
      isCaseSensitive: false,
      config: full,
    })
    expect(Object.keys(shared.config).sort()).toEqual(['owners', 'threshold', 'version'])
    expect(verifyResult(shared)).toBe(true)
  })
})

// ——— Links, end to end ———

const ALICE = '0x1111111111111111111111111111111111111111'
const BOB = '0x2222222222222222222222222222222222222222'
const OTHER_CONTRACT = '0x3333333333333333333333333333333333333333'

/** The form's values for a search, as the Generate page holds them */
const formValues = (changes: Partial<SharedSearch> = {}): SharedSearch => ({
  ...blankAccount(),
  prefix: '0xabc',
  owners: [{ address: ALICE }],
  ...changes,
})

/** Builds a link the way a payload of our own choosing would look */
const rawLink = (param: 'invite' | 'result', payload: unknown) => {
  const json = new TextEncoder().encode(JSON.stringify(payload))
  const base64 = btoa(String.fromCharCode(...json))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  return `?${param}=${base64}`
}

const queryOf = (link: string) => new URL(link).search
const payloadOf = (link: string, param: string) => {
  const text = new URL(link).searchParams.get(param)!
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))))
}
const addressFor = (search: SharedSearch, salt: bigint) =>
  createSafeAddressPredictor(toSafeConfig(search as Account))(salt)

// A plain in-memory localStorage, or one that refuses like a blocked site's
const memoryStorage = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  }
}

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: 'https://example.test', search: '' } })
  vi.stubGlobal('localStorage', memoryStorage())
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('invite links', () => {
  it('opens the Generate page with the search in one parameter', () => {
    const url = new URL(inviteLink(formValues()))
    expect(url.origin + url.pathname).toBe('https://example.test/')
    expect([...url.searchParams.keys()]).toEqual(['invite'])
    // Base64url: nothing that needs escaping in a URL or bloats a QR code
    expect(url.searchParams.get('invite')).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('reads back the same settings', () => {
    const search = formValues({ suffix: 'dEf', isCaseSensitive: true, threshold: 2 })
    search.owners = [{ address: ALICE }, { address: BOB }]
    const opened = parseShareLink(queryOf(inviteLink(search)))
    expect(opened).toEqual({ kind: 'invite', search })
  })

  it('leaves out the version’s default contracts, and fills them back in', () => {
    const link = inviteLink(formValues())
    expect(Object.keys(payloadOf(link, 'invite')).sort()).toEqual(
      ['isCaseSensitive', 'owners', 'prefix', 'safeVersion', 'suffix', 'threshold'].sort(),
    )
    const opened = parseShareLink(queryOf(link))
    expect(opened?.kind === 'invite' && opened.search).toMatchObject(
      contractDefaults(DEFAULT_SAFE_VERSION),
    )
  })

  it('keeps changed contracts, including a setup call that was cleared', () => {
    const search = formValues({ singleton: OTHER_CONTRACT, setupTo: '', setupData: '' })
    const link = inviteLink(search)
    expect(payloadOf(link, 'invite')).toMatchObject({
      singleton: OTHER_CONTRACT,
      setupTo: '',
      setupData: '',
    })
    const opened = parseShareLink(queryOf(link))
    expect(opened?.kind === 'invite' && opened.search).toEqual(search)
  })

  it('gives the same Safe on both devices', () => {
    for (const changes of [{}, { setupTo: '', setupData: '' }, { fallbackHandler: '' }]) {
      const search = formValues(changes)
      const opened = parseShareLink(queryOf(inviteLink(search)))
      if (opened?.kind !== 'invite') throw new Error('not an invite')
      expect(addressFor(opened.search, 7n)).toBe(addressFor(search, 7n))
    }
  })

  it('drops anything else the link carries', () => {
    const opened = parseShareLink(rawLink('invite', { ...formValues(), extra: 'x' }))
    expect(opened?.kind === 'invite' && 'extra' in opened.search).toBe(false)
  })

  // Each of these opens locked and could never be generated, so the link is refused
  it.each([
    ['a repeated signer', { owners: [{ address: ALICE }, { address: ALICE.toUpperCase() }] }],
    ['the zero address as a signer', { owners: [{ address: `0x${'0'.repeat(40)}` }] }],
    ['a signer with a wrong checksum', { owners: [{ address: `0xAbCd${'1'.repeat(36)}` }] }],
    ['no signers', { owners: [] }],
    ['a threshold above the signers', { threshold: 2 }],
    ['a threshold of zero', { threshold: 0 }],
    ['a fractional threshold', { threshold: 1.5 }],
    ['no pattern', { prefix: '', suffix: '' }],
    ['a pattern longer than an address', { prefix: `0x${'a'.repeat(30)}`, suffix: 'b'.repeat(11) }],
    ['a prefix without 0x', { prefix: 'abc' }],
    ['a suffix with 0x', { suffix: '0xabc' }],
    ['an unknown Safe version', { safeVersion: '9.9.9' }],
    ['a factory that isn’t an address', { factory: 'nope' }],
    ['the zero address as the singleton', { singleton: `0x${'0'.repeat(40)}` }],
    ['setup data in half bytes', { setupData: '0xabc' }],
    ['setup data with nothing to call', { setupTo: '', setupData: '0x1234' }],
  ])('refuses %s', (_, changes) => {
    expect(parseShareLink(rawLink('invite', formValues(changes as Partial<SharedSearch>)))).toEqual(
      {
        kind: 'invalid',
      },
    )
  })

  it.each([
    ['cut-off text', '?invite=eyJwcmVmaXgiOi'],
    ['text that isn’t base64', '?invite=%%%'],
    ['base64 that isn’t JSON', `?invite=${btoa('not json')}`],
    ['JSON that isn’t an object', rawLink('invite', 'hello')],
    ['null', rawLink('invite', null)],
  ])('refuses %s', (_, query) => {
    expect(parseShareLink(query)).toEqual({ kind: 'invalid' })
  })

  it('finds nothing without a link', () => {
    expect(parseShareLink('')).toBeUndefined()
    expect(parseShareLink('?other=1')).toBeUndefined()
  })
})

describe('result links', () => {
  // What the helping device saves when it finds an address for an opened invite
  const opened = () => {
    const link = parseShareLink(queryOf(inviteLink(formValues())))
    if (link?.kind !== 'invite') throw new Error('not an invite')
    return link.search
  }
  // Its pattern is the address's own first character, so it really has it
  const found = (search: SharedSearch, salt = 5) => {
    const address = addressFor(search, BigInt(salt))
    return {
      address,
      nonce: salt,
      prefix: address.slice(0, 3).toLowerCase(),
      suffix: '',
      isCaseSensitive: false,
      config: toSafeConfig(search as Account),
    }
  }

  it('reads back a result that checks out', () => {
    const result = toSharedResult(found(opened()))
    const back = parseShareLink(queryOf(resultLink(result)))
    expect(back).toEqual({ kind: 'result', result })
    expect(back?.kind === 'result' && verifyResult(back.result)).toBe(true)
  })

  it('is only taken by the device that asked for that Safe', () => {
    const search = formValues()
    // The inviting device remembers the Safe when it shows its link
    rememberInvite(search)
    const back = parseShareLink(queryOf(resultLink(toSharedResult(found(opened())))))
    if (back?.kind !== 'result') throw new Error('not a result')
    expect(isInvitedSafe(back.result.config)).toBe(true)
    // Another Safe, e.g. a stranger's link, isn't taken
    const stranger = toSharedResult(found(formValues({ owners: [{ address: BOB }] })))
    expect(isInvitedSafe(stranger.config)).toBe(false)
  })

  it('remembers invites for the visit when storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    rememberInvite(formValues())
    expect(isInvitedSafe(toSafeConfig(formValues() as Account))).toBe(true)
  })

  it('ignores settings that give no Safe, instead of throwing', () => {
    expect(() => rememberInvite(formValues({ owners: [{ address: '' }] }))).not.toThrow()
  })

  it('keeps the latest 20 invites', () => {
    const searches = Array.from({ length: 21 }, (_, i) =>
      formValues({ owners: [{ address: `0x${(i + 16).toString(16).padStart(40, '0')}` }] }),
    )
    for (const search of searches) rememberInvite(search)
    expect(isInvitedSafe(toSafeConfig(searches[0] as Account))).toBe(false)
    expect(isInvitedSafe(toSafeConfig(searches[20] as Account))).toBe(true)
    expect(isInvitedSafe(toSafeConfig(searches[1] as Account))).toBe(true)
  })

  it('drops anything else the link carries', () => {
    const result = toSharedResult(found(opened()))
    const back = parseShareLink(
      rawLink('result', { ...result, extra: 1, config: { ...result.config, extra: 2 } }),
    )
    expect(back).toEqual({ kind: 'result', result })
  })

  it.each([
    ['a nonce past exact numbers', { nonce: 2 ** 53 }],
    ['a negative nonce', { nonce: -1 }],
    ['an address that isn’t one', { address: '0x12' }],
    ['a threshold above the signers', { config: { owners: [ALICE], threshold: 2 } }],
    [
      'a contract that isn’t an address',
      { config: { owners: [ALICE], threshold: 1, factory: 'x' } },
    ],
    ['setup data in half bytes', { config: { owners: [ALICE], threshold: 1, setupData: '0xabc' } }],
    ['an unknown Safe version', { config: { owners: [ALICE], threshold: 1, version: '0.1.0' } }],
  ])('refuses %s', (_, changes) => {
    const result = toSharedResult(found(opened()))
    expect(parseShareLink(rawLink('result', { ...result, ...changes }))).toEqual({
      kind: 'invalid',
    })
  })

  it('reads a forged result, which then fails its check', () => {
    const result = toSharedResult(found(opened()))
    const back = parseShareLink(rawLink('result', { ...result, nonce: result.nonce + 1 }))
    expect(back?.kind === 'result' && verifyResult(back.result)).toBe(false)
  })
})
