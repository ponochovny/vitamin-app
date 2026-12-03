import { getWorkoutLocalDate } from './calories'
import type { WorkoutSession } from './api/workoutSessionApi'
import type { WorkoutSessionSet } from './sessionModel'

export type WorkoutProgressPeriodDays = 30 | 90 | 365
export type WorkoutProgressMetric = 'weight_kg' | 'reps'

export interface WorkoutProgressPoint {
	date: string
	value: number
	sessionId: string
}

export interface WorkoutProgressExercise {
	id: string
	name: string
	sessionCount: number
	metric: WorkoutProgressMetric
	points: WorkoutProgressPoint[]
}

interface ExerciseSessionSets {
	date: string
	sessionId: string
	sets: WorkoutSessionSet[]
}

interface ExerciseAccumulator {
	id: string
	name: string
	sessions: ExerciseSessionSets[]
}

function parseDateKey(value: string): Date {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		throw new RangeError('Workout progress date must use YYYY-MM-DD format.')
	}

	const year = Number(value.slice(0, 4))
	const month = Number(value.slice(5, 7))
	const day = Number(value.slice(8, 10))
	const date = new Date(0)
	date.setUTCFullYear(year, month - 1, day)
	date.setUTCHours(0, 0, 0, 0)
	if (
		year < 1 ||
		year > 9999 ||
		date.getUTCFullYear() !== year ||
		date.getUTCMonth() !== month - 1 ||
		date.getUTCDate() !== day
	) {
		throw new RangeError('Workout progress date must be a valid calendar date.')
	}
	return date
}

function toDateKey(date: Date): string {
	const year = date.getUTCFullYear()
	if (year < 1 || year > 9999) {
		throw new RangeError('Workout progress date must be within years 0001–9999.')
	}
	return `${String(year).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

export function getWorkoutProgressStartDate(today: string, periodDays: WorkoutProgressPeriodDays): string {
	const start = parseDateKey(today)
	start.setUTCDate(start.getUTCDate() - periodDays + 1)
	return toDateKey(start)
}

export function getWorkoutProgressSessions(
	sessions: readonly WorkoutSession[],
	today: string,
	periodDays: WorkoutProgressPeriodDays,
): WorkoutSession[] {
	const startDate = getWorkoutProgressStartDate(today, periodDays)
	return sessions.filter((session) => {
		if (!session.completed_at) return false
		const date = getWorkoutLocalDate(session.completed_at)
		return date !== null && date >= startDate && date <= today
	})
}

export function buildWorkoutProgress(
	sessions: readonly WorkoutSession[],
	sets: readonly WorkoutSessionSet[],
	today: string,
	periodDays: WorkoutProgressPeriodDays,
): WorkoutProgressExercise[] {
	const sessionsInPeriod = getWorkoutProgressSessions(sessions, today, periodDays)
	const sessionDates = new Map(
		sessionsInPeriod.flatMap((session) => {
			const date = session.completed_at ? getWorkoutLocalDate(session.completed_at) : null
			return date ? [[session.id, date] as const] : []
		}),
	)
	const setsBySessionExercise = new Map<string, Map<string, WorkoutSessionSet[]>>()
	for (const set of sets) {
		if (!sessionDates.has(set.session_id)) continue
		const sessionSets = setsBySessionExercise.get(set.session_id) ?? new Map<string, WorkoutSessionSet[]>()
		const exerciseSets = sessionSets.get(set.exercise_id) ?? []
		exerciseSets.push(set)
		sessionSets.set(set.exercise_id, exerciseSets)
		setsBySessionExercise.set(set.session_id, sessionSets)
	}

	const exercises = new Map<string, ExerciseAccumulator>()
	for (const session of sessionsInPeriod) {
		const date = sessionDates.get(session.id)
		if (!date) continue
		for (const exercise of session.exercises) {
			if (exercise.status !== 'completed') continue
			const exerciseSets = setsBySessionExercise.get(session.id)?.get(exercise.id) ?? []
			if (!exerciseSets.length) continue
			const accumulator = exercises.get(exercise.catalogId) ?? {
				id: exercise.catalogId,
				name: exercise.name,
				sessions: [],
			}
			accumulator.sessions.push({ date, sessionId: session.id, sets: exerciseSets })
			exercises.set(exercise.catalogId, accumulator)
		}
	}

	return [...exercises.values()]
		.map((exercise) => {
			const metric: WorkoutProgressMetric = exercise.sessions.some((entry) =>
				entry.sets.some((set) => set.weight_kg !== null),
			)
				? 'weight_kg'
				: 'reps'
			const dailyMaxima = new Map<string, WorkoutProgressPoint>()
			for (const entry of exercise.sessions) {
				for (const set of entry.sets) {
					const value = metric === 'weight_kg' ? set.weight_kg : set.reps
					if (value === null) continue
					const current = dailyMaxima.get(entry.date)
					if (!current || value > current.value) {
						dailyMaxima.set(entry.date, { date: entry.date, value, sessionId: entry.sessionId })
					}
				}
			}
			return {
				id: exercise.id,
				name: exercise.name,
				sessionCount: new Set(exercise.sessions.map((entry) => entry.sessionId)).size,
				metric,
				points: [...dailyMaxima.values()].sort((left, right) => left.date.localeCompare(right.date)),
			}
		})
		.sort((left, right) => right.sessionCount - left.sessionCount || left.name.localeCompare(right.name, 'uk-UA'))
}
