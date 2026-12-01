import { describe, expect, it } from 'vitest'
import { resolveActivityDuration, summarizeActivityExercises } from './activity'

describe('resolveActivityDuration', () => {
	it('uses exercise minutes when no overall duration was entered', () => {
		expect(
			resolveActivityDuration(null, [
				{ name: 'Привітання сонцю', durationMinutes: 15 },
				{ name: 'Дихальна практика', durationMinutes: 10 },
			]),
		).toBe(25)
	})

	it('prefers an explicitly entered overall duration', () => {
		expect(resolveActivityDuration(40, [{ name: 'Розтяжка', durationMinutes: 15 }])).toBe(40)
	})

	it('returns null when neither duration nor exercises were provided', () => {
		expect(resolveActivityDuration(null, [])).toBeNull()
	})
})

describe('summarizeActivityExercises', () => {
	it('shows names and durations for saved exercises and ignores malformed entries', () => {
		expect(
			summarizeActivityExercises([
				{ name: 'Привітання сонцю', durationMinutes: 15 },
				null,
				{ name: 'Невідома тривалість' },
				{ name: 'Дихальна практика', durationMinutes: 10 },
			]),
		).toBe('Привітання сонцю · 15 хв, Дихальна практика · 10 хв')
	})

	it('returns no summary when there are no valid exercises', () => {
		expect(summarizeActivityExercises([])).toBeNull()
		expect(summarizeActivityExercises(null)).toBeNull()
	})
})
