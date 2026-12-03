import { describe, expect, it } from 'vitest'
import {
	estimateWorkoutCalories,
	getWorkoutLocalDate,
	summarizeWorkoutDay,
} from './calories'
import type { WorkoutCalorieSessionInput } from './calories'
import type { WorkoutSessionExercise } from './sessionModel'

const estimate = {
	durationMinutes: 10,
	bodyWeightKg: 70,
	intensity: 'moderate' as const,
	calories: 61,
}

const completedExercise: WorkoutSessionExercise = {
	id: 'exercise-1',
	catalogId: 'barbell-squat',
	name: 'Присідання',
	group: 'legs_glutes',
	targetSets: 3,
	targetReps: 8,
	targetWeightKg: 50,
	status: 'completed',
	calorieEstimate: estimate,
}

describe('estimateWorkoutCalories', () => {
	it('uses the selected MET intensity, duration, and body mass', () => {
		expect(estimateWorkoutCalories(10, 70, 'light')).toBe(43)
		expect(estimateWorkoutCalories(10, 70, 'moderate')).toBe(61)
		expect(estimateWorkoutCalories(10, 70, 'vigorous')).toBe(74)
		expect(estimateWorkoutCalories(0, 70, 'moderate')).toBeNull()
		expect(estimateWorkoutCalories(10, 19, 'moderate')).toBeNull()
	})
})

describe('getWorkoutLocalDate', () => {
	it('uses the Kyiv calendar date across daylight-saving offsets', () => {
		expect(getWorkoutLocalDate('2026-07-14T21:30:00.000Z')).toBe('2026-07-15')
		expect(getWorkoutLocalDate('2026-01-14T22:30:00.000Z')).toBe('2026-01-15')
		expect(getWorkoutLocalDate(null)).toBeNull()
	})
})

describe('summarizeWorkoutDay', () => {
	it('uses the saved workout-level estimate without requiring exercise durations', () => {
		const sessions: WorkoutCalorieSessionInput[] = [
			{
				id: 'session-1',
				name: 'План А',
				completed_at: '2026-12-03T10:00:00.000Z',
				duration_minutes: 30,
				body_weight_kg: 70,
				intensity: 'moderate',
				estimated_calories: 184,
				exercises: [{ ...completedExercise, calorieEstimate: null }],
			},
		]

		expect(summarizeWorkoutDay(sessions)).toEqual({
			sessions: [
				{
					id: 'session-1',
					name: 'План А',
					completedAt: '2026-12-03T10:00:00.000Z',
					exercises: [{ id: 'exercise-1', name: 'Присідання', calories: null }],
					calories: 184,
					durationMinutes: 30,
					unestimatedExerciseCount: 0,
				},
			],
			totalCalories: 184,
			totalExerciseCount: 1,
			unestimatedExerciseCount: 0,
		})
	})

	it('sums only completed estimates and marks legacy exercises without estimates', () => {
		const sessions: WorkoutCalorieSessionInput[] = [
			{
				id: 'session-1',
				name: 'План А',
				completed_at: '2026-12-03T10:00:00.000Z',
				exercises: [
					completedExercise,
					{
						...completedExercise,
						id: 'exercise-2',
						status: 'completed',
						calorieEstimate: undefined,
					},
					{
						...completedExercise,
						id: 'exercise-3',
						status: 'skipped',
						calorieEstimate: { ...estimate, calories: 100 },
					},
				],
			},
			{
				id: 'session-2',
				name: 'Стара сесія',
				completed_at: '2026-12-02T10:00:00.000Z',
				exercises: [{ ...completedExercise, id: 'exercise-4', calorieEstimate: null }],
			},
		]

		expect(summarizeWorkoutDay(sessions)).toEqual({
			sessions: [
				{
					id: 'session-1',
					name: 'План А',
					completedAt: '2026-12-03T10:00:00.000Z',
					exercises: [
						{ id: 'exercise-1', name: 'Присідання', calories: 61 },
						{ id: 'exercise-2', name: 'Присідання', calories: null },
					],
					calories: 61,
					durationMinutes: null,
					unestimatedExerciseCount: 1,
				},
				{
					id: 'session-2',
					name: 'Стара сесія',
					completedAt: '2026-12-02T10:00:00.000Z',
					exercises: [{ id: 'exercise-4', name: 'Присідання', calories: null }],
					calories: null,
					durationMinutes: null,
					unestimatedExerciseCount: 1,
				},
			],
			totalCalories: 61,
			totalExerciseCount: 3,
			unestimatedExerciseCount: 2,
		})
	})
})
