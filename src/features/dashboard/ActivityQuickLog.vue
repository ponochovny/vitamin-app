<script setup lang="ts">
import { shallowRef, computed, ref } from 'vue'
import { Activity, Dumbbell, Footprints, PersonStanding, Sparkles } from '@lucide/vue'
import { Input } from '~/src/shared/ui/input'
import { Button } from '~/src/shared/ui/button'
import { getLocalDate } from '~/src/shared/date'
import { resolveActivityDuration, type ActivityExercise, type ActivityKind, type ActivityLevel, type ActivitySubmission } from './activity'

const props = defineProps<{ pending: boolean }>()
const emit = defineEmits<{ save: [entry: ActivitySubmission] }>()

const kind = shallowRef<ActivityKind>('walk')
const level = shallowRef<ActivityLevel>(3)
const durationMinutes = shallowRef<number | ''>('')
const measurementType = shallowRef<'steps' | 'distanceKm'>('steps')
const measurementValue = shallowRef<number | ''>('')
const entryDate = shallowRef(getLocalDate())
const exercises = ref<Array<{ id: number; name: string; durationMinutes: number | '' }>>([])
let nextExerciseId = 0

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
const measurementValid = computed(() => {
	if (kind.value !== 'walk') return true
	const value = Number(measurementValue.value)
	if (measurementValue.value === '' || !Number.isFinite(value) || value <= 0) return false
	return measurementType.value === 'steps'
		? Number.isInteger(value) && value <= 200_000
		: value <= 500
})
const exerciseDetailsVisible = computed(() => kind.value === 'yoga' || kind.value === 'other')
const completedExercises = computed<ActivityExercise[]>(() =>
	exercises.value.flatMap((exercise) => {
		const name = exercise.name.trim()
		const minutes = Number(exercise.durationMinutes)
		return name &&
			name.length <= 80 &&
			Number.isInteger(minutes) &&
			minutes >= 1 &&
			minutes <= 600
			? [{ name, durationMinutes: minutes }]
			: []
	}),
)
const exerciseDurationTotal = computed(() =>
	completedExercises.value.reduce((sum, exercise) => sum + exercise.durationMinutes, 0),
)
const resolvedDurationMinutes = computed(() =>
	resolveActivityDuration(
		durationMinutes.value === '' ? null : Number(durationMinutes.value),
		exerciseDetailsVisible.value ? completedExercises.value : [],
	),
)
const durationRequired = computed(
	() => kind.value !== 'walk' && resolvedDurationMinutes.value === null,
)
const durationValid = computed(() => {
	if (kind.value === 'walk' && durationMinutes.value === '') return true
	const totalMinutes = resolvedDurationMinutes.value
	return totalMinutes !== null && Number.isInteger(totalMinutes) && totalMinutes >= 1 && totalMinutes <= 600
})
const exercisesValid = computed(() =>
	exercises.value.every((exercise) => {
		const name = exercise.name.trim()
		const minutes = Number(exercise.durationMinutes)
		if (!name && exercise.durationMinutes === '') return true
		return Boolean(name) &&
			name.length <= 80 &&
			Number.isInteger(minutes) &&
			minutes >= 1 &&
			minutes <= 600
	}),
)
const formValid = computed(() =>
	Boolean(entryDate.value) &&
		entryDate.value <= getLocalDate() &&
		durationValid.value &&
		measurementValid.value &&
		(!exerciseDetailsVisible.value || exercisesValid.value),
)
const saveGuidance = computed(() => {
		if (props.pending || formValid.value) return null
		if (!exercisesValid.value) return 'Заповніть назву та тривалість вправи або видаліть незаповнений рядок.'
		if (!durationValid.value) {
			if (exerciseDetailsVisible.value && durationMinutes.value === '') {
				return exerciseDurationTotal.value > 0
					? 'Сумарний час вправ має бути від 1 до 600 хвилин. За потреби вкажіть загальну тривалість вручну.'
					: 'Вкажіть загальну тривалість або додайте хоча б одну вправу з часом.'
			}
			return 'Вкажіть тривалість від 1 до 600 хвилин.'
		}
		if (!measurementValid.value) {
			return measurementType.value === 'steps'
				? 'Вкажіть кількість кроків від 1 до 200 000.'
				: 'Вкажіть відстань від 0,01 до 500 км.'
		}
		if (!entryDate.value || entryDate.value > getLocalDate()) return 'Оберіть сьогоднішню або минулу дату.'
		return null
})

function addExercise() {
	exercises.value.push({ id: nextExerciseId++, name: '', durationMinutes: '' })
}

function removeExercise(id: number) {
	exercises.value = exercises.value.filter((exercise) => exercise.id !== id)
}

function submit() {
	if (!formValid.value) return
	emit('save', {
		kind: kind.value,
		level: kind.value === 'walk' ? null : level.value,
		durationMinutes: resolvedDurationMinutes.value,
		measurement:
			kind.value === 'walk'
				? {
						type: measurementType.value,
						value: Number(measurementValue.value),
					}
				: null,
		exercises: exerciseDetailsVisible.value
			? completedExercises.value
			: [],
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
				<span>{{ exerciseDetailsVisible ? 'Загальна тривалість, хвилини' : 'Тривалість, хвилини' }}</span>
				<Input
					v-model="durationMinutes"
					type="number"
					min="1"
					max="600"
					:step="1"
					:required="durationRequired"
					:placeholder="exerciseDetailsVisible ? 'Сума часу вправ' : kind === 'walk' ? 'Необов’язково' : 'Вкажіть тривалість'"
				/>
			</label>
			<label class="block space-y-1.5 text-sm font-semibold">
				<span>Дата</span>
				<Input v-model="entryDate" type="date" :max="getLocalDate()" required />
			</label>
		</div>
		<p v-if="exerciseDetailsVisible" class="-mt-3 text-xs leading-5 text-muted-foreground">
			Якщо не вкажете загальний час, підсумуємо тривалість заповнених вправ нижче.
		</p>
		<p v-if="kind !== 'walk'" class="-mt-3 text-xs leading-5 text-muted-foreground">
			Суб’єктивна оцінка допомагає описати активність. Це не медичний показник.
		</p>
		<p v-if="!durationValid && durationMinutes !== ''" class="text-sm text-destructive">
			{{ kind === 'walk' ? 'Тривалість має бути цілим числом від 1 до 600 хвилин.' : 'Загальна тривалість має бути цілим числом від 1 до 600 хвилин.' }}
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
		<details v-if="exerciseDetailsVisible" class="rounded-2xl border border-border bg-white">
			<summary class="min-h-12 cursor-pointer px-4 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
				Додати вправи та час — за бажанням
			</summary>
			<div class="space-y-3 px-4 pb-4">
				<p class="text-xs leading-5 text-muted-foreground">
					Наприклад, можна записати окремі практики й тривалість кожної.
				</p>
				<div
					v-for="(exercise, index) in exercises"
					:key="exercise.id"
					class="space-y-2 rounded-xl border border-border/80 p-3"
				>
					<div class="flex items-center justify-between gap-2">
						<p class="text-sm font-semibold">Вправа {{ index + 1 }}</p>
						<button
							type="button"
							class="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-muted-foreground underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:aria-label="`Видалити вправу ${index + 1}`"
							@click="removeExercise(exercise.id)"
						>
							Видалити
						</button>
					</div>
					<div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_9rem]">
						<label class="block space-y-1 text-sm font-medium">
							<span>Назва</span>
							<Input
								v-model="exercise.name"
								type="text"
								maxlength="80"
								:aria-label="`Назва вправи ${index + 1}`"
								placeholder="Наприклад, привітання сонцю"
							/>
						</label>
						<label class="block space-y-1 text-sm font-medium">
							<span>Хвилини</span>
							<Input
								v-model.number="exercise.durationMinutes"
								type="number"
								min="1"
								max="600"
								step="1"
								:aria-label="`Тривалість вправи ${index + 1}, хвилини`"
								placeholder="Хвилини"
							/>
						</label>
					</div>
				</div>
				<p v-if="!exercisesValid" class="text-sm text-destructive">
					Заповніть назву та тривалість від 1 до 600 хвилин або видаліть порожній рядок.
				</p>
				<button
					type="button"
					class="min-h-11 rounded-full border border-border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					@click="addExercise"
				>
					+ Додати вправу
				</button>
			</div>
		</details>
		<p v-if="saveGuidance" role="status" class="rounded-xl bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
			{{ saveGuidance }}
		</p>
		<Button type="submit" class="min-h-12 w-full" :disabled="props.pending || !formValid">
			{{ props.pending ? 'Зберігаю…' : `Записати: ${selectedKindLabel}` }}
		</Button>
	</form>
</template>
