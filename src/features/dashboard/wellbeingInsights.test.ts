import { describe, expect, it } from 'vitest'
import { buildWellbeingInsights } from './wellbeingInsights'

describe('buildWellbeingInsights', () => {
	it('calculates 7-day averages and sleep coincidence', () => {
		const result = buildWellbeingInsights([
			{
				date: '2026-11-26',
				moods: { morning: { score: 4 }, evening: { score: 5 } },
				sleep: { value: { bedtime: '23:00', wakeTime: '07:30' } },
				calories: 1800,
			},
			{
				date: '2026-11-25',
				moods: { morning: { score: 4 } },
				sleep: { value: { bedtime: '22:30', wakeTime: '07:30' } },
				calories: 2000,
			},
			{
				date: '2026-11-24',
				moods: { morning: { score: 2 }, evening: { score: 3 } },
				sleep: { value: { bedtime: '02:00', wakeTime: '07:00' } },
				calories: 2200,
			},
			{
				date: '2026-11-23',
				moods: { evening: { score: 3 } },
				sleep: { value: { bedtime: '01:00', wakeTime: '06:30' } },
				calories: 2100,
			},
		])

		expect(result.moodAverage).toBe(3.5)
		expect(result.moodDayCount).toBe(4)
		expect(result.sleepAverageMinutes).toBe(420)
		expect(result.foodAverageCalories).toBe(2025)
		expect(result.sleepMoodComparison).not.toBeNull()
	})

	it('counts distinct days with accepted mood scores while averaging every score', () => {
		const result = buildWellbeingInsights([
			{
				date: '2026-11-26',
				moods: { morning: { score: 2 }, evening: { score: 4 } },
				sleep: null,
				calories: 0,
			},
			{
				date: '2026-11-26',
				moods: { afternoon: { score: 5 } },
				sleep: null,
				calories: 0,
			},
			{
				date: '2026-11-25',
				moods: { morning: {} },
				sleep: null,
				calories: 0,
			},
		])

		expect(result.moodDayCount).toBe(1)
		expect(result.moodAverage).toBe(11 / 3)
	})

	it('returns insufficient coincidence data for short histories', () => {
		const result = buildWellbeingInsights([
			{
				date: '2026-11-26',
				moods: { morning: { score: 4 } },
				sleep: null,
				calories: 0,
			},
		])
		expect(result.sleepMoodComparison).toBeNull()
		expect(result.sleepAverageMinutes).toBeNull()
		expect(result.foodAverageCalories).toBeNull()
	})
})
