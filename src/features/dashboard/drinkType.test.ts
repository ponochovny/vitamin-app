import { describe, expect, it } from 'vitest'
import { getRecentDrinkPresets, isDrinkDraftUnchanged, isMarkableDrinkKind, type DrinkDraftSnapshot } from './drinkType'

describe('isMarkableDrinkKind', () => {
	it('allows non-water drink categories', () => {
		expect(isMarkableDrinkKind('coffee')).toBe(true)
		expect(isMarkableDrinkKind('tea')).toBe(true)
		expect(isMarkableDrinkKind('milk')).toBe(true)
		expect(isMarkableDrinkKind('alcohol')).toBe(true)
		expect(isMarkableDrinkKind('other')).toBe(true)
	})

	it('does not allow water or unknown categories', () => {
		expect(isMarkableDrinkKind('water')).toBe(false)
		expect(isMarkableDrinkKind('juice')).toBe(false)
	})
})

describe('isDrinkDraftUnchanged', () => {
	const submitted: DrinkDraftSnapshot = {
		revision: 4,
		kind: 'milk',
		drinkTypeId: '',
		drinkTypeName: 'Молоко',
		irritantMarked: true,
		irritantIngredient: 'Лактоза',
		irritantReason: 'Особиста позначка',
	}

	it('allows callback for an unchanged draft', () => {
		expect(isDrinkDraftUnchanged(submitted, { ...submitted })).toBe(true)
	})

	it('rejects callbacks after type or annotation changes', () => {
		expect(
			isDrinkDraftUnchanged(submitted, {
				...submitted,
				drinkTypeName: 'Кефір',
			}),
		).toBe(false)
		expect(
			isDrinkDraftUnchanged(submitted, {
				...submitted,
				revision: 5,
				irritantReason: 'Нова причина',
			}),
		).toBe(false)
	})
})

describe('getRecentDrinkPresets', () => {
	it('keeps the newest unique valid choices and caps the list', () => {
		const result = getRecentDrinkPresets([
			{ kind: 'coffee', volumeMl: 300, drinkTypeId: 'latte', name: 'Лате' },
			{ kind: 'coffee', volumeMl: 300, drinkTypeId: 'latte', name: 'Лате' },
			{ kind: 'water', volumeMl: 500, drinkTypeId: null, name: null },
			{ kind: 'tea', volumeMl: 400, drinkTypeId: null, name: 'Зелений чай' },
			{ kind: 'milk', volumeMl: 250, drinkTypeId: 'milk', name: 'Молоко' },
			{ kind: 'other', volumeMl: 330, drinkTypeId: 'juice', name: 'Сік' },
			{ kind: 'alcohol', volumeMl: 150, drinkTypeId: 'beer', name: 'Пиво' },
			{ kind: 'coffee', volumeMl: 200, drinkTypeId: 'espresso', name: 'Еспресо' },
			{ kind: 'juice', volumeMl: 250, drinkTypeId: null, name: 'Сік' },
			{ kind: 'water', volumeMl: 0, drinkTypeId: null, name: null },
			{ kind: 'other', volumeMl: 250, drinkTypeId: null, name: null },
		])

		expect(result).toEqual([
			{ kind: 'coffee', volumeMl: 300, drinkTypeId: 'latte', name: 'Лате' },
			{ kind: 'water', volumeMl: 500, drinkTypeId: null, name: null },
			{ kind: 'tea', volumeMl: 400, drinkTypeId: null, name: 'Зелений чай' },
			{ kind: 'milk', volumeMl: 250, drinkTypeId: 'milk', name: 'Молоко' },
			{ kind: 'other', volumeMl: 330, drinkTypeId: 'juice', name: 'Сік' },
			{ kind: 'alcohol', volumeMl: 150, drinkTypeId: 'beer', name: 'Пиво' },
		])
	})
})
