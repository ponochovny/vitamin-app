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

export interface LoggedFoodInfo {
	quantity: number
	nutrition: FoodNutrition
}
