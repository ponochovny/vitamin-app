export const EXERCISE_GROUPS = [
	{ id: 'legs_glutes', label: 'Ноги та сідниці' },
	{ id: 'back', label: 'Спина' },
	{ id: 'chest', label: 'Груди' },
	{ id: 'shoulders', label: 'Плечі' },
	{ id: 'arms', label: 'Руки' },
	{ id: 'core', label: 'Корпус' },
	{ id: 'full_body', label: 'Усе тіло' },
	{ id: 'other', label: 'Інше' },
] as const

export type ExerciseGroup = (typeof EXERCISE_GROUPS)[number]['id']
export type ExerciseGroupFilter = ExerciseGroup | 'all'
export type ExerciseSource = 'standard' | 'custom'

export interface ExerciseCatalogItem {
	id: string
	name: string
	group: ExerciseGroup
	source: ExerciseSource
}

interface UserExerciseCatalogEntry {
	id: string
	name: string
	group_key: ExerciseGroup
}

export const STANDARD_EXERCISES: readonly ExerciseCatalogItem[] = [
	{ id: 'bodyweight-squat', name: 'Присідання з власною вагою', group: 'legs_glutes', source: 'standard' },
	{ id: 'goblet-squat', name: 'Присідання з гантеллю', group: 'legs_glutes', source: 'standard' },
	{ id: 'barbell-squat', name: 'Присідання зі штангою', group: 'legs_glutes', source: 'standard' },
	{ id: 'reverse-lunge', name: 'Випади назад', group: 'legs_glutes', source: 'standard' },
	{ id: 'bulgarian-split-squat', name: 'Болгарські присідання', group: 'legs_glutes', source: 'standard' },
	{ id: 'romanian-deadlift', name: 'Румунська тяга', group: 'legs_glutes', source: 'standard' },
	{ id: 'glute-bridge', name: 'Ягодичний міст', group: 'legs_glutes', source: 'standard' },
	{ id: 'calf-raise', name: 'Підйоми на носки', group: 'legs_glutes', source: 'standard' },
	{ id: 'pull-up', name: 'Підтягування', group: 'back', source: 'standard' },
	{ id: 'lat-pulldown', name: 'Тяга верхнього блока', group: 'back', source: 'standard' },
	{ id: 'bent-over-row', name: 'Тяга штанги в нахилі', group: 'back', source: 'standard' },
	{ id: 'one-arm-row', name: 'Тяга гантелі однією рукою', group: 'back', source: 'standard' },
	{ id: 'push-up', name: 'Віджимання', group: 'chest', source: 'standard' },
	{ id: 'bench-press', name: 'Жим штанги лежачи', group: 'chest', source: 'standard' },
	{ id: 'dumbbell-press', name: 'Жим гантелей лежачи', group: 'chest', source: 'standard' },
	{ id: 'incline-dumbbell-press', name: 'Жим гантелей на похилій лаві', group: 'chest', source: 'standard' },
	{ id: 'overhead-press', name: 'Жим над головою', group: 'shoulders', source: 'standard' },
	{ id: 'lateral-raise', name: 'Махи гантелями в сторони', group: 'shoulders', source: 'standard' },
	{ id: 'front-raise', name: 'Підйоми гантелей перед собою', group: 'shoulders', source: 'standard' },
	{ id: 'face-pull', name: 'Тяга каната до обличчя', group: 'shoulders', source: 'standard' },
	{ id: 'biceps-curl', name: 'Згинання рук з гантелями', group: 'arms', source: 'standard' },
	{ id: 'hammer-curl', name: 'Молоткові згинання', group: 'arms', source: 'standard' },
	{ id: 'triceps-pushdown', name: 'Розгинання рук на блоці', group: 'arms', source: 'standard' },
	{ id: 'overhead-triceps-extension', name: 'Розгинання рук над головою', group: 'arms', source: 'standard' },
	{ id: 'plank', name: 'Планка', group: 'core', source: 'standard' },
	{ id: 'side-plank', name: 'Бічна планка', group: 'core', source: 'standard' },
	{ id: 'crunch', name: 'Скручування', group: 'core', source: 'standard' },
	{ id: 'dead-bug', name: 'Жук', group: 'core', source: 'standard' },
	{ id: 'leg-raise', name: 'Підйоми ніг лежачи', group: 'core', source: 'standard' },
	{ id: 'burpee', name: 'Берпі', group: 'full_body', source: 'standard' },
	{ id: 'kettlebell-swing', name: 'Махи гирею', group: 'full_body', source: 'standard' },
	{ id: 'farmers-carry', name: 'Прогулянка фермера', group: 'full_body', source: 'standard' },
]

export function mapUserExercisesToCatalogItems(exercises: readonly UserExerciseCatalogEntry[]): ExerciseCatalogItem[] {
	return exercises.map((exercise) => ({
		id: `custom-${exercise.id}`,
		name: exercise.name,
		group: exercise.group_key,
		source: 'custom',
	}))
}

export function normalizeExerciseName(name: string): string {
	return name.trim().normalize('NFC').toLocaleLowerCase('uk-UA')
}

export function filterExerciseCatalog(
	exercises: readonly ExerciseCatalogItem[],
	query: string,
	group: ExerciseGroupFilter,
): ExerciseCatalogItem[] {
	const searchTerm = normalizeExerciseName(query)
	return exercises.filter((exercise) => {
		if (group !== 'all' && exercise.group !== group) return false
		return !searchTerm || normalizeExerciseName(exercise.name).includes(searchTerm)
	})
}
