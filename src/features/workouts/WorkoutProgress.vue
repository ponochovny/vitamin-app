<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import {
	buildWorkoutProgress,
	getWorkoutProgressStartDate,
	type WorkoutProgressExercise,
	type WorkoutProgressMetric,
	type WorkoutProgressPeriodDays,
} from '~/src/entities/workout/progress'
import type { WorkoutSession } from '~/src/entities/workout/api/workoutSessionApi'
import type { WorkoutSessionSet } from '~/src/entities/workout/sessionModel'
import { formatNumber } from '~/src/shared/numbers'
import { getLocalDate } from '~/src/shared/date'
import { Button } from '~/src/shared/ui/button'

const props = defineProps<{
	sessions: readonly WorkoutSession[]
	sets: readonly WorkoutSessionSet[]
	loading: boolean
	error: string
}>()

const emit = defineEmits<{
	retry: []
}>()

const todayDate = getLocalDate()
const periods: { days: WorkoutProgressPeriodDays; label: string }[] = [
	{ days: 30, label: '30 днів' },
	{ days: 90, label: '90 днів' },
	{ days: 365, label: '365 днів' },
]
const selectedPeriod = shallowRef<WorkoutProgressPeriodDays>(90)
const selectedExerciseId = shallowRef<string | null>(null)
const exercises = computed(() => buildWorkoutProgress(props.sessions, props.sets, todayDate, selectedPeriod.value))
const selectedExercise = computed(
	() => exercises.value.find((exercise) => exercise.id === selectedExerciseId.value) ?? exercises.value[0] ?? null,
)
const popularExercises = computed(() => exercises.value.slice(0, 5))
const periodStartDate = computed(() => getWorkoutProgressStartDate(todayDate, selectedPeriod.value))

function sessionCountLabel(count: number): string {
	const remainder = count % 10
	const remainderHundred = count % 100
	if (remainder === 1 && remainderHundred !== 11) return `${count} тренування`
	if (remainder >= 2 && remainder <= 4 && (remainderHundred < 12 || remainderHundred > 14)) {
		return `${count} тренування`
	}
	return `${count} тренувань`
}

function metricDescription(metric: WorkoutProgressMetric): string {
	return metric === 'weight_kg' ? 'Найбільша вага за день' : 'Максимум повторень за підхід'
}

function metricValue(value: number, metric: WorkoutProgressMetric): string {
	return metric === 'weight_kg' ? `${formatNumber(value)} кг` : `${value} повт.`
}

function formatShortDate(date: string): string {
	return new Intl.DateTimeFormat('uk-UA', {
		day: 'numeric',
		month: 'short',
		timeZone: 'UTC',
	}).format(new Date(`${date}T12:00:00.000Z`))
}

function formatLongDate(date: string): string {
	return new Intl.DateTimeFormat('uk-UA', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	}).format(new Date(`${date}T12:00:00.000Z`))
}

function dateAtOffset(date: string, offset: number): string {
	const value = new Date(`${date}T00:00:00.000Z`)
	value.setUTCDate(value.getUTCDate() + offset)
	return `${String(value.getUTCFullYear()).padStart(4, '0')}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`
}

const chart = computed(() => {
	const exercise = selectedExercise.value
	if (!exercise) return null

	const startDate = periodStartDate.value
	const maxValue = Math.max(...exercise.points.map((point) => point.value))
	const yMaximum =
		exercise.metric === 'reps'
			? Math.ceil(Math.max(maxValue + 1, Math.ceil(maxValue * 1.15)) / 2) * 2
			: maxValue > 0
				? maxValue * 1.15
				: 1
	const plot = { left: 64, right: 576, top: 65, bottom: 195 }
	const daysInPeriod = selectedPeriod.value - 1
	const startTime = new Date(`${startDate}T00:00:00.000Z`).getTime()
	const points = exercise.points.map((point) => {
		const pointTime = new Date(`${point.date}T00:00:00.000Z`).getTime()
		const elapsedDays = (pointTime - startTime) / 86_400_000
		const x = plot.left + (elapsedDays / daysInPeriod) * (plot.right - plot.left)
		const y = plot.bottom - (point.value / yMaximum) * (plot.bottom - plot.top)
		return { ...point, x, y }
	})
	const middleDate = dateAtOffset(startDate, Math.floor(daysInPeriod / 2))
	return {
		points,
		path: points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' '),
		maxValue: yMaximum,
		middleDate,
		plot,
	}
})

const recentPoints = computed(() => chart.value?.points.slice(-3).reverse() ?? [])

function exerciseLabel(exercise: WorkoutProgressExercise): string {
	return `Обрати вправу ${exercise.name}, ${sessionCountLabel(exercise.sessionCount)}`
}

function pointLabel(point: { date: string; value: number }, exercise: WorkoutProgressExercise): string {
	return `Відкрити тренування за ${formatLongDate(point.date)}: ${metricValue(point.value, exercise.metric)}`
}
</script>

<template>
	<section class="mt-8" aria-labelledby="workout-progress-heading" aria-label="Прогрес за вправами">
		<div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
			<div>
				<h2 id="workout-progress-heading" class="text-lg font-bold">Прогрес за вправами</h2>
				<p class="mt-1 text-sm text-muted-foreground">Найчастіше записані вправи та їхні результати</p>
			</div>
			<div class="grid grid-cols-3 gap-1 rounded-xl bg-[#E9EFEA] p-1" role="group" aria-label="Період прогресу">
				<Button
					v-for="period in periods"
					:key="period.days"
					type="button"
					variant="ghost"
					class="min-h-11 rounded-lg px-2 text-xs sm:px-3 sm:text-sm"
					:class="selectedPeriod === period.days ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground'"
					:aria-pressed="selectedPeriod === period.days"
					@click="selectedPeriod = period.days"
				>
					{{ period.label }}
				</Button>
			</div>
		</div>

		<p v-if="loading" role="status" class="mt-4 rounded-2xl bg-white px-4 py-5 text-sm text-muted-foreground">
			Завантажуємо дані для прогресу…
		</p>
		<div v-else-if="error" class="mt-4 rounded-2xl border border-destructive/20 bg-white px-4 py-5">
			<p role="alert" class="text-sm text-destructive">{{ error }}</p>
			<Button type="button" variant="outline" class="mt-3 min-h-11 rounded-xl" @click="emit('retry')">
				Спробувати ще раз
			</Button>
		</div>
		<p v-else-if="!exercises.length" class="mt-4 rounded-2xl border border-dashed border-border bg-white px-5 py-8 text-center text-sm text-muted-foreground">
			За цей період ще немає записаних підходів.
		</p>
		<div v-else class="mt-4 grid gap-4 lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.6fr)]">
			<nav aria-label="Найчастіше записані вправи">
				<p class="mb-2 text-sm font-semibold text-muted-foreground">За кількістю тренувань</p>
				<ul class="space-y-2">
					<li v-for="exercise in popularExercises" :key="exercise.id">
						<button
							type="button"
							class="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
							:class="
								selectedExercise?.id === exercise.id
									? 'border-[#246B4F]/30 bg-[#EAF2EC] text-foreground'
									: 'border-border/80 bg-white text-foreground hover:bg-[#F4F7F2]'
							"
							:aria-label="exerciseLabel(exercise)"
							:aria-pressed="selectedExercise?.id === exercise.id"
							@click="selectedExerciseId = exercise.id"
						>
							<span class="min-w-0 truncate font-semibold">{{ exercise.name }}</span>
							<span class="shrink-0 text-sm text-muted-foreground">{{ sessionCountLabel(exercise.sessionCount) }}</span>
						</button>
					</li>
				</ul>
			</nav>

			<article
				v-if="selectedExercise && chart"
				class="min-w-0 rounded-2xl border border-border/80 bg-white p-4 sm:p-5"
				:aria-label="`Прогрес: ${selectedExercise.name}`"
			>
				<div class="flex flex-wrap items-start justify-between gap-2">
					<div>
						<h3 class="font-bold">{{ selectedExercise.name }}</h3>
						<p class="mt-1 text-sm text-muted-foreground">{{ metricDescription(selectedExercise.metric) }}</p>
					</div>
					<p class="text-right text-xs text-muted-foreground">
						{{ formatShortDate(periodStartDate) }} — {{ formatShortDate(todayDate) }}
					</p>
				</div>

				<div class="mt-4" role="group" :aria-label="`Точки графіка ${selectedExercise.name}`">
					<div class="relative aspect-[640/260] w-full">
						<svg class="absolute inset-0 h-full w-full" viewBox="0 0 640 260" preserveAspectRatio="none" aria-hidden="true">
							<g v-for="tick in [0, 0.5, 1]" :key="tick">
								<line
									:x1="chart.plot.left"
									:y1="chart.plot.top + tick * (chart.plot.bottom - chart.plot.top)"
									:x2="chart.plot.right"
									:y2="chart.plot.top + tick * (chart.plot.bottom - chart.plot.top)"
									stroke="#DCE5DE"
									stroke-width="1"
								/>
							</g>
							<path
								v-if="chart.points.length > 1"
								:d="chart.path"
								fill="none"
								stroke="#246B4F"
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="3"
							/>
						</svg>
						<div
							class="pointer-events-none absolute bottom-[25%] left-0 top-[25%] flex w-12 flex-col justify-between text-[11px] text-muted-foreground"
							aria-hidden="true"
						>
							<span>{{ formatNumber(chart.maxValue) }}</span>
							<span>{{ formatNumber(chart.maxValue / 2) }}</span>
							<span>0</span>
						</div>
						<NuxtLink
							v-for="point in chart.points"
							:key="`${point.date}-${point.sessionId}`"
							:to="`/training/${point.sessionId}`"
							class="group absolute z-10 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary"
							:style="{ left: `${(point.x / 640) * 100}%`, top: `${(point.y / 260) * 100}%` }"
							:aria-label="pointLabel(point, selectedExercise)"
							:title="`${formatLongDate(point.date)}: ${metricValue(point.value, selectedExercise.metric)}`"
						>
							<span class="size-3 rounded-full border-2 border-white bg-[#246B4F] shadow-sm group-hover:scale-125 motion-reduce:transition-none" />
						</NuxtLink>
					</div>
					<div class="mt-1 flex justify-between gap-1 px-[10%] text-[11px] text-muted-foreground" aria-hidden="true">
						<span>{{ formatShortDate(periodStartDate) }}</span>
						<span>{{ formatShortDate(chart.middleDate) }}</span>
						<span>{{ formatShortDate(todayDate) }}</span>
					</div>
				</div>

				<ul class="mt-3 grid gap-2 sm:grid-cols-3" aria-label="Останні значення графіка">
					<li v-for="point in recentPoints" :key="`${point.date}-${point.sessionId}`">
						<NuxtLink
							:to="`/training/${point.sessionId}`"
							class="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-[#F4F7F2] px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:aria-label="pointLabel(point, selectedExercise)"
						>
							<span class="text-muted-foreground">{{ formatShortDate(point.date) }}</span>
							<span class="font-semibold tabular-nums text-foreground">
								{{ metricValue(point.value, selectedExercise.metric) }}
							</span>
						</NuxtLink>
					</li>
				</ul>
			</article>
		</div>
	</section>
</template>
