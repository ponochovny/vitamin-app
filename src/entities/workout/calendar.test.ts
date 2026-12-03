import { describe, expect, it } from 'vitest'
import { buildWorkoutCalendarWeek, shiftWorkoutCalendarWeek } from './calendar'

describe('buildWorkoutCalendarWeek', () => {
	it('builds a Monday-to-Sunday week across month boundaries', () => {
		const week = buildWorkoutCalendarWeek('2026-12-03')

		expect(week.startDate).toBe('2026-11-30')
		expect(week.endDate).toBe('2026-12-06')
		expect(week.days.map((day) => day.date)).toEqual([
			'2026-11-30',
			'2026-12-01',
			'2026-12-02',
			'2026-12-03',
			'2026-12-04',
			'2026-12-05',
			'2026-12-06',
		])
	})

	it('rejects invalid calendar dates', () => {
		expect(() => buildWorkoutCalendarWeek('2026-02-30')).toThrow(RangeError)
	})
})

describe('shiftWorkoutCalendarWeek', () => {
	it('moves between weeks across year boundaries', () => {
		expect(shiftWorkoutCalendarWeek('2026-12-28', 1)).toBe('2027-01-04')
		expect(shiftWorkoutCalendarWeek('2027-01-04', -1)).toBe('2026-12-28')
	})
})
