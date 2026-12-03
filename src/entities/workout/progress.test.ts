import { describe, expect, it } from 'vitest'
import type { WorkoutSession } from './api/workoutSessionApi'
import type { WorkoutSessionSet } from './sessionModel'
import { buildWorkoutProgress, getWorkoutProgressStartDate, getWorkoutProgressSessions } from './progress'

function createExercise(id: string, catalogId: string, name: string) {
	return {
		id,
		catalogId,
		name,
		group: 'chest' as const,
		targetSets: null,
		targetReps: null,
		targetWeightKg: null,
		status: 'completed' as const,
	}
}

function createSession(id: string, completedAt: string, exercises: WorkoutSession['exercises']): WorkoutSession {
	return {
		id,
		user_id: 'user-1',
		name: 'Тренування',
		exercises,
		status: 'completed',
		started_at: completedAt,
		completed_at: completedAt,
		duration_minutes: null,
		body_weight_kg: null,
		intensity: null,
		estimated_calories: null,
		created_at: completedAt,
		updated_at: completedAt,
	}
}

function createSet(
	id: string,
	sessionId: string,
	exerciseId: string,
	exerciseName: string,
	reps: number,
	weightKg: number | null,
): WorkoutSessionSet {
	return {
		id,
		user_id: 'user-1',
		session_id: sessionId,
		exercise_id: exerciseId,
		exercise_name: exerciseName,
		set_number: 1,
		reps,
		weight_kg: weightKg,
		completed_at: '2026-12-03T10:00:00.000Z',
	}
}

describe('getWorkoutProgressStartDate', () => {
	it('includes the selected number of local calendar days', () => {
		expect(getWorkoutProgressStartDate('2026-12-03', 90)).toBe('2026-09-05')
	})
})

describe('getWorkoutProgressSessions', () => {
	it('uses Kyiv completion dates and excludes sessions outside the selected period', () => {
		const inside = createSession('inside', '2026-09-05T00:30:00.000Z', [])
		const outside = createSession('outside', '2026-09-04T20:59:00.000Z', [])
		const future = createSession('future', '2026-12-03T22:30:00.000Z', [])

		expect(getWorkoutProgressSessions([inside, outside, future], '2026-12-03', 90).map((session) => session.id)).toEqual([
			'inside',
		])
	})
})

describe('buildWorkoutProgress', () => {
	it('groups sessions by catalog exercise and records daily maximum external weight without filling missing values', () => {
		const squat1 = createExercise('session-exercise-1', 'barbell-squat', 'Присідання зі штангою')
		const squat2 = createExercise('session-exercise-2', 'barbell-squat', 'Присідання зі штангою')
		const first = createSession('session-1', '2026-12-02T18:00:00.000Z', [squat1])
		const second = createSession('session-2', '2026-12-03T18:00:00.000Z', [squat2])
		const sets = [
			createSet('set-1', 'session-1', squat1.id, squat1.name, 8, 40),
			createSet('set-2', 'session-1', squat1.id, squat1.name, 6, 50),
			createSet('set-3', 'session-2', squat2.id, squat2.name, 8, null),
		]

		expect(buildWorkoutProgress([first, second], sets, '2026-12-03', 30)).toEqual([
			{
				id: 'barbell-squat',
				name: 'Присідання зі штангою',
				sessionCount: 2,
				metric: 'weight_kg',
				points: [{ date: '2026-12-02', value: 50, sessionId: 'session-1' }],
			},
		])
	})

	it('uses the maximum repetitions for an exercise with no recorded external weight', () => {
		const pushUp = createExercise('session-exercise-1', 'push-up', 'Віджимання')
		const session = createSession('session-1', '2026-12-03T10:00:00.000Z', [pushUp])
		const sets = [
			createSet('set-1', 'session-1', pushUp.id, pushUp.name, 8, null),
			createSet('set-2', 'session-1', pushUp.id, pushUp.name, 12, null),
		]

		expect(buildWorkoutProgress([session], sets, '2026-12-03', 90)[0]).toMatchObject({
			id: 'push-up',
			metric: 'reps',
			points: [{ date: '2026-12-03', value: 12, sessionId: 'session-1' }],
		})
	})
})
