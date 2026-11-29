import { describe, expect, it } from 'vitest'
import { formatNumber, parseDecimalInput } from './numbers'

describe('parseDecimalInput', () => {
	it('accepts comma and dot as decimal separators', () => {
		expect(parseDecimalInput('6,7')).toBe(6.7)
		expect(parseDecimalInput('6.7')).toBe(6.7)
	})

	it('accepts decimal values without a leading zero', () => {
		expect(parseDecimalInput(',7')).toBe(0.7)
	})

	it('rejects empty, mixed-separator, and negative input', () => {
		expect(Number.isNaN(parseDecimalInput(''))).toBe(true)
		expect(Number.isNaN(parseDecimalInput('6,7.2'))).toBe(true)
		expect(Number.isNaN(parseDecimalInput('-6,7'))).toBe(true)
	})
})

describe('formatNumber', () => {
	it('formats decimals with Ukrainian separators and one decimal place', () => {
		expect(formatNumber(1234.56).replace(/\s/g, ' ')).toBe('1 234,6')
	})
})
