import { describe, expect, it } from 'vitest'
import { workoutSessionCountLabel } from './workoutSessionCountLabel'

describe('workoutSessionCountLabel', () => {
	it.each([
		[1, 'сесія'],
		[2, 'сесії'],
		[5, 'сесій'],
		[11, 'сесій'],
		[21, 'сесія'],
	])('formats %i sessions as %s', (count, label) => {
		expect(workoutSessionCountLabel(count)).toBe(label)
	})
})
