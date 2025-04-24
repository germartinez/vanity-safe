import { Owner } from '../../store/accountStore'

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

export const validateAddress = (value: string) => {
  if (!value || value === '') return 'Address is required'
  const pattern = /^0x[0-9a-fA-F]{40}$/
  return pattern.test(value) || 'Must be a valid Ethereum address'
}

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
