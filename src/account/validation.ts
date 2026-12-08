import { isAddress } from 'viem'
import type { Owner } from './account'

const isSameAddress = (address1: string, address2: string) => {
  return address1.toLowerCase() === address2.toLowerCase()
}

export const validateHexString = (prefix: boolean, value: string) => {
  if (!value) return true
  const pattern = prefix ? /^0x[0-9a-fA-F]*$/ : /^[0-9a-fA-F]*$/
  const errorMessage = prefix
    ? 'Must be a valid hex string with 0x'
    : 'Must be a valid hex string without 0x'
  return pattern.test(value) || errorMessage
}

/** Format and, for mixed case, EIP-55 checksum */
const checkAddressFormat = (value: string) => {
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) return 'Must be a valid Ethereum address'
  // Mixed case carries an EIP-55 checksum; all-lower or all-upper does not
  const hex = value.slice(2)
  const isMixedCase = hex !== hex.toLowerCase() && hex !== hex.toUpperCase()
  if (isMixedCase && !isAddress(value))
    return 'Invalid checksum, check the upper and lower case letters'
  return true
}

const isZeroAddress = (value: string) => /^0x0{40}$/.test(value)

export const validateAddress = (value: string) => {
  if (!value || value === '') return 'Address is required'
  const format = checkAddressFormat(value)
  if (format !== true) return format
  // Safe.setup reverts for these: 0x0 is invalid and 0x1 is the owner list sentinel
  if (/^0x0{39}[01]$/.test(value)) return 'Cannot be the zero or sentinel address'
  return true
}

/** A contract the deployment needs, such as the factory or singleton */
export const validateContractAddress = (value: string) => {
  if (!value) return 'Address is required'
  const format = checkAddressFormat(value)
  if (format !== true) return format
  if (isZeroAddress(value)) return 'Cannot be the zero address'
  return true
}

/** An address that may be left empty */
export const validateOptionalAddress = (value: string) => !value || checkAddressFormat(value)

/** Calldata: empty, or 0x followed by whole bytes */
export const validateHexData = (value: string) =>
  !value || /^0x([0-9a-fA-F]{2})*$/.test(value) || 'Must be 0x followed by whole bytes'

/** Setup data is a delegate call, so it needs a contract to call */
export const validateSetupCall = (to: string, data: string) =>
  !data || data === '0x' || !!to || 'Add the contract to call'

export const validateUniqueAddress = (value: string, index: number, owners: Owner[]) => {
  if (!value) return true
  const count = owners.filter(
    (owner, i) => i !== index && isSameAddress(owner.address, value),
  ).length
  return count === 0 || 'Address must be unique'
}

export const validateThreshold = (value: number, owners: Owner[]) => {
  if (value < 1) return 'Threshold must be at least 1'
  if (value > owners.length) return 'Threshold cannot be greater than number of owners'
  return true
}

export const validateAtLeastOneOwner = (owners: Owner[]) => {
  if (owners.length === 0) return 'At least one signer is required'
  return true
}

/** Hex digits an address has after 0x */
export const ADDRESS_HEX_LENGTH = 40

/** Prefix and suffix together: at least one, and they must fit in one address. */
export const validatePattern = (prefix: string, suffix: string) => {
  const prefixLength = prefix.replace(/^0x/, '').length
  const suffixLength = suffix.length
  if (prefixLength + suffixLength === 0) return 'Enter a prefix or a suffix'
  if (prefixLength + suffixLength > ADDRESS_HEX_LENGTH)
    return `Prefix and suffix together can have at most ${ADDRESS_HEX_LENGTH} characters after 0x`
  return true
}
