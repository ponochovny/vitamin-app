import { z } from 'zod'

const suggestionSchema = z.object({
	name: z.string().trim().min(1).max(120),
	composition: z.array(z.string().trim().min(1).max(120)).max(50),
	packageQuantity: z.number().finite().nonnegative().max(100_000),
	packageUnit: z.enum(['g', 'ml', 'unknown']),
	nutritionKnown: z.boolean(),
	nutritionUnit: z.enum(['g', 'ml', 'unknown']),
	calories: z.number().finite().nonnegative().max(10_000),
	proteins: z.number().finite().nonnegative().max(1_000),
	fats: z.number().finite().nonnegative().max(1_000),
	carbs: z.number().finite().nonnegative().max(1_000),
	confidence: z.enum(['low', 'medium', 'high']),
})

export function normalizeLabelSuggestion(value: unknown) {
	const result = suggestionSchema.safeParse(value)
	if (!result.success) return null

	const {
		packageQuantity,
		packageUnit,
		nutritionKnown,
		nutritionUnit,
		calories,
		proteins,
		fats,
		carbs,
		...fields
	} = result.data
	return {
		...fields,
		composition: [...new Set(fields.composition)],
		packageSize: packageQuantity > 0 && packageUnit !== 'unknown'
			? { quantity: packageQuantity, unit: packageUnit }
			: null,
		nutrition: nutritionKnown && nutritionUnit !== 'unknown'
			? {
					calories,
					proteins,
					fats,
					carbs,
				}
			: null,
		nutritionUnit: nutritionUnit === 'unknown' ? null : nutritionUnit,
	}
}
