// Generates the WGSL compute shader for the GPU search.
//
// WGSL has no 64-bit integers, so every keccak lane is a vec2<u32> (x = low
// 32 bits, y = high 32 bits). The permutation is fully unrolled per round with
// literal rotation amounts, which keeps every lane in registers.
//
// Each invocation takes one salt nonce and computes
//   salt    = keccak256(initializerHash ++ uint256(nonce))
//   address = keccak256(0xff ++ factory ++ salt ++ bytecodeHash)[12:]
// then compares the address against a target under a nibble mask. Matches are
// appended to the result buffer and confirmed on the CPU before use.

export const WORKGROUP_SIZE = 256
export const MAX_MATCHES = 64

/** Layout of the read-only `config` buffer, in u32 words */
export const CONFIG = {
  initializerHash: 0, // 8 words, little-endian bytes
  create2Template: 8, // 34 words: one 136-byte padded block with the salt zeroed
  target: 42, // 5 words: address bytes as they sit in hash words 3..7
  mask: 47, // 5 words
  nonceLow: 52,
  nonceHigh: 53,
  count: 54, // invocations in this dispatch that are in range
  length: 56,
} as const

// Rotation offsets r[x + 5y] and the pi step destination for each lane
const ROTATIONS = [
  0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14,
]

const ROUND_CONSTANTS = [
  [0x00000001, 0x00000000],
  [0x00008082, 0x00000000],
  [0x0000808a, 0x80000000],
  [0x80008000, 0x80000000],
  [0x0000808b, 0x00000000],
  [0x80000001, 0x00000000],
  [0x80008081, 0x80000000],
  [0x00008009, 0x80000000],
  [0x0000008a, 0x00000000],
  [0x00000088, 0x00000000],
  [0x80008009, 0x00000000],
  [0x8000000a, 0x00000000],
  [0x8000808b, 0x00000000],
  [0x0000008b, 0x80000000],
  [0x00008089, 0x80000000],
  [0x00008003, 0x80000000],
  [0x00008002, 0x80000000],
  [0x00000080, 0x80000000],
  [0x0000800a, 0x00000000],
  [0x8000000a, 0x80000000],
  [0x80008081, 0x80000000],
  [0x00008080, 0x80000000],
  [0x80000001, 0x00000000],
  [0x80008008, 0x80000000],
]

/** 64-bit rotate left of a vec2<u32> expression by a literal amount */
const rotl = (v: string, n: number) => {
  if (n === 0) return v
  if (n === 32) return `${v}.yx`
  if (n < 32) {
    return `vec2<u32>((${v}.x << ${n}u) | (${v}.y >> ${32 - n}u), (${v}.y << ${n}u) | (${v}.x >> ${32 - n}u))`
  }
  const m = n - 32
  return `vec2<u32>((${v}.y << ${m}u) | (${v}.x >> ${32 - m}u), (${v}.x << ${m}u) | (${v}.y >> ${32 - m}u))`
}

const lane = (x: number, y: number) => x + 5 * y

/** keccak-f[1600] over the variables a0..a24 */
const permutation = () => {
  const lines: string[] = []
  lines.push('for (var round = 0u; round < 24u; round++) {')
  // theta
  for (let x = 0; x < 5; x++) {
    lines.push(`  let c${x} = a${x} ^ a${x + 5} ^ a${x + 10} ^ a${x + 15} ^ a${x + 20};`)
  }
  for (let x = 0; x < 5; x++) {
    lines.push(`  let d${x} = c${(x + 4) % 5} ^ ${rotl(`c${(x + 1) % 5}`, 1)};`)
  }
  // theta applied, then rho and pi into b
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      const from = lane(x, y)
      const to = lane(y, (2 * x + 3 * y) % 5)
      lines.push(`  let b${to} = ${rotl(`(a${from} ^ d${x})`, ROTATIONS[from])};`)
    }
  }
  // chi
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      lines.push(
        `  a${lane(x, y)} = b${lane(x, y)} ^ (~b${lane((x + 1) % 5, y)} & b${lane((x + 2) % 5, y)});`,
      )
    }
  }
  // iota
  lines.push('  a0 = a0 ^ RC[round];')
  lines.push('}')
  return lines.join('\n')
}

const hex = (n: number) => `0x${n.toString(16).padStart(8, '0')}u`

export const createSearchShader = () => /* wgsl */ `
struct Results {
  count: atomic<u32>,
  nonces: array<u32, ${MAX_MATCHES * 2}>,
}

@group(0) @binding(0) var<storage, read> config: array<u32, ${CONFIG.length}>;
@group(0) @binding(1) var<storage, read_write> results: Results;

var<private> RC: array<vec2<u32>, 24> = array<vec2<u32>, 24>(
${ROUND_CONSTANTS.map(([lo, hi]) => `  vec2<u32>(${hex(lo)}, ${hex(hi)})`).join(',\n')}
);

fn bswap(v: u32) -> u32 {
  return (v << 24u) | ((v & 0xff00u) << 8u) | ((v >> 8u) & 0xff00u) | (v >> 24u);
}

fn word(i: u32) -> u32 {
  return config[i];
}

@compute @workgroup_size(${WORKGROUP_SIZE})
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let index = id.x;
  if (index >= config[${CONFIG.count}]) {
    return;
  }

  // 64-bit nonce = base + index
  let base_lo = config[${CONFIG.nonceLow}];
  let nonce_lo = base_lo + index;
  let nonce_hi = config[${CONFIG.nonceHigh}] + select(0u, 1u, nonce_lo < base_lo);

  // --- salt = keccak256(initializerHash ++ uint256(nonce)) ---
  // 64 bytes in one block: lanes 0-3 hash, 4-6 zero, 7 = nonce (big-endian
  // bytes 56..63), 8 = 0x01 padding, 16 = final 0x80 padding bit.
${Array.from({ length: 25 }, (_, i) => `  var a${i} = vec2<u32>(0u, 0u);`).join('\n')}
  a0 = vec2<u32>(word(0u), word(1u));
  a1 = vec2<u32>(word(2u), word(3u));
  a2 = vec2<u32>(word(4u), word(5u));
  a3 = vec2<u32>(word(6u), word(7u));
  a7 = vec2<u32>(bswap(nonce_hi), bswap(nonce_lo));
  a8 = vec2<u32>(0x01u, 0u);
  a16 = vec2<u32>(0u, 0x80000000u);
${permutation()}

  // Salt as 8 little-endian words
  let s0 = a0.x; let s1 = a0.y; let s2 = a1.x; let s3 = a1.y;
  let s4 = a2.x; let s5 = a2.y; let s6 = a3.x; let s7 = a3.y;

  // --- address = keccak256(0xff ++ factory ++ salt ++ bytecodeHash)[12:] ---
  // The salt starts at byte 21, one byte into word 5, so each salt word is
  // split across two message words.
  let t = ${CONFIG.create2Template}u;
  var m: array<u32, 34>;
  for (var i = 0u; i < 34u; i++) {
    m[i] = word(t + i);
  }
  let salt = array<u32, 8>(s0, s1, s2, s3, s4, s5, s6, s7);
  for (var i = 0u; i < 8u; i++) {
    m[5u + i] = m[5u + i] | (salt[i] << 8u);
    m[6u + i] = m[6u + i] | (salt[i] >> 24u);
  }
${Array.from({ length: 17 }, (_, i) => `  a${i} = vec2<u32>(m[${2 * i}u], m[${2 * i + 1}u]);`).join('\n')}
${Array.from({ length: 8 }, (_, i) => `  a${i + 17} = vec2<u32>(0u, 0u);`).join('\n')}
${permutation()}

  // Address bytes are hash bytes 12..31 = words 3..7
  let w = array<u32, 5>(a1.y, a2.x, a2.y, a3.x, a3.y);
  for (var k = 0u; k < 5u; k++) {
    if (((w[k] ^ config[${CONFIG.target}u + k]) & config[${CONFIG.mask}u + k]) != 0u) {
      return;
    }
  }

  let slot = atomicAdd(&results.count, 1u);
  if (slot < ${MAX_MATCHES}u) {
    results.nonces[slot * 2u] = nonce_lo;
    results.nonces[slot * 2u + 1u] = nonce_hi;
  }
}
`
