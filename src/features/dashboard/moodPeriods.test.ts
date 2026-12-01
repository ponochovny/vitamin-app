import { describe, expect, it } from 'vitest'
import { DEFAULT_MOOD_PERIODS, normalizeMoodPeriodSettings } from './moodPeriods'

describe('normalizeMoodPeriodSettings', () => {
	it('returns defaults for missing profile settings', () => {
		const result = normalizeMoodPeriodSettings(null)
		expect(result).toEqual(DEFAULT_MOOD_PERIODS)
		expect(result.morning).not.toBe(DEFAULT_MOOD_PERIODS.morning)
		expect(result.day).not.toBe(DEFAULT_MOOD_PERIODS.day)
		expect(result.evening).not.toBe(DEFAULT_MOOD_PERIODS.evening)
		result.morning.label = 'Змінено'
		expect(DEFAULT_MOOD_PERIODS.morning.label).toBe('Ранок')
	})

	it('normalizes custom labels and anchors', () => {
		expect(
			normalizeMoodPeriodSettings({
				morning: { label: 'Після сна', question: 'Як прокинувся?', anchor: 'wake' },
			}).morning,
		).toEqual({
			label: 'Після сна',
			question: 'Як прокинувся?',
			anchor: 'wake',
		})
	})

	it('falls back for invalid anchors', () => {
		const result = normalizeMoodPeriodSettings({
			evening: { label: 'Спокій', question: 'Як завершив день?', anchor: 'bad' as never },
		})
		expect(result.evening.anchor).toBe('sleep')
	})
})
