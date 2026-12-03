<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { getWorkoutLocalDate, summarizeWorkoutDay } from '~/src/entities/workout/calories'
import { buildWorkoutCalendarWeek, shiftWorkoutCalendarWeek } from '~/src/entities/workout/calendar'
import type { WorkoutSession } from '~/src/entities/workout/api/workoutSessionApi'
import { formatNumber } from '~/src/shared/numbers'
import { getLocalDate } from '~/src/shared/date'
import { Button } from '~/src/shared/ui/button'

const props = defineProps<{
	sessions: readonly WorkoutSession[]
	loading: boolean
	error: string
}>()

const emit = defineEmits<{
	retry: []
}>()

const todayDate = shallowRef(getLocalDate())
const currentWeekStart = computed(() => buildWorkoutCalendarWeek(todayDate.value).startDate)
const weekStart = shallowRef(currentWeekStart.value)
const selectedDate = shallowRef(todayDate.value)
const calendarWeek = computed(() => buildWorkoutCalendarWeek(weekStart.value))
const weekLabel = computed(() => {
	const formatter = new Intl.DateTimeFormat('uk-UA', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC',
	})
	const start = formatter.format(new Date(`${calendarWeek.value.startDate}T12:00:00.000Z`))
	const end = formatter.format(new Date(`${calendarWeek.value.endDate}T12:00:00.000Z`))
	return `${start} — ${end}`
})
const canGoPrevious = computed(() => weekStart.value > '0001-01-01')
const canGoNext = computed(() => weekStart.value < currentWeekStart.value)
type CompletedWorkoutSession = WorkoutSession & { completed_at: string }
const completedSessions = computed(() =>
	props.sessions.filter(
		(session): session is CompletedWorkoutSession => session.completed_at !== null,
	),
)
const sessionsByDate = computed(() => {
	const byDate = new Map<string, CompletedWorkoutSession[]>()
	for (const session of completedSessions.value) {
		const date = getWorkoutLocalDate(session.completed_at)
		if (!date) continue
		const sessionsForDate = byDate.get(date) ?? []
		sessionsForDate.push(session)
		byDate.set(date, sessionsForDate)
	}
	return byDate
})
const visibleDays = computed(() => {
	const weekdayFormatter = new Intl.DateTimeFormat('uk-UA', { weekday: 'short', timeZone: 'UTC' })
	return calendarWeek.value.days.map((day) => ({
		...day,
		weekday: weekdayFormatter.format(new Date(`${day.date}T12:00:00.000Z`)).replace('.', ''),
		sessionCount: sessionsByDate.value.get(day.date)?.length ?? 0,
	}))
})
const selectedSessions = computed(() => sessionsByDate.value.get(selectedDate.value) ?? [])
const selectedDaySummary = computed(() => summarizeWorkoutDay(selectedSessions.value))
const selectedDateLabel = computed(() =>
	new Intl.DateTimeFormat('uk-UA', {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	}).format(new Date(`${selectedDate.value}T12:00:00.000Z`)),
)

let midnightRefreshTimeout: number | undefined

function millisecondsUntilNextKyivMidnight(now: Date): number {
	const formatter = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Europe/Kyiv',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23',
	})
	const getLocalTimestamp = (date: Date) => {
		const values = Object.fromEntries(
			formatter
				.formatToParts(date)
				.filter((part) => part.type !== 'literal')
				.map((part) => [part.type, part.value]),
		)
		return Date.UTC(
			Number(values.year),
			Number(values.month) - 1,
			Number(values.day),
			Number(values.hour),
			Number(values.minute),
			Number(values.second),
		)
	}

	const localNow = new Date(getLocalTimestamp(now))
	const nextLocalMidnight = Date.UTC(
		localNow.getUTCFullYear(),
		localNow.getUTCMonth(),
		localNow.getUTCDate() + 1,
	)
	let nextMidnight = nextLocalMidnight
	for (let attempt = 0; attempt < 3; attempt++) {
		const offset = getLocalTimestamp(new Date(nextMidnight)) - nextMidnight
		nextMidnight = nextLocalMidnight - offset
	}

	return Math.max(0, nextMidnight - now.getTime())
}

function updateTodayDate() {
	const updatedDate = getLocalDate()
	if (updatedDate === todayDate.value) return

	const previousCurrentWeekStart = currentWeekStart.value
	todayDate.value = updatedDate
	if (weekStart.value === previousCurrentWeekStart) {
		weekStart.value = currentWeekStart.value
		selectedDate.value = updatedDate
	}
}

function refreshDateAndSchedule() {
	updateTodayDate()
	if (midnightRefreshTimeout !== undefined) {
		window.clearTimeout(midnightRefreshTimeout)
	}
	midnightRefreshTimeout = window.setTimeout(
		refreshDateAndSchedule,
		millisecondsUntilNextKyivMidnight(new Date()),
	)
}

function handleVisibilityChange() {
	if (document.visibilityState === 'visible') refreshDateAndSchedule()
}

function handlePageFocus() {
	refreshDateAndSchedule()
}

onMounted(() => {
	document.addEventListener('visibilitychange', handleVisibilityChange)
	window.addEventListener('focus', handlePageFocus)
	refreshDateAndSchedule()
})

onUnmounted(() => {
	document.removeEventListener('visibilitychange', handleVisibilityChange)
	window.removeEventListener('focus', handlePageFocus)
	if (midnightRefreshTimeout !== undefined) window.clearTimeout(midnightRefreshTimeout)
})

function workoutCountLabel(count: number): string {
	const remainder = count % 10
	const remainderHundred = count % 100
	if (remainder === 1 && remainderHundred !== 11) return `${count} завершене тренування`
	if (remainder >= 2 && remainder <= 4 && (remainderHundred < 12 || remainderHundred > 14)) {
		return `${count} завершені тренування`
	}
	return `${count} завершених тренувань`
}

function exerciseCountLabel(count: number): string {
	const remainder = count % 10
	const remainderHundred = count % 100
	if (remainder === 1 && remainderHundred !== 11) return `${count} вправу`
	if (remainder >= 2 && remainder <= 4 && (remainderHundred < 12 || remainderHundred > 14)) {
		return `${count} вправи`
	}
	return `${count} вправ`
}

function dayAriaLabel(date: string, count: number): string {
	const longDate = new Intl.DateTimeFormat('uk-UA', {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	}).format(new Date(`${date}T12:00:00.000Z`))
	return `Вибрати ${longDate}; ${count ? workoutCountLabel(count) : 'тренувань немає'}`
}

function sessionTime(value: string): string {
	return new Intl.DateTimeFormat('uk-UA', {
		timeZone: 'Europe/Kyiv',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23',
	}).format(new Date(value))
}

function completedExerciseCount(session: CompletedWorkoutSession): number {
	return session.exercises.filter((exercise) => exercise.status === 'completed').length
}

function peakHeight(count: number): number {
	return Math.min(20 + count * 12, 60)
}

function changeWeek(direction: -1 | 1) {
	weekStart.value = shiftWorkoutCalendarWeek(weekStart.value, direction)
	selectedDate.value = weekStart.value === currentWeekStart.value ? todayDate.value : weekStart.value
}
</script>

<template>
	<section class="mt-8" aria-labelledby="workout-calendar-heading" aria-label="Календар тренувань">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<h2 id="workout-calendar-heading" class="text-lg font-bold">Календар тренувань</h2>
				<p class="mt-1 text-sm text-muted-foreground">Висота піка показує кількість тренувань за день</p>
			</div>
			<div class="flex items-center justify-between gap-2 sm:justify-end">
				<Button
					type="button"
					variant="ghost"
					class="size-11 rounded-xl p-0"
					aria-label="Попередній тиждень"
					:disabled="!canGoPrevious || loading"
					@click="changeWeek(-1)"
				>
					<ChevronLeft :size="18" aria-hidden="true" />
				</Button>
				<p class="min-w-0 text-center text-sm font-semibold">{{ weekLabel }}</p>
				<Button
					type="button"
					variant="ghost"
					class="size-11 rounded-xl p-0"
					aria-label="Наступний тиждень"
					:disabled="!canGoNext || loading"
					@click="changeWeek(1)"
				>
					<ChevronRight :size="18" aria-hidden="true" />
				</Button>
			</div>
		</div>

		<p v-if="loading" role="status" class="mt-4 rounded-2xl bg-white px-4 py-5 text-sm text-muted-foreground">
			Завантажуємо історію тренувань…
		</p>
		<div v-else-if="error" class="mt-4 rounded-2xl border border-destructive/20 bg-white px-4 py-5">
			<p role="alert" class="text-sm text-destructive">{{ error }}</p>
			<Button type="button" variant="outline" class="mt-3 min-h-11 rounded-xl" @click="emit('retry')">
				Спробувати ще раз
			</Button>
		</div>
		<template v-else>
			<div class="mt-4 rounded-2xl bg-[#F4F7F2] px-2 py-4 sm:px-4">
				<div class="relative">
					<span
						class="pointer-events-none absolute inset-x-1 top-16 border-t border-[#DCE5DE]"
						aria-hidden="true"
					/>
					<div class="relative grid grid-cols-7" role="group" :aria-label="`Графік тренувань: ${weekLabel}`">
						<button
							v-for="day in visibleDays"
							:key="day.date"
							type="button"
							class="flex min-h-[108px] min-w-0 flex-col items-center rounded-xl px-0.5 pb-1 text-xs transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary motion-reduce:transition-none"
							:class="
								selectedDate === day.date
									? 'bg-white text-foreground ring-1 ring-inset ring-[#246B4F]/30'
									: day.date === todayDate
										? 'text-foreground'
										: 'text-muted-foreground hover:bg-white/70'
							"
							:aria-label="dayAriaLabel(day.date, day.sessionCount)"
							:aria-pressed="selectedDate === day.date"
							:disabled="day.date > todayDate"
							@click="selectedDate = day.date"
						>
							<span class="flex h-16 w-full items-end justify-center">
								<span
									v-if="day.sessionCount"
									class="relative w-3 rounded-t-full bg-[#246B4F]"
									:style="{ height: `${peakHeight(day.sessionCount)}px` }"
									aria-hidden="true"
								>
									<span class="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-[#D7F26A]" />
									<span
										v-if="day.sessionCount > 1"
										class="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-bold text-[#20342C]"
									>
										{{ day.sessionCount }}
									</span>
								</span>
							</span>
							<span class="mt-1 capitalize">{{ day.weekday }}</span>
							<span class="mt-0.5 font-semibold tabular-nums">{{ day.day }}</span>
						</button>
					</div>
				</div>
			</div>

			<section class="mt-5 rounded-2xl border border-border/80 bg-white p-4 sm:p-5" aria-labelledby="selected-workout-date">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 id="selected-workout-date" class="font-bold capitalize">{{ selectedDateLabel }}</h3>
					<p v-if="selectedSessions.length" class="text-sm text-muted-foreground">
						{{ workoutCountLabel(selectedSessions.length) }}
					</p>
				</div>
				<p v-if="selectedSessions.length && selectedDaySummary.totalCalories !== null" class="mt-1 text-sm text-muted-foreground">
					{{ selectedDaySummary.unestimatedExerciseCount ? 'Оцінка часткова' : 'Орієнтовна оцінка' }}:
					≈ {{ formatNumber(selectedDaySummary.totalCalories) }} ккал
				</p>
				<p v-if="!selectedSessions.length" class="mt-2 text-sm text-muted-foreground">
					За цей день тренувань немає.
				</p>
				<ul v-else class="mt-3 divide-y divide-border/70" :aria-label="`Тренування за ${selectedDateLabel}`">
					<li v-for="session in selectedSessions" :key="session.id" class="py-2 first:pt-0 last:pb-0">
						<NuxtLink
							:to="`/training/${session.id}`"
							class="flex min-h-12 items-center justify-between gap-3 rounded-xl px-2 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:aria-label="`Відкрити тренування «${session.name}»`"
						>
							<span class="min-w-0">
								<span class="block truncate font-semibold text-foreground">{{ session.name }}</span>
								<span class="mt-1 block text-sm text-muted-foreground">
									{{ sessionTime(session.completed_at) }} ·
									{{ exerciseCountLabel(completedExerciseCount(session)) }}
								</span>
							</span>
							<span class="shrink-0 text-right">
								<span v-if="session.estimated_calories !== null" class="block text-sm font-semibold text-primary">
									≈ {{ formatNumber(session.estimated_calories) }} ккал
								</span>
								<span class="mt-1 block text-sm font-semibold text-[#246B4F]">Деталі</span>
							</span>
						</NuxtLink>
					</li>
				</ul>
			</section>
		</template>
	</section>
</template>
