import { getLocalDate } from '../../shared/date'
import type { WorkoutSessionExercise } from './sessionModel'

export const WORKOUT_INTENSITIES = [
	{ value: 'light', label: 'Легка', met: 3.5 },
	{ value: 'moderate', label: 'Помірна', met: 5 },
	{ value: 'vigorous', label: 'Інтенсивна', met: 6 },
] as const

export type WorkoutIntensity = (typeof WORKOUT_INTENSITIES)[number]['value']

export interface WorkoutCalorieEstimate {
	durationMinutes: number
	bodyWeightKg: number
	intensity: WorkoutIntensity
	calories: number
}

export interface WorkoutCalorieSessionInput {
	id: string
	name: string
	completed_at: string | null
	duration_minutes?: number | null
	body_weight_kg?: number | null
	intensity?: WorkoutIntensity | null
	estimated_calories?: number | null
	exercises: readonly WorkoutSessionExercise[]
}

export interface WorkoutExerciseCalorieSummary {
	id: string
	name: string
	calories: number | null
}

export interface WorkoutSessionCalorieSummary {
	id: string
	name: string
	completedAt: string
	exercises: WorkoutExerciseCalorieSummary[]
	calories: number | null
	durationMinutes: number | null
	unestimatedExerciseCount: number
}

export interface WorkoutDayCalorieSummary {
	sessions: WorkoutSessionCalorieSummary[]
	totalCalories: number | null
	totalExerciseCount: number
	unestimatedExerciseCount: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isWorkoutIntensity(value: unknown): value is WorkoutIntensity {
	return WORKOUT_INTENSITIES.some((intensity) => intensity.value === value)
}

export function estimateWorkoutCalories(
	durationMinutes: number,
	bodyWeightKg: number,
	intensity: WorkoutIntensity,
): number | null {
	const selectedIntensity = WORKOUT_INTENSITIES.find((item) => item.value === intensity)
	if (
		!selectedIntensity ||
		!Number.isSafeInteger(durationMinutes) ||
		durationMinutes < 1 ||
		durationMinutes > 600 ||
		!Number.isFinite(bodyWeightKg) ||
		bodyWeightKg < 20 ||
		bodyWeightKg > 400
	) {
		return null
	}

	return Math.round((selectedIntensity.met * 3.5 * bodyWeightKg * durationMinutes) / 200)
}

export function parseWorkoutCalorieEstimate(value: unknown): WorkoutCalorieEstimate | null {
	if (!isRecord(value)) return null
	const { durationMinutes, bodyWeightKg, intensity, calories } = value
	const expectedCalories =
		typeof durationMinutes === 'number' && typeof bodyWeightKg === 'number' && isWorkoutIntensity(intensity)
			? estimateWorkoutCalories(durationMinutes, bodyWeightKg, intensity)
			: null
	if (
		typeof durationMinutes !== 'number' ||
		typeof bodyWeightKg !== 'number' ||
		!isWorkoutIntensity(intensity) ||
		typeof calories !== 'number' ||
		!Number.isSafeInteger(calories) ||
		expectedCalories === null ||
		calories !== expectedCalories
	) {
		return null
	}

	return { durationMinutes, bodyWeightKg, intensity, calories }
}

export function getWorkoutLocalDate(timestamp: string | null): string | null {
	if (!timestamp) return null
	const date = new Date(timestamp)
	return Number.isNaN(date.getTime()) ? null : getLocalDate(date)
}

export function summarizeWorkoutDay(sessions: readonly WorkoutCalorieSessionInput[]): WorkoutDayCalorieSummary {
	const summaries = sessions.flatMap((session) => {
		if (!session.completed_at) return []
		const completedExercises = session.exercises.filter((exercise) => exercise.status === 'completed')
		const exercises = completedExercises.map((exercise) => ({
			id: exercise.id,
			name: exercise.name,
			calories: exercise.calorieEstimate?.calories ?? null,
		}))
		const estimatedExercises = completedExercises.filter((exercise) => exercise.calorieEstimate)
		const legacyCalories = estimatedExercises.reduce(
			(total, exercise) => total + (exercise.calorieEstimate?.calories ?? 0),
			0,
		)
		const sessionCalories = typeof session.estimated_calories === 'number' ? session.estimated_calories : null
		const calories = sessionCalories ?? (estimatedExercises.length ? legacyCalories : null)
		const unestimatedExerciseCount =
			sessionCalories !== null ? 0 : completedExercises.length - estimatedExercises.length

		return [
			{
				id: session.id,
				name: session.name,
				completedAt: session.completed_at,
				exercises,
				calories,
				durationMinutes:
					typeof session.duration_minutes === 'number'
						? session.duration_minutes
						: unestimatedExerciseCount === 0 && estimatedExercises.length
							? estimatedExercises.reduce(
									(total, exercise) => total + (exercise.calorieEstimate?.durationMinutes ?? 0),
									0,
								)
							: null,
				unestimatedExerciseCount,
			},
		]
	})

	const estimatedSessions = summaries.filter((session) => session.calories !== null)
	const unestimatedExerciseCount = summaries.reduce((total, session) => total + session.unestimatedExerciseCount, 0)

	return {
		sessions: summaries.sort((left, right) => right.completedAt.localeCompare(left.completedAt)),
		totalCalories: estimatedSessions.length
			? summaries.reduce((total, session) => total + (session.calories ?? 0), 0)
			: null,
		totalExerciseCount: summaries.reduce((total, session) => total + session.exercises.length, 0),
		unestimatedExerciseCount,
	}
}
