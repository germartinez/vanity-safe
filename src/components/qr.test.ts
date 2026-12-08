import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blankAccount } from '@/account/form'
import { inviteLink } from '@/account/share'
import { MAX_QR_SIZE, drawQr } from './qr'

const ORIGIN = 'https://example.github.io'
const link = (length: number) => `${ORIGIN}/vanity-safe/?invite=${'A'.repeat(length)}`

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: ORIGIN, search: '' } })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('drawQr', () => {
  it('draws a short link, dark squares as one path', () => {
    const qr = drawQr(link(100))
    expect(qr?.size).toBeLessThanOrEqual(MAX_QR_SIZE)
    expect(qr?.path).toMatch(/^(M\d+ \d+h1v1h-1z)+$/)
  })

  const contract = '0x3333333333333333333333333333333333333333'
  const threeSigners = {
    ...blankAccount(),
    prefix: '0xc0ffee',
    suffix: 'beef',
    owners: [1, 2, 3].map((i) => ({ address: `0x${`${i}`.repeat(40)}` })),
    threshold: 2,
  }

  it('draws an ordinary invite: three signers and a changed contract', () => {
    expect(drawQr(inviteLink(threeSigners))).toBeDefined()
    expect(drawQr(inviteLink({ ...threeSigners, singleton: contract }))).toBeDefined()
  })

  it('skips an invite with every contract changed and a setup call', () => {
    const invite = inviteLink({
      ...threeSigners,
      factory: contract,
      singleton: contract,
      fallbackHandler: contract,
      setupTo: contract,
      setupData: `0x${'ab'.repeat(36)}`,
    })
    expect(drawQr(invite)).toBeUndefined()
  })

  it('skips a link too long to scan at its size', () => {
    expect(drawQr(link(1000))).toBeUndefined()
  })

  it('skips a link too long for any QR code, without throwing', () => {
    expect(() => drawQr(link(5000))).not.toThrow()
    expect(drawQr(link(5000))).toBeUndefined()
  })
})
