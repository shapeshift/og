import { isValidAddress as isValidAddressForChain } from '@shapeshiftoss/address-validation'
import debounce from 'lodash/debounce'

export const isValidAddressSync = (address: string, chainId: string): boolean => {
  if (!address) {
    return true
  }

  return isValidAddressForChain(chainId, address)
}

const debouncedIsValidAddress = debounce(
  (address: string, chainId: string, callback: (result: boolean) => void) => {
    const result = isValidAddressSync(address, chainId)
    callback(result)
  },
  250,
)

export const isValidAddress = (address: string, chainId: string): Promise<boolean> =>
  new Promise(resolve => {
    debouncedIsValidAddress(address, chainId, resolve)
  })
