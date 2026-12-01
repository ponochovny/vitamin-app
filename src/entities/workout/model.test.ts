import { describe, expect, it } from 'vitest'
import { moveWorkoutExercise, parseWorkoutPlanExercises, type WorkoutPlanExercise } from './model'

const first: WorkoutPlanExercise = {
	id: 'one',
	catalogId: 'barbell-squat',
	name: 'Присідання зі штангою',
	group: 'legs_glutes',
	targetSets: 3,
	targetReps: 8,
	targetWeightKg: 50,
}
const second: WorkoutPlanExercise = {
	id: 'two',
	catalogId: 'plank',
	name: 'Планка',
	group: 'core',
	targetSets: null,
	targetReps: null,
	targetWeightKg: null,
}

describe('parseWorkoutPlanExercises', () => {
	it('accepts optional targets and trims exercise names', () => {
		expect(parseWorkoutPlanExercises([{ ...first, name: ' Присідання зі штангою ', targetSets: null }])).toEqual([
			{ ...first, name: 'Присідання зі штангою', targetSets: null },
		])
	})

	it('rejects empty plans, invalid targets, groups, and duplicate row ids', () => {
		expect(parseWorkoutPlanExercises([])).toBeNull()
		expect(parseWorkoutPlanExercises([{ ...first, targetSets: 0 }])).toBeNull()
		expect(parseWorkoutPlanExercises([{ ...first, group: 'unknown' }])).toBeNull()
		expect(parseWorkoutPlanExercises([first, { ...second, id: first.id }])).toBeNull()
	})
})

describe('moveWorkoutExercise', () => {
	it('moves an exercise and leaves boundary moves unchanged', () => {
		expect(moveWorkoutExercise([first, second], 'two', -1)).toEqual([second, first])
		expect(moveWorkoutExercise([first, second], 'one', -1)).toEqual([first, second])
		expect(moveWorkoutExercise([first, second], 'missing', 1)).toEqual([first, second])
	})
})
