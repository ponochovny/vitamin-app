import { EXERCISE_GROUPS, type ExerciseGroup } from '../exercise/catalog'

export interface WorkoutPlanExercise {
	id: string
	catalogId: string
	name: string
	group: ExerciseGroup
	targetSets: number | null
	targetReps: number | null
	targetWeightKg: number | null
}

export interface WorkoutPlanDraft {
	name: string
	exercises: WorkoutPlanExercise[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseNullablePositiveInteger(value: unknown): number | null | undefined {
	if (value === null) return null
	return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined
}

function parseNullableWeight(value: unknown): number | null | undefined {
	if (value === null) return null
	return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

export function parseWorkoutPlanExercises(value: unknown): WorkoutPlanExercise[] | null {
	if (!Array.isArray(value) || value.length === 0) return null

	const ids = new Set<string>()
	const exercises: WorkoutPlanExercise[] = []
	for (const item of value) {
		if (!isRecord(item)) return null
		const group = EXERCISE_GROUPS.find((option) => option.id === item.group)
		const targetSets = parseNullablePositiveInteger(item.targetSets)
		const targetReps = parseNullablePositiveInteger(item.targetReps)
		const targetWeightKg = parseNullableWeight(item.targetWeightKg)

		if (
			typeof item.id !== 'string' ||
			!item.id.trim() ||
			ids.has(item.id) ||
			typeof item.catalogId !== 'string' ||
			!item.catalogId.trim() ||
			typeof item.name !== 'string' ||
			!item.name.trim() ||
			item.name.trim().length > 80 ||
			!group ||
			targetSets === undefined ||
			targetReps === undefined ||
			targetWeightKg === undefined
		) {
			return null
		}

		ids.add(item.id)
		exercises.push({
			id: item.id,
			catalogId: item.catalogId,
			name: item.name.trim(),
			group: group.id,
			targetSets,
			targetReps,
			targetWeightKg,
		})
	}

	return exercises
}

export function moveWorkoutExercise<T extends { id: string }>(
	exercises: readonly T[],
	id: string,
	direction: -1 | 1,
): T[] {
	const index = exercises.findIndex((exercise) => exercise.id === id)
	const nextIndex = index + direction
	if (index < 0 || nextIndex < 0 || nextIndex >= exercises.length) return [...exercises]

	const reordered = [...exercises]
	const current = reordered[index]
	const next = reordered[nextIndex]
	if (!current || !next) return reordered
	reordered[index] = next
	reordered[nextIndex] = current
	return reordered
}
