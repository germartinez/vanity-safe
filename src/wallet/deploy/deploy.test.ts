import { type EIP1193Provider, encodeAbiParameters } from 'viem'
import { describe, expect, it, vi } from 'vitest'
import { deploySafe, findDeployment } from './deploy'
import { type SafeConfig, createSafeAddressPredictor } from '@/safe/address'

const config: SafeConfig = {
  owners: ['0x1111111111111111111111111111111111111111'],
  threshold: 1,
}
const expectedAddress = createSafeAddressPredictor(config)(1n)
const hash = `0x${'ab'.repeat(32)}`

/** A wallet on Sepolia; each method answers with its value, or throws it if it's an error */
const deployWith = (answers: Record<string, unknown>) => {
  const all: Record<string, unknown> = {
    eth_requestAccounts: ['0x2222222222222222222222222222222222222222'],
    eth_chainId: '0xaa36a7',
    eth_call: encodeAbiParameters([{ type: 'address' }], [expectedAddress]),
    eth_sendTransaction: hash,
    ...answers,
  }
  const request = async ({ method, params }: { method: string; params?: unknown[] }) => {
    if (method === 'eth_getCode' && !('eth_getCode' in answers)) {
      return params?.[0] === expectedAddress ? '0x' : '0x60'
    }
    const answer = all[method]
    if (answer === undefined) throw new Error(`Unexpected ${method}`)
    if (answer instanceof Error) throw answer
    return answer
  }
  vi.spyOn(console, 'error').mockImplementation(() => {})
  return deploySafe({
    provider: { request } as unknown as EIP1193Provider,
    config,
    saltNonce: 1,
    expectedAddress,
    onStep: () => {},
  })
}

const rpcDown = Object.assign(new Error('Failed to fetch'), { code: 4200 })

describe('deploySafe errors', () => {
  it("names the wallet's RPC when the contracts can't be read, and asks no other", async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    await expect(deployWith({ eth_getCode: rpcDown })).rejects.toThrow(
      /^Your wallet's RPC for Sepolia failed: .*Nothing was sent\. Change the RPC URL for Sepolia/s,
    )
    expect(fetch).not.toHaveBeenCalled()
  })

  it("doesn't blame the RPC for a revert", async () => {
    const revert = Object.assign(new Error('execution reverted'), { code: 3, data: '0x' })
    await expect(deployWith({ eth_call: revert })).rejects.toThrow(
      /^Simulating the deployment on Sepolia failed/,
    )
  })

  it('says the transaction was sent when only its result is unreadable', async () => {
    vi.useFakeTimers()
    const outcome = expect(
      deployWith({ eth_getTransactionReceipt: rpcDown, eth_blockNumber: rpcDown }),
    ).rejects.toThrow(/^The transaction was sent \(0xabab.*wallet's RPC for Sepolia/)
    // viem keeps asking for three minutes
    await vi.advanceTimersByTimeAsync(200_000)
    await outcome
    vi.useRealTimers()
  })

  it("doesn't blame the RPC when the person rejects", async () => {
    const rejected = Object.assign(new Error('User rejected'), { code: 4001 })
    await expect(deployWith({ eth_sendTransaction: rejected })).rejects.toThrow(
      'The request was rejected in the wallet.',
    )
  })
})

describe('findDeployment', () => {
  const factoryLog = (account: string) => ({
    address: '0x14F2982D601c9458F93bd70B218933A6f8165e7b',
    topics: [`0x${'11'.repeat(32)}`, `0x${account.slice(2).toLowerCase().padStart(64, '0')}`],
    data: '0x',
    blockNumber: '0x4d2',
    transactionHash: hash,
    transactionIndex: '0x0',
    blockHash: `0x${'22'.repeat(32)}`,
    logIndex: '0x0',
    removed: false,
  })
  /** A chain at block 5000 where the account was deployed in block 1234 */
  const find = (account: string, oldestKept = 0) =>
    findDeployment(
      {
        request: async ({ method, params }: { method: string; params: never[] }) => {
          if (method === 'eth_blockNumber') return '0x1388'
          if (method === 'eth_getCode') {
            const block = Number(params[1])
            if (block < oldestKept) throw Object.assign(new Error('pruned'), { code: 4200 })
            return block >= 1234 ? '0x60' : '0x'
          }
          const [{ fromBlock }] = params as unknown as [{ fromBlock: string }]
          return Number(fromBlock) === 1234 ? [factoryLog(account)] : []
        },
      } as unknown as EIP1193Provider,
      config,
      expectedAddress,
    )

  it('finds the transaction in the block where the account first has code', async () => {
    expect(await find(expectedAddress)).toBe(hash)
  })

  it('still finds it when only older history is missing', async () => {
    expect(await find(expectedAddress, 1000)).toBe(hash)
  })

  it("finds nothing when the RPC doesn't go back that far", async () => {
    expect(await find(expectedAddress, 2000)).toBeUndefined()
  })

  it("doesn't take another account's deployment", async () => {
    expect(await find('0x3333333333333333333333333333333333333333')).toBeUndefined()
  })
})
