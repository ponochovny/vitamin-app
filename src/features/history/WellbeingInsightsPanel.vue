<script setup lang="ts">
import { computed } from 'vue'
import { formatNumber } from '~/src/shared/numbers'
import { formatSleepDuration } from '~/src/features/dashboard/sleep'
import type { WellbeingInsights } from '~/src/features/dashboard/wellbeingInsights'

const { insights } = defineProps<{
	insights: WellbeingInsights
}>()

const hasInsights = computed(
	() =>
		insights.moodDayCount > 0
		|| insights.sleepDayCount > 0
		|| insights.foodDayCount > 0,
)
</script>

<template>
	<section
		v-if="hasInsights"
		class="rounded-[1.5rem] border border-border/80 bg-card p-5 sm:p-6"
		aria-labelledby="wellbeing-insights-heading"
	>
		<div class="flex items-start justify-between gap-4">
			<div>
				<p class="text-xs font-medium text-muted-foreground">Останні 7 днів</p>
				<h2 id="wellbeing-insights-heading" class="mt-1 text-lg font-bold">
					Спостереження за динамікою
				</h2>
			</div>
			<span class="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-950">
				Без висновків
			</span>
		</div>
		<div class="mt-4 grid gap-3 sm:grid-cols-3">
			<div class="rounded-2xl bg-muted/50 p-4">
				<p class="text-xs text-muted-foreground">Середній настрій</p>
				<p class="mt-1 text-xl font-bold">
					{{ insights.moodAverage ? insights.moodAverage.toFixed(1) : '—' }}
					<span v-if="insights.moodAverage" class="text-sm font-medium text-muted-foreground">/ 5</span>
				</p>
			</div>
			<div class="rounded-2xl bg-muted/50 p-4">
				<p class="text-xs text-muted-foreground">Середній сон</p>
				<p class="mt-1 text-xl font-bold">
					{{ insights.sleepAverageMinutes ? formatSleepDuration(insights.sleepAverageMinutes) : '—' }}
				</p>
			</div>
			<div class="rounded-2xl bg-muted/50 p-4">
				<p class="text-xs text-muted-foreground">Середня калорійність днів</p>
				<p class="mt-1 text-xl font-bold">
					{{ insights.foodAverageCalories ? `${formatNumber(insights.foodAverageCalories)} ккал` : '—' }}
				</p>
			</div>
		</div>
		<p
			v-if="insights.sleepMoodComparison"
			class="mt-4 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm leading-6 text-violet-950"
		>
			У доступних позначках дні з середнім настроєм 4–5 зі сном
			{{ formatSleepDuration(insights.sleepMoodComparison.betterMoodSleepMinutes) }},
			а дні з нижчим настроєм — у середньому
			{{ formatSleepDuration(insights.sleepMoodComparison.otherMoodSleepMinutes) }}.
			Це співпадіння у ваших даних, а не доказ причинності.
		</p>
		<p v-else class="mt-4 text-xs leading-5 text-muted-foreground">
			Для порівняння потрібно більше позначок настрою й сну в різних днях.
			Записи не прогнозують стан і не підтверджують причину змін.
		</p>
	</section>
</template>
