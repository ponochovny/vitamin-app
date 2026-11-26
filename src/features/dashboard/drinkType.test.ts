import { describe, expect, it } from 'vitest'
import {
	isDrinkDraftUnchanged,
	isMarkableDrinkKind,
	type DrinkDraftSnapshot,
} from './drinkType'

describe('isMarkableDrinkKind', () => {
	it('allows non-water drink categories', () => {
		expect(isMarkableDrinkKind('coffee')).toBe(true)
		expect(isMarkableDrinkKind('tea')).toBe(true)
		expect(isMarkableDrinkKind('milk')).toBe(true)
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
		expect(isDrinkDraftUnchanged(submitted, {
			...submitted,
			drinkTypeName: 'Кефір',
		})).toBe(false)
		expect(isDrinkDraftUnchanged(submitted, {
			...submitted,
			revision: 5,
			irritantReason: 'Нова причина',
		})).toBe(false)
	})
})
