import type { DrinkTypeProfile } from './drinkType'
import type { FoodProductInfo, LoggedFoodInfo } from './foodProduct'

export interface DiaryRecord {
	id: string
	kind: 'food' | 'drink' | 'activity'
	title: string
	detail: string
	calories: number
	volumeMl: number
	nutritionKnown: boolean
	createdAt: string
	product: FoodProductInfo | null
	drinkType: DrinkTypeProfile | null
	logged: LoggedFoodInfo | null
}
