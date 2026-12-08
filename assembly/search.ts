// The CPU search loop in WebAssembly, written in AssemblyScript and compiled with
// `npm run build:wasm`. Same work as createSafeAddressHasher + createPatternMatcher in
// src/search/safeSearch.ts, but with native 64-bit keccak lanes and no JS per nonce.
//
//   salt    = keccak256(initializerHash ++ uint256(nonce))
//   address = keccak256(0xff ++ factory ++ salt ++ bytecodeHash)[12:]
//
// It compares hex digits only. Letter case (the checksum) is checked in JS for the rare
// address that already matches.

// Keccak-f[1600] round constants
const RC = memory.data<u64>([
  0x0000000000000001, 0x0000000000008082, 0x800000000000808a, 0x8000000080008000,
  0x000000000000808b, 0x0000000080000001, 0x8000000080008081, 0x8000000000008009,
  0x000000000000008a, 0x0000000000000088, 0x0000000080008009, 0x000000008000000a,
  0x000000008000808b, 0x800000000000008b, 0x8000000000008089, 0x8000000000008003,
  0x8000000000008002, 0x8000000000000080, 0x000000000000800a, 0x800000008000000a,
  0x8000000080008081, 0x8000000000008080, 0x0000000080000001, 0x8000000080008008,
])
const RATE = 136 // bytes absorbed per permutation for keccak256

// Written by JS before prepare():
//   0  initializer hash (32)   32 factory (20)   52 bytecode hash (32)
//   84 prefix length   85 suffix length   86 prefix digits (40)   126 suffix digits (40)
const INPUT = memory.data(166)
const STATE = memory.data(25 * 8)
const SALT_BLOCK = memory.data(RATE)
const CREATE2_BLOCK = memory.data(RATE)
// The last address hashed; its 20 bytes start at OUTPUT + 12
const OUTPUT = memory.data(32)

export function inputPtr(): usize {
  return INPUT
}

export function addressPtr(): usize {
  return OUTPUT + 12
}

// Keccak-f[1600], unrolled with all 25 lanes in locals, which roughly triples the speed
// of a loop over memory. Lane (x, y) is a[x + 5y]. Each round: theta, rho and pi in one
// step, b[y, 2x + 3y] = rotl(a[x, y] ^ d[x], r[x, y]); then chi and iota back into a
function keccakF(): void {
  let a0 = load<u64>(STATE, 0)
  let a1 = load<u64>(STATE, 8)
  let a2 = load<u64>(STATE, 16)
  let a3 = load<u64>(STATE, 24)
  let a4 = load<u64>(STATE, 32)
  let a5 = load<u64>(STATE, 40)
  let a6 = load<u64>(STATE, 48)
  let a7 = load<u64>(STATE, 56)
  let a8 = load<u64>(STATE, 64)
  let a9 = load<u64>(STATE, 72)
  let a10 = load<u64>(STATE, 80)
  let a11 = load<u64>(STATE, 88)
  let a12 = load<u64>(STATE, 96)
  let a13 = load<u64>(STATE, 104)
  let a14 = load<u64>(STATE, 112)
  let a15 = load<u64>(STATE, 120)
  let a16 = load<u64>(STATE, 128)
  let a17 = load<u64>(STATE, 136)
  let a18 = load<u64>(STATE, 144)
  let a19 = load<u64>(STATE, 152)
  let a20 = load<u64>(STATE, 160)
  let a21 = load<u64>(STATE, 168)
  let a22 = load<u64>(STATE, 176)
  let a23 = load<u64>(STATE, 184)
  let a24 = load<u64>(STATE, 192)
  for (let round: usize = 0; round < 24; round++) {
    const c0 = a0 ^ a5 ^ a10 ^ a15 ^ a20
    const c1 = a1 ^ a6 ^ a11 ^ a16 ^ a21
    const c2 = a2 ^ a7 ^ a12 ^ a17 ^ a22
    const c3 = a3 ^ a8 ^ a13 ^ a18 ^ a23
    const c4 = a4 ^ a9 ^ a14 ^ a19 ^ a24
    const d0 = c4 ^ rotl<u64>(c1, 1)
    const d1 = c0 ^ rotl<u64>(c2, 1)
    const d2 = c1 ^ rotl<u64>(c3, 1)
    const d3 = c2 ^ rotl<u64>(c4, 1)
    const d4 = c3 ^ rotl<u64>(c0, 1)
    const b0 = a0 ^ d0
    const b16 = rotl<u64>(a5 ^ d0, 36)
    const b7 = rotl<u64>(a10 ^ d0, 3)
    const b23 = rotl<u64>(a15 ^ d0, 41)
    const b14 = rotl<u64>(a20 ^ d0, 18)
    const b10 = rotl<u64>(a1 ^ d1, 1)
    const b1 = rotl<u64>(a6 ^ d1, 44)
    const b17 = rotl<u64>(a11 ^ d1, 10)
    const b8 = rotl<u64>(a16 ^ d1, 45)
    const b24 = rotl<u64>(a21 ^ d1, 2)
    const b20 = rotl<u64>(a2 ^ d2, 62)
    const b11 = rotl<u64>(a7 ^ d2, 6)
    const b2 = rotl<u64>(a12 ^ d2, 43)
    const b18 = rotl<u64>(a17 ^ d2, 15)
    const b9 = rotl<u64>(a22 ^ d2, 61)
    const b5 = rotl<u64>(a3 ^ d3, 28)
    const b21 = rotl<u64>(a8 ^ d3, 55)
    const b12 = rotl<u64>(a13 ^ d3, 25)
    const b3 = rotl<u64>(a18 ^ d3, 21)
    const b19 = rotl<u64>(a23 ^ d3, 56)
    const b15 = rotl<u64>(a4 ^ d4, 27)
    const b6 = rotl<u64>(a9 ^ d4, 20)
    const b22 = rotl<u64>(a14 ^ d4, 39)
    const b13 = rotl<u64>(a19 ^ d4, 8)
    const b4 = rotl<u64>(a24 ^ d4, 14)
    a0 = b0 ^ (~b1 & b2)
    a1 = b1 ^ (~b2 & b3)
    a2 = b2 ^ (~b3 & b4)
    a3 = b3 ^ (~b4 & b0)
    a4 = b4 ^ (~b0 & b1)
    a5 = b5 ^ (~b6 & b7)
    a6 = b6 ^ (~b7 & b8)
    a7 = b7 ^ (~b8 & b9)
    a8 = b8 ^ (~b9 & b5)
    a9 = b9 ^ (~b5 & b6)
    a10 = b10 ^ (~b11 & b12)
    a11 = b11 ^ (~b12 & b13)
    a12 = b12 ^ (~b13 & b14)
    a13 = b13 ^ (~b14 & b10)
    a14 = b14 ^ (~b10 & b11)
    a15 = b15 ^ (~b16 & b17)
    a16 = b16 ^ (~b17 & b18)
    a17 = b17 ^ (~b18 & b19)
    a18 = b18 ^ (~b19 & b15)
    a19 = b19 ^ (~b15 & b16)
    a20 = b20 ^ (~b21 & b22)
    a21 = b21 ^ (~b22 & b23)
    a22 = b22 ^ (~b23 & b24)
    a23 = b23 ^ (~b24 & b20)
    a24 = b24 ^ (~b20 & b21)
    a0 ^= load<u64>(RC + (round << 3))
  }
  store<u64>(STATE, a0, 0)
  store<u64>(STATE, a1, 8)
  store<u64>(STATE, a2, 16)
  store<u64>(STATE, a3, 24)
  store<u64>(STATE, a4, 32)
  store<u64>(STATE, a5, 40)
  store<u64>(STATE, a6, 48)
  store<u64>(STATE, a7, 56)
  store<u64>(STATE, a8, 64)
  store<u64>(STATE, a9, 72)
  store<u64>(STATE, a10, 80)
  store<u64>(STATE, a11, 88)
  store<u64>(STATE, a12, 96)
  store<u64>(STATE, a13, 104)
  store<u64>(STATE, a14, 112)
  store<u64>(STATE, a15, 120)
  store<u64>(STATE, a16, 128)
  store<u64>(STATE, a17, 136)
  store<u64>(STATE, a18, 144)
  store<u64>(STATE, a19, 152)
  store<u64>(STATE, a20, 160)
  store<u64>(STATE, a21, 168)
  store<u64>(STATE, a22, 176)
  store<u64>(STATE, a23, 184)
  store<u64>(STATE, a24, 192)
}

/** Hashes one padded block: the state starts empty and takes the block's 17 lanes */
function hashBlock(block: usize): void {
  for (let i: usize = 0; i < 17; i++) store<u64>(STATE + (i << 3), load<u64>(block + (i << 3)))
  for (let i: usize = 17; i < 25; i++) store<u64>(STATE + (i << 3), 0)
  keccakF()
}

/** Lays out the parts of both hash inputs that don't change with the nonce */
export function prepare(): void {
  memory.fill(SALT_BLOCK, 0, RATE)
  memory.copy(SALT_BLOCK, INPUT, 32)
  store<u8>(SALT_BLOCK + 64, 0x01) // keccak padding after the 64-byte message
  store<u8>(SALT_BLOCK + RATE - 1, 0x80)

  memory.fill(CREATE2_BLOCK, 0, RATE)
  store<u8>(CREATE2_BLOCK, 0xff)
  memory.copy(CREATE2_BLOCK + 1, INPUT + 32, 20)
  memory.copy(CREATE2_BLOCK + 53, INPUT + 52, 32)
  store<u8>(CREATE2_BLOCK + 85, 0x01) // padding after the 85-byte message
  store<u8>(CREATE2_BLOCK + RATE - 1, 0x80)
}

/** Computes the address for one nonce into OUTPUT */
export function hashNonce(nonce: u64): void {
  // The nonce is a uint256; below 2^64 only its last 8 bytes are set, big-endian
  store<u64>(SALT_BLOCK + 56, bswap<u64>(nonce))
  hashBlock(SALT_BLOCK)
  // The salt goes into bytes 21-52 of the CREATE2 input
  for (let i: usize = 0; i < 4; i++)
    store<u64>(CREATE2_BLOCK + 21 + (i << 3), load<u64>(STATE + (i << 3)))
  hashBlock(CREATE2_BLOCK)
  for (let i: usize = 0; i < 4; i++) store<u64>(OUTPUT + (i << 3), load<u64>(STATE + (i << 3)))
}

/** Hex digit `index` (0-39) of the last address */
function digitAt(index: u32): u32 {
  const byte = <u32>load<u8>(OUTPUT + 12 + (index >> 1))
  return index & 1 ? byte & 0x0f : byte >> 4
}

function digitsMatch(): bool {
  const prefixLength = <u32>load<u8>(INPUT + 84)
  for (let i: u32 = 0; i < prefixLength; i++) {
    if (digitAt(i) != <u32>load<u8>(INPUT + 86 + i)) return false
  }
  const suffixLength = <u32>load<u8>(INPUT + 85)
  const suffixStart = 40 - suffixLength
  for (let i: u32 = 0; i < suffixLength; i++) {
    if (digitAt(suffixStart + i) != <u32>load<u8>(INPUT + 126 + i)) return false
  }
  return true
}

/**
 * Tries `count` nonces from `first` (passed as a float, exact below 2^53). Returns the
 * offset of the first one whose hex digits match, with its address left at addressPtr(),
 * or -1 when none does.
 */
export function search(first: f64, count: u32): i32 {
  const start = <u64>first
  for (let i: u32 = 0; i < count; i++) {
    hashNonce(start + i)
    if (digitsMatch()) return <i32>i
  }
  return -1
}
