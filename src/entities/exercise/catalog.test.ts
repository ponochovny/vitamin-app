import { describe, expect, it } from 'vitest'
import {
	EXERCISE_GROUPS,
	STANDARD_EXERCISES,
	filterExerciseCatalog,
	mapUserExercisesToCatalogItems,
	normalizeExerciseName,
} from './catalog'

describe('mapUserExercisesToCatalogItems', () => {
	it('preserves the custom exercise fields and prefixes its ID', () => {
		expect(
			mapUserExercisesToCatalogItems([
				{ id: 'exercise-1', name: 'Тяга гумової стрічки', group_key: 'back' },
			]),
		).toEqual([
			{
				id: 'custom-exercise-1',
				name: 'Тяга гумової стрічки',
				group: 'back',
				source: 'custom',
			},
		])
	})
})

describe('filterExerciseCatalog', () => {
	it('searches exercise names without case sensitivity and filters by group', () => {
		const results = filterExerciseCatalog(STANDARD_EXERCISES, 'ЖИМ', 'chest')

		expect(results.map((exercise) => exercise.name)).toEqual([
			'Віджимання',
			'Жим штанги лежачи',
			'Жим гантелей лежачи',
			'Жим гантелей на похилій лаві',
		])
	})

	it('matches every group when the all filter is selected', () => {
		const results = filterExerciseCatalog(STANDARD_EXERCISES, '', 'all')
		const groups = new Set(results.map((exercise) => exercise.group))

		expect(results).toEqual(STANDARD_EXERCISES)
		expect([...groups].every((id) => EXERCISE_GROUPS.some((group) => group.id === id))).toBe(true)
	})
})

describe('normalizeExerciseName', () => {
	it('trims whitespace and normalizes case for duplicate checks', () => {
		expect(normalizeExerciseName('  ПЛАНКА ')).toBe(normalizeExerciseName('планка'))
	})
})
