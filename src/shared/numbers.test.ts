import { describe, expect, it } from 'vitest'
import { formatDrinkVolume, formatNumber, parseDecimalInput } from './numbers'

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

describe('formatDrinkVolume', () => {
	it('uses liters only when the one-decimal label preserves the volume', () => {
		expect(formatDrinkVolume(1500)).toBe('1,5 л')
		expect(formatDrinkVolume(1000)).toBe('1 л')
		expect(formatDrinkVolume(1550).replace(/\s/g, ' ')).toBe('1 550 мл')
		expect(formatDrinkVolume(1001).replace(/\s/g, ' ')).toBe('1 001 мл')
	})
})
