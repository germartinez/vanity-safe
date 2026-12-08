/** Searches start below this, leaving room to count up while staying an exact JS number */
export const MAX_START_NONCE = 2 ** 52

/**
 * A random 52-bit salt nonce to start a search from, so each search, even after a
 * reload, looks somewhere new instead of finding the same addresses again
 */
export const randomStartNonce = () => {
  const [high, low] = crypto.getRandomValues(new Uint32Array(2))
  return (high >>> 12) * 2 ** 32 + low
}
