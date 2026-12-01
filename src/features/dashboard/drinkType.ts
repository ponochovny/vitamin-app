import type { ProductIrritant } from '~/src/entities/product/irritant'

export type SelectableDrinkKind = 'water' | 'coffee' | 'tea' | 'milk' | 'alcohol'
export type DrinkKind = SelectableDrinkKind | 'other'
export type MarkableDrinkKind = Exclude<DrinkKind, 'water'>

export interface RecentDrinkPreset {
	kind: DrinkKind
	volumeMl: number
	drinkTypeId: string | null
	name: string | null
}

export interface DrinkTypeDetails {
	kind: MarkableDrinkKind
	name: string
	irritant_ingredient: string | null
	irritant_reason: string | null
}

export interface DrinkTypeProfile extends DrinkTypeDetails {
	id: string
}

export function isMarkableDrinkKind(value: string): value is MarkableDrinkKind {
	return value === 'coffee'
		|| value === 'tea'
		|| value === 'milk'
		|| value === 'alcohol'
		|| value === 'other'
}

export function getRecentDrinkPresets(
	entries: ReadonlyArray<{
		kind: string
		volumeMl: number
		drinkTypeId: string | null
		name: string | null
	}>,
): RecentDrinkPreset[] {
	const presets: RecentDrinkPreset[] = []
	const seen = new Set<string>()

	for (const entry of entries) {
		if (!isDrinkKind(entry.kind) || !Number.isFinite(entry.volumeMl) || entry.volumeMl <= 0) {
			continue
		}

		const normalizedName = entry.name?.trim() || null
		if (entry.kind === 'other' && !entry.drinkTypeId && !normalizedName) continue
		const identity = entry.drinkTypeId
			?? normalizedName?.toLocaleLowerCase('uk-UA')
			?? ''
		const key = `${entry.kind}:${identity}:${entry.volumeMl}`
		if (seen.has(key)) continue
		seen.add(key)
		presets.push({
			kind: entry.kind,
			volumeMl: entry.volumeMl,
			drinkTypeId: entry.drinkTypeId,
			name: normalizedName,
		})
		if (presets.length === 6) break
	}

	return presets
}

export interface DrinkLogSubmission {
	kind: DrinkKind
	volumeMl: number
	drinkTypeId: string | null
	name: string | null
	irritant: ProductIrritant | null
}

export interface DrinkDraftSnapshot {
	revision: number
	kind: DrinkKind
	drinkTypeId: string
	drinkTypeName: string
	irritantMarked: boolean
	irritantIngredient: string
	irritantReason: string
}

export function isDrinkDraftUnchanged(
	submitted: DrinkDraftSnapshot,
	current: DrinkDraftSnapshot,
) {
	return submitted.revision === current.revision
		&& submitted.kind === current.kind
		&& submitted.drinkTypeId === current.drinkTypeId
		&& submitted.drinkTypeName === current.drinkTypeName
		&& submitted.irritantMarked === current.irritantMarked
		&& submitted.irritantIngredient === current.irritantIngredient
		&& submitted.irritantReason === current.irritantReason
}

export function normalizeDrinkTypeName(value: string) {
	const name = value.trim()
	return {
		name,
		nameKey: name.toLocaleLowerCase('uk-UA'),
	}
}

function isDrinkKind(value: string): value is DrinkKind {
	return value === 'water' || isMarkableDrinkKind(value)
}
