import { ethChainId, tronChainId } from 'constants/caip'
import { describe, expect, it } from 'vitest'

import { isValidAddressSync } from './validation'

describe('isValidAddressSync', () => {
  it('treats an empty address as valid (nothing entered yet)', () => {
    expect(isValidAddressSync('', ethChainId)).toBe(true)
  })

  it('validates the address against the given chain', () => {
    expect(isValidAddressSync('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', tronChainId)).toBe(true)
    expect(isValidAddressSync('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', ethChainId)).toBe(false)
  })
})
