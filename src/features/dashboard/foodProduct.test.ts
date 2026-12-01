import { describe, expect, it } from 'vitest'
import { normalizePackageUnit, parseFoodProductChars } from './foodProduct'

describe('food product data', () => {
	it('normalizes supported package units', () => {
		expect(normalizePackageUnit('g')).toBe('g')
		expect(normalizePackageUnit('ml')).toBe('ml')
		expect(normalizePackageUnit('piece')).toBeNull()
	})

	it('parses valid nutrition JSON and rejects malformed data', () => {
		expect(
			parseFoodProductChars({
				calories: 100,
				proteins: 5,
				fats: 2,
				carbs: 10,
				unit: 'g',
				nutritionKnown: true,
				vitamins: { c: 4 },
			}),
		).toEqual({
			calories: 100,
			proteins: 5,
			fats: 2,
			carbs: 10,
			unit: 'g',
			nutritionKnown: true,
			vitamins: { c: 4 },
		})
		expect(parseFoodProductChars({ calories: '100' })).toBeNull()
		expect(
			parseFoodProductChars({
				calories: 100,
				proteins: 5,
				fats: 2,
				carbs: 10,
				vitamins: { c: '4' },
			}),
		).toBeNull()
	})
})
