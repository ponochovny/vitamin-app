export interface LabelSuggestion {
	name: string
	composition: string[]
	packageSize: { quantity: number; unit: 'g' | 'ml' } | null
	nutrition: {
		calories: number
		proteins: number
		fats: number
		carbs: number
	} | null
	nutritionUnit: 'g' | 'ml' | null
	confidence: 'low' | 'medium' | 'high'
}

export function requestLabelSuggestion(image: string) {
	return $fetch<LabelSuggestion>('/api/products/label-suggestion', {
		method: 'POST',
		body: { image },
	})
}
