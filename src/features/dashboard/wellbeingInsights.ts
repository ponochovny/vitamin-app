import { calculateSleepDurationMinutes } from './sleep'

export interface InsightDay {
	date: string
	moods: Partial<Record<string, { score?: number }>>
	sleep: { value: { bedtime: string; wakeTime: string } } | null
	calories: number
}

export interface WellbeingInsights {
	moodAverage: number | null
	moodDayCount: number
	sleepAverageMinutes: number | null
	sleepDayCount: number
	foodAverageCalories: number | null
	foodDayCount: number
	sleepMoodComparison: {
		betterMoodSleepMinutes: number
		otherMoodSleepMinutes: number
	} | null
}

export function buildWellbeingInsights(days: readonly InsightDay[]): WellbeingInsights {
	const recentDays = [...days].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7)
	const dailyMoodScores = recentDays.map((day) => ({
		date: day.date,
		scores: getMoodScores(day),
	}))
	const moodScores = dailyMoodScores.flatMap(({ scores }) => scores)
	const moodDayCount = new Set(
		dailyMoodScores
			.filter(({ scores }) => scores.length > 0)
			.map(({ date }) => date),
	).size
	const sleepMinutes = recentDays.flatMap((day) => {
		if (!day.sleep) return []
		const duration = calculateSleepDurationMinutes(
			day.sleep.value.bedtime,
			day.sleep.value.wakeTime,
		)
		return duration ? [duration] : []
	})
	const foodCalories = recentDays.flatMap((day) =>
		day.calories > 0 ? [day.calories] : [],
	)

	const betterMoodSleep: number[] = []
	const otherMoodSleep: number[] = []
	for (const day of recentDays) {
		const scores = getMoodScores(day)
		if (!scores.length || !day.sleep) continue
		const duration = calculateSleepDurationMinutes(
			day.sleep.value.bedtime,
			day.sleep.value.wakeTime,
		)
		if (!duration) continue
		const moodAverage = scores.reduce((sum, score) => sum + score, 0) / scores.length
		;(moodAverage >= 4 ? betterMoodSleep : otherMoodSleep).push(duration)
	}

	return {
		moodAverage: average(moodScores),
		moodDayCount,
		sleepAverageMinutes: average(sleepMinutes),
		sleepDayCount: sleepMinutes.length,
		foodAverageCalories: average(foodCalories),
		foodDayCount: foodCalories.length,
		sleepMoodComparison:
			betterMoodSleep.length >= 2 && otherMoodSleep.length >= 2
				? {
						betterMoodSleepMinutes: average(betterMoodSleep)!,
						otherMoodSleepMinutes: average(otherMoodSleep)!,
					}
				: null,
	}
}

function getMoodScores(day: InsightDay): number[] {
	return Object.values(day.moods).flatMap((mood) =>
		typeof mood?.score === 'number' ? [mood.score] : [],
	)
}

function average(values: readonly number[]): number | null {
	if (!values.length) return null
	return values.reduce((sum, value) => sum + value, 0) / values.length
}
