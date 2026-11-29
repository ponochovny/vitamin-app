export interface PlateDishSuggestion {
	name: string
	ingredients: string[]
	portionLabel: 'мала' | 'середня' | 'велика'
	portionGrams: number
	confidence: 'low' | 'medium' | 'high'
}

export function requestPlateSuggestion(image: string) {
	return $fetch<{ dishes: PlateDishSuggestion[] }>('/api/products/plate-suggestion', {
		method: 'POST',
		body: { image },
	})
}
