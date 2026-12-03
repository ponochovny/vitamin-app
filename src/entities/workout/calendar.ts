export interface WorkoutCalendarDay {
	date: string
	day: number
	weekdayIndex: number
}

export interface WorkoutCalendarWeek {
	startDate: string
	endDate: string
	days: WorkoutCalendarDay[]
}

function parseDateKey(value: string): Date {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		throw new RangeError('Workout calendar date must use YYYY-MM-DD format.')
	}

	const year = Number(value.slice(0, 4))
	const month = Number(value.slice(5, 7))
	const day = Number(value.slice(8, 10))
	if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
		throw new RangeError('Workout calendar date must be a valid calendar date.')
	}

	const date = new Date(0)
	date.setUTCFullYear(year, month - 1, day)
	date.setUTCHours(0, 0, 0, 0)
	if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
		throw new RangeError('Workout calendar date must be a valid calendar date.')
	}
	return date
}

function toDateKey(date: Date): string {
	const year = date.getUTCFullYear()
	if (year < 1 || year > 9999) {
		throw new RangeError('Workout calendar date must be within years 0001–9999.')
	}
	return `${String(year).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

export function buildWorkoutCalendarWeek(dateKey: string): WorkoutCalendarWeek {
	const monday = parseDateKey(dateKey)
	monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
	const days = Array.from({ length: 7 }, (_, weekdayIndex) => {
		const date = new Date(monday)
		date.setUTCDate(monday.getUTCDate() + weekdayIndex)
		return {
			date: toDateKey(date),
			day: date.getUTCDate(),
			weekdayIndex,
		}
	})
	const startDate = days[0]?.date
	const endDate = days[6]?.date
	if (!startDate || !endDate) throw new Error('Workout calendar week could not be created.')

	return { startDate, endDate, days }
}

export function shiftWorkoutCalendarWeek(dateKey: string, direction: -1 | 1): string {
	const date = parseDateKey(dateKey)
	date.setUTCDate(date.getUTCDate() + direction * 7)
	return toDateKey(date)
}
