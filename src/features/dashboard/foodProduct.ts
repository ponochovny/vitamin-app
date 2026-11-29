export interface FoodNutrition {
	calories: number
	proteins: number
	fats: number
	carbs: number
}

export interface FoodProductInfo {
	id: string
	name: string
	quantity: number
	package_size?: number | null
	package_unit?: 'g' | 'ml' | null
	chars: FoodNutrition & {
		vitamins?: Record<string, number>
		unit?: 'g' | 'ml' | 'piece'
		nutritionKnown?: boolean
	}
	irritant_ingredient?: string | null
	irritant_reason?: string | null
	composition?: string[]
}

export function normalizePackageUnit(value: unknown): 'g' | 'ml' | null {
	return value === 'g' || value === 'ml' ? value : null
}

export function parseFoodProductChars(
	value: unknown,
): FoodProductInfo['chars'] | null {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return null

	const chars = value as Record<string, unknown>
	const calories = chars.calories
	const proteins = chars.proteins
	const fats = chars.fats
	const carbs = chars.carbs
	if (
		!isNonNegativeNumber(calories)
		|| !isNonNegativeNumber(proteins)
		|| !isNonNegativeNumber(fats)
		|| !isNonNegativeNumber(carbs)
	) {
		return null
	}

	if (
		chars.unit !== undefined
		&& chars.unit !== 'g'
		&& chars.unit !== 'ml'
		&& chars.unit !== 'piece'
	) {
		return null
	}
	if (
		chars.nutritionKnown !== undefined
		&& typeof chars.nutritionKnown !== 'boolean'
	) {
		return null
	}

	let vitamins: Record<string, number> | undefined
	if (chars.vitamins !== undefined) {
		if (!chars.vitamins || typeof chars.vitamins !== 'object' || Array.isArray(chars.vitamins)) {
			return null
		}
		vitamins = {}
		for (const [name, amount] of Object.entries(chars.vitamins)) {
			if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
				return null
			}
			vitamins[name] = amount
		}
	}

	return {
		calories,
		proteins,
		fats,
		carbs,
		...(vitamins ? { vitamins } : {}),
		...(chars.unit ? { unit: chars.unit } : {}),
		...(typeof chars.nutritionKnown === 'boolean'
			? { nutritionKnown: chars.nutritionKnown }
			: {}),
	}
}

function isNonNegativeNumber(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export interface LoggedFoodInfo {
	quantity: number
	nutrition: FoodNutrition
}
