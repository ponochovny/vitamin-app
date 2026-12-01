import { describe, expect, it } from 'vitest'
import { normalizeLabelSuggestion } from './labelSuggestion'

const validPayload = {
	name: ' Йогурт ',
	composition: ['молоко', 'закваска', 'молоко'],
	packageQuantity: 350,
	packageUnit: 'g',
	nutritionKnown: true,
	nutritionUnit: 'g',
	calories: 90,
	proteins: 4,
	fats: 3,
	carbs: 10,
	confidence: 'high',
}

describe('normalizeLabelSuggestion', () => {
	it('normalizes and returns reviewable product fields', () => {
		expect(normalizeLabelSuggestion(validPayload)).toEqual({
			name: 'Йогурт',
			composition: ['молоко', 'закваска'],
			confidence: 'high',
			packageSize: { quantity: 350, unit: 'g' },
			nutrition: { calories: 90, proteins: 4, fats: 3, carbs: 10 },
			nutritionUnit: 'g',
		})
	})

	it('does not present unreadable nutrition as zero values', () => {
		const result = normalizeLabelSuggestion({
			...validPayload,
			nutritionKnown: false,
			nutritionUnit: 'unknown',
			calories: 0,
			proteins: 0,
			fats: 0,
			carbs: 0,
			packageQuantity: 0,
			packageUnit: 'unknown',
		})
		expect(result?.nutrition).toBeNull()
		expect(result?.packageSize).toBeNull()
	})

	it('suppresses numeric nutrition when its reference unit is unknown', () => {
		const result = normalizeLabelSuggestion({
			...validPayload,
			packageQuantity: 0,
			packageUnit: 'unknown',
			nutritionUnit: 'unknown',
		})
		expect(result?.nutrition).toBeNull()
		expect(result?.nutritionUnit).toBeNull()
		expect(result?.packageSize).toBeNull()
	})

	it('rejects invalid quantities and incomplete nutrition payloads', () => {
		expect(
			normalizeLabelSuggestion({
				...validPayload,
				packageQuantity: -50,
			}),
		).toBeNull()
		expect(
			normalizeLabelSuggestion({
				...validPayload,
				composition: ['x'.repeat(121)],
			}),
		).toBeNull()
	})
})
