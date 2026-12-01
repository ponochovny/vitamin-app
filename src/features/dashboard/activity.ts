export type ActivityKind = 'walk' | 'run' | 'strength' | 'yoga' | 'other'
export type ActivityLevel = 1 | 2 | 3 | 4 | 5

export type ActivityMeasurement =
	| { type: 'steps'; value: number }
	| { type: 'distanceKm'; value: number }

export interface ActivityExercise {
	name: string
	durationMinutes: number
}

export interface ActivitySubmission {
	kind: ActivityKind
	level: ActivityLevel | null
	durationMinutes: number | null
	measurement: ActivityMeasurement | null
	exercises: ActivityExercise[]
	entryDate: string
}

export function resolveActivityDuration(
	enteredDurationMinutes: number | null,
	exercises: readonly ActivityExercise[],
): number | null {
	if (enteredDurationMinutes !== null) return enteredDurationMinutes
	const totalMinutes = exercises.reduce((sum, exercise) => sum + exercise.durationMinutes, 0)
	return totalMinutes > 0 ? totalMinutes : null
}

export function summarizeActivityExercises(value: unknown): string | null {
	if (!Array.isArray(value)) return null

	const exercises = value.flatMap((item) => {
		if (typeof item !== 'object' || item === null || Array.isArray(item)) return []
		if (!('name' in item) || typeof item.name !== 'string') return []
		if (!('durationMinutes' in item) || typeof item.durationMinutes !== 'number') return []
		const name = item.name.trim()
		return name && item.durationMinutes > 0
			? [`${name} · ${item.durationMinutes} хв`]
			: []
	})
	return exercises.length ? exercises.join(', ') : null
}
