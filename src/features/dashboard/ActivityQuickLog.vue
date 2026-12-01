<script setup lang="ts">
import { shallowRef, computed } from 'vue'
import { Activity, Dumbbell, Footprints, PersonStanding, Sparkles } from '@lucide/vue'
import { Input } from '~/src/shared/ui/input'
import { Button } from '~/src/shared/ui/button'
import { getLocalDate } from '~/src/shared/date'
import type { ActivityKind, ActivityLevel, ActivitySubmission } from './activity'

const props = defineProps<{ pending: boolean }>()
const emit = defineEmits<{ save: [entry: ActivitySubmission] }>()

const kind = shallowRef<ActivityKind>('walk')
const level = shallowRef<ActivityLevel>(3)
const durationMinutes = shallowRef<number | ''>('')
const measurementType = shallowRef<'steps' | 'distanceKm'>('steps')
const measurementValue = shallowRef<number | ''>('')
const entryDate = shallowRef(getLocalDate())

const kinds = [
	{ value: 'walk' as const, label: 'Ходьба', icon: Footprints },
	{ value: 'run' as const, label: 'Біг', icon: Activity },
	{ value: 'strength' as const, label: 'Сила', icon: Dumbbell },
	{ value: 'yoga' as const, label: 'Йога', icon: PersonStanding },
	{ value: 'other' as const, label: 'Інше', icon: Sparkles },
]
const levels = [
	{ value: 1 as const, label: 'Дуже легке' },
	{ value: 2 as const, label: 'Легке' },
	{ value: 3 as const, label: 'Помірне' },
	{ value: 4 as const, label: 'Високе' },
	{ value: 5 as const, label: 'Дуже високе' },
]
const selectedKindLabel = computed(() => kinds.find((option) => option.value === kind.value)?.label ?? 'Активність')
const durationValid = computed(() => {
	if (kind.value !== 'walk' && durationMinutes.value === '') return false
	return durationMinutes.value === '' ||
		(Number.isInteger(Number(durationMinutes.value)) &&
			Number(durationMinutes.value) >= 1 &&
			Number(durationMinutes.value) <= 600)
})
const measurementValid = computed(() => {
	if (kind.value !== 'walk') return true
	const value = Number(measurementValue.value)
	if (measurementValue.value === '' || !Number.isFinite(value) || value <= 0) return false
	return measurementType.value === 'steps'
		? Number.isInteger(value) && value <= 200_000
		: value <= 500
})
const formValid = computed(() =>
	Boolean(entryDate.value) && entryDate.value <= getLocalDate() && durationValid.value && measurementValid.value,
)

function submit() {
	if (!formValid.value) return
	emit('save', {
		kind: kind.value,
		level: kind.value === 'walk' ? null : level.value,
		durationMinutes: durationMinutes.value === '' ? null : Number(durationMinutes.value),
		measurement:
			kind.value === 'walk'
				? {
						type: measurementType.value,
						value: Number(measurementValue.value),
					}
				: null,
		entryDate: entryDate.value,
	})
}
</script>

<template>
	<form class="space-y-5" @submit.prevent="submit">
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
			<button
				v-for="option in kinds"
				:key="option.value"
				type="button"
				class="flex min-h-20 min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border px-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				:class="kind === option.value ? 'border-primary bg-primary/8 text-primary' : 'border-border bg-white'"
				:aria-pressed="kind === option.value"
				@click="kind = option.value"
			>
				<component :is="option.icon" :size="22" :stroke-width="1.8" aria-hidden="true" />
				<span>{{ option.label }}</span>
			</button>
		</div>

		<fieldset v-if="kind === 'walk'" class="space-y-3">
			<legend class="text-sm font-semibold">Як виміряти прогулянку</legend>
			<div class="grid grid-cols-2 gap-2" role="group" aria-label="Спосіб вимірювання ходьби">
				<button
					type="button"
					class="min-h-11 rounded-xl border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					:class="measurementType === 'steps' ? 'border-primary bg-primary/8 text-primary' : 'border-border bg-white'"
					:aria-pressed="measurementType === 'steps'"
					@click="measurementType = 'steps'; measurementValue = ''"
				>
					Кроки
				</button>
				<button
					type="button"
					class="min-h-11 rounded-xl border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					:class="measurementType === 'distanceKm' ? 'border-primary bg-primary/8 text-primary' : 'border-border bg-white'"
					:aria-pressed="measurementType === 'distanceKm'"
					@click="measurementType = 'distanceKm'; measurementValue = ''"
				>
					Відстань
				</button>
			</div>
			<label class="block space-y-1.5 text-sm font-semibold">
				<span>{{ measurementType === 'steps' ? 'Кількість кроків' : 'Відстань, км' }}</span>
				<Input
					v-model="measurementValue"
					type="number"
					:min="measurementType === 'steps' ? 1 : 0.01"
					:max="measurementType === 'steps' ? 200000 : 500"
					:step="measurementType === 'steps' ? 1 : 0.01"
					:required="kind === 'walk'"
					:aria-label="measurementType === 'steps' ? 'Кількість кроків' : 'Відстань, км'"
					:placeholder="measurementType === 'steps' ? 'Наприклад, 6 000' : 'Наприклад, 3,5'"
				/>
			</label>
			<p v-if="measurementValue !== '' && !measurementValid" class="text-sm text-destructive">
				{{ measurementType === 'steps' ? 'Вкажіть ціле число кроків від 1 до 200 000.' : 'Вкажіть відстань від 0,01 до 500 км.' }}
			</p>
		</fieldset>

		<div class="grid gap-3 sm:grid-cols-2">
			<label class="block space-y-1.5 text-sm font-semibold">
				<span>Тривалість, хвилини</span>
				<Input
					v-model="durationMinutes"
					type="number"
					min="1"
					max="600"
					:step="1"
					:required="kind !== 'walk'"
					placeholder="Необов’язково"
				/>
			</label>
			<label class="block space-y-1.5 text-sm font-semibold">
				<span>Дата</span>
				<Input v-model="entryDate" type="date" :max="getLocalDate()" required />
			</label>
		</div>
		<p v-if="kind !== 'walk'" class="-mt-3 text-xs leading-5 text-muted-foreground">
			Тривалість і суб’єктивна оцінка допомагають описати активність. Це не медичний показник.
		</p>
		<p v-if="durationMinutes !== '' && !durationValid" class="text-sm text-destructive">
			{{ kind === 'walk' ? 'Тривалість має бути цілим числом від 1 до 600 хвилин.' : 'Вкажіть тривалість від 1 до 600 хвилин.' }}
		</p>
		<fieldset v-if="kind !== 'walk'" class="space-y-2">
			<legend class="text-sm font-semibold">Наскільки інтенсивно?</legend>
			<div class="grid grid-cols-5 gap-1.5">
				<button
					v-for="option in levels"
					:key="option.value"
					type="button"
					class="flex min-h-16 min-w-0 flex-col items-center justify-center rounded-xl border px-1 text-center text-[10px] font-semibold leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					:class="level === option.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white'"
					:aria-pressed="level === option.value"
					@click="level = option.value"
				>
					<span class="text-base">{{ option.value }}</span>
					<span class="mt-1">{{ option.label }}</span>
				</button>
			</div>
		</fieldset>
		<Button type="submit" class="min-h-12 w-full" :disabled="props.pending || !formValid">
			{{ props.pending ? 'Зберігаю…' : `Записати: ${selectedKindLabel}` }}
		</Button>
	</form>
</template>
