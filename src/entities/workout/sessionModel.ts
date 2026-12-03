import { parseWorkoutPlanExercises, type WorkoutPlanExercise } from './model'
import { parseWorkoutCalorieEstimate } from './calories'
import type { WorkoutCalorieEstimate } from './calories'

export type WorkoutSessionExerciseStatus = 'pending' | 'completed' | 'skipped'

export interface WorkoutSessionExercise extends WorkoutPlanExercise {
	status: WorkoutSessionExerciseStatus
	calorieEstimate?: WorkoutCalorieEstimate | null
}

export interface WorkoutSessionDraft {
	name: string
	exercises: WorkoutSessionExercise[]
}

export interface WorkoutSessionSetDraft {
	exerciseId: string
	exerciseName: string
	setNumber: number
	reps: number
	weightKg: number | null
}

export interface WorkoutSessionSet {
	id: string
	user_id: string
	session_id: string
	exercise_id: string
	exercise_name: string
	set_number: number
	reps: number
	weight_kg: number | null
	completed_at: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPositiveInteger(value: unknown): value is number {
	return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function isSessionExerciseStatus(value: unknown): value is WorkoutSessionExerciseStatus {
	return value === 'pending' || value === 'completed' || value === 'skipped'
}

export function parseWorkoutSessionExercises(value: unknown): WorkoutSessionExercise[] | null {
	if (!Array.isArray(value)) return null

	const planExercises = parseWorkoutPlanExercises(
		value.map((item) => {
			if (!isRecord(item)) return item
			const { status: _status, calorieEstimate: _calorieEstimate, ...exercise } = item
			return exercise
		}),
	)
	if (!planExercises) return null

	const exercises: WorkoutSessionExercise[] = []
	for (let index = 0; index < value.length; index += 1) {
		const item = value[index]
		const exercise = planExercises[index]
		if (!isRecord(item) || !exercise) return null
		if (!isSessionExerciseStatus(item.status)) return null
		const hasCalorieEstimate = Object.prototype.hasOwnProperty.call(item, 'calorieEstimate')
		const calorieEstimate =
			item.calorieEstimate === null || item.calorieEstimate === undefined
				? null
				: parseWorkoutCalorieEstimate(item.calorieEstimate)
		if (item.calorieEstimate !== null && item.calorieEstimate !== undefined && !calorieEstimate) return null
		exercises.push({
			...exercise,
			status: item.status,
			...(hasCalorieEstimate ? { calorieEstimate } : {}),
		})
	}

	return exercises
}

export function parseWorkoutSessionSet(value: unknown): WorkoutSessionSet | null {
	if (!isRecord(value)) return null
	const {
		id,
		user_id,
		session_id,
		exercise_id,
		exercise_name,
		set_number,
		reps,
		weight_kg,
		completed_at,
	} = value
	if (
		typeof id !== 'string' ||
		typeof user_id !== 'string' ||
		typeof session_id !== 'string' ||
		typeof exercise_id !== 'string' ||
		typeof exercise_name !== 'string' ||
		!exercise_name.trim() ||
		!isPositiveInteger(set_number) ||
		!isPositiveInteger(reps) ||
		(weight_kg !== null && (typeof weight_kg !== 'number' || !Number.isFinite(weight_kg) || weight_kg < 0)) ||
		typeof completed_at !== 'string'
	) {
		return null
	}

	return {
		id,
		user_id,
		session_id,
		exercise_id,
		exercise_name: exercise_name.trim(),
		set_number,
		reps,
		weight_kg,
		completed_at,
	}
}

export function movePendingWorkoutExercise(
	exercises: readonly WorkoutSessionExercise[],
	id: string,
	direction: -1 | 1,
): WorkoutSessionExercise[] {
	const finished = exercises.filter((exercise) => exercise.status !== 'pending')
	const pending = exercises.filter((exercise) => exercise.status === 'pending')
	const index = pending.findIndex((exercise) => exercise.id === id)
	const nextIndex = index + direction
	if (index < 0 || nextIndex < 0 || nextIndex >= pending.length) return [...exercises]

	const reordered = [...pending]
	const current = reordered[index]
	const next = reordered[nextIndex]
	if (!current || !next) return [...exercises]
	reordered[index] = next
	reordered[nextIndex] = current
	return [...finished, ...reordered]
}

export function reorderPendingWorkoutExercise(
	exercises: readonly WorkoutSessionExercise[],
	id: string,
	targetId: string,
	position: 'before' | 'after',
): WorkoutSessionExercise[] {
	const finished = exercises.filter((exercise) => exercise.status !== 'pending')
	const pending = exercises.filter((exercise) => exercise.status === 'pending')
	const sourceIndex = pending.findIndex((exercise) => exercise.id === id)
	if (sourceIndex < 0 || id === targetId) return [...exercises]

	const [moving] = pending.splice(sourceIndex, 1)
	if (!moving) return [...exercises]

	const targetIndex = pending.findIndex((exercise) => exercise.id === targetId)
	if (targetIndex < 0) return [...exercises]
	pending.splice(targetIndex + (position === 'after' ? 1 : 0), 0, moving)

	return [...finished, ...pending]
}

export function createWorkoutSessionExercises(
	exercises: readonly WorkoutPlanExercise[],
	createId: () => string,
): WorkoutSessionExercise[] {
	return exercises.map((exercise) => ({
		...exercise,
		id: createId(),
		status: 'pending',
		calorieEstimate: null,
	}))
}
