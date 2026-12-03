import { describe, expect, it } from 'vitest'
import {
	movePendingWorkoutExercise,
	parseWorkoutSessionExercises,
	parseWorkoutSessionSet,
	reorderPendingWorkoutExercise,
} from './sessionModel'
import type { WorkoutSessionExercise, WorkoutSessionSet } from './sessionModel'

const exercises: WorkoutSessionExercise[] = [
	{
		id: 'item-1',
		catalogId: 'squat',
		name: 'Присідання',
		group: 'legs_glutes',
		targetSets: 3,
		targetReps: 8,
		targetWeightKg: 20,
		status: 'completed',
	},
	{
		id: 'item-2',
		catalogId: 'plank',
		name: 'Планка',
		group: 'core',
		targetSets: null,
		targetReps: null,
		targetWeightKg: null,
		status: 'pending',
	},
	{
		id: 'item-3',
		catalogId: 'push-up',
		name: 'Віджимання',
		group: 'chest',
		targetSets: null,
		targetReps: 10,
		targetWeightKg: null,
		status: 'pending',
	},
]

const savedSet: WorkoutSessionSet = {
	id: 'set-1',
	user_id: 'user-1',
	session_id: 'session-1',
	exercise_id: 'item-2',
	exercise_name: 'Планка',
	set_number: 1,
	reps: 8,
	weight_kg: null,
	completed_at: '2026-12-02T10:00:00.000Z',
}

describe('parseWorkoutSessionExercises', () => {
	it('validates the exercise snapshot and its execution status', () => {
		expect(parseWorkoutSessionExercises(exercises)).toEqual(exercises)
		expect(parseWorkoutSessionExercises([])).toBeNull()
		expect(
			parseWorkoutSessionExercises([{ ...exercises[0], status: 'in-progress' }]),
		).toBeNull()
	})

	it('preserves a valid estimate and rejects inconsistent persisted calorie data', () => {
		const estimate = {
			durationMinutes: 10,
			bodyWeightKg: 70,
			intensity: 'moderate',
			calories: 61,
		}
		expect(
			parseWorkoutSessionExercises([{ ...exercises[0], calorieEstimate: estimate }])?.[0]?.calorieEstimate,
		).toEqual(estimate)
		expect(
			parseWorkoutSessionExercises([
				{ ...exercises[0], calorieEstimate: { ...estimate, durationMinutes: 0 } },
			]),
		).toBeNull()
		expect(
			parseWorkoutSessionExercises([
				{ ...exercises[0], calorieEstimate: { ...estimate, calories: 100 } },
			]),
		).toBeNull()
	})
})

describe('movePendingWorkoutExercise', () => {
	it('reorders only pending exercises and preserves finished history', () => {
		expect(movePendingWorkoutExercise(exercises, 'item-3', -1)).toEqual([
			exercises[0],
			exercises[2],
			exercises[1],
		])
		expect(movePendingWorkoutExercise(exercises, 'item-1', 1)).toEqual(exercises)
	})
})

describe('reorderPendingWorkoutExercise', () => {
	it('drops a pending exercise before or after another pending exercise', () => {
		expect(reorderPendingWorkoutExercise(exercises, 'item-3', 'item-2', 'before')).toEqual([
			exercises[0],
			exercises[2],
			exercises[1],
		])
		expect(reorderPendingWorkoutExercise(exercises, 'item-2', 'item-3', 'after')).toEqual([
			exercises[0],
			exercises[2],
			exercises[1],
		])
	})

	it('does not move finished exercises or accept a finished drop target', () => {
		expect(reorderPendingWorkoutExercise(exercises, 'item-1', 'item-2', 'after')).toEqual(exercises)
		expect(reorderPendingWorkoutExercise(exercises, 'item-2', 'item-1', 'before')).toEqual(exercises)
	})
})

describe('parseWorkoutSessionSet', () => {
	it('accepts a saved set without weight and rejects impossible values', () => {
		expect(parseWorkoutSessionSet(savedSet)).toEqual(savedSet)
		expect(parseWorkoutSessionSet({ ...savedSet, set_number: 0 })).toBeNull()
		expect(parseWorkoutSessionSet({ ...savedSet, reps: 0 })).toBeNull()
		expect(parseWorkoutSessionSet({ ...savedSet, weight_kg: -1 })).toBeNull()
	})
})
