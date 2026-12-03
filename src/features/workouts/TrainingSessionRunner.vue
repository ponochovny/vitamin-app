<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ArrowLeft, Check, Dumbbell, SkipForward } from '@lucide/vue'
import { EXERCISE_GROUPS } from '~/src/entities/exercise/catalog'
import {
	movePendingWorkoutExercise,
	type WorkoutSessionExercise,
	type WorkoutSessionSet,
	type WorkoutSessionSetDraft,
} from '~/src/entities/workout/sessionModel'
import {
	estimateWorkoutCalories,
	summarizeWorkoutDay,
	type WorkoutCalorieEstimate,
	type WorkoutIntensity,
} from '~/src/entities/workout/calories'
import type { WorkoutSession } from '~/src/entities/workout/api/workoutSessionApi'
import { formatNumber } from '~/src/shared/numbers'
import WorkoutSessionQueue from './WorkoutSessionQueue.vue'

type PendingAction = 'saving-set' | 'saving-queue' | 'completing' | null

const props = defineProps<{
	session: WorkoutSession
	sets: WorkoutSessionSet[]
	pendingAction: PendingAction
	error: string
	profileWeightKg: number | null
	profileWeightError: string
}>()
const emit = defineEmits<{
	saveSet: [draft: WorkoutSessionSetDraft]
	updateExercises: [exercises: WorkoutSessionExercise[]]
	complete: [calorieEstimate: WorkoutCalorieEstimate | null]
}>()

const reps = shallowRef<string | number>('')
const weightKg = shallowRef<string | number>('')
const previousCalorieEstimate = props.session.exercises
	.slice()
	.reverse()
	.find((exercise) => exercise.calorieEstimate)?.calorieEstimate
const durationMinutes = shallowRef<string | number>(props.session.duration_minutes ?? '')
const bodyWeightKg = shallowRef<string | number>(
	props.session.body_weight_kg ?? props.profileWeightKg ?? previousCalorieEstimate?.bodyWeightKg ?? '',
)
const intensity = shallowRef<WorkoutIntensity>(props.session.intensity ?? previousCalorieEstimate?.intensity ?? 'moderate')
const selectedExerciseId = shallowRef<string | null>(null)
const setDraftMode = shallowRef<'new' | 'edit' | null>(null)
const editingSetNumber = shallowRef<number | null>(null)
const currentExercise = computed(() => {
	const selected = props.session.exercises.find((exercise) => exercise.id === selectedExerciseId.value)
	return selected ?? props.session.exercises.find((exercise) => exercise.status === 'pending') ?? null
})
const currentExerciseIndex = computed(() =>
	currentExercise.value
		? props.session.exercises.findIndex((exercise) => exercise.id === currentExercise.value?.id) + 1
		: 0,
)
const currentExerciseSets = computed(() =>
	currentExercise.value
		? props.sets
				.filter((set) => set.exercise_id === currentExercise.value?.id)
				.sort((left, right) => left.set_number - right.set_number)
		: [],
)
const nextSetNumber = computed(
	() => currentExerciseSets.value.reduce((max, set) => Math.max(max, set.set_number), 0) + 1,
)
const completedExerciseCount = computed(
	() => props.session.exercises.filter((exercise) => exercise.status === 'completed').length,
)
const skippedExerciseCount = computed(
	() => props.session.exercises.filter((exercise) => exercise.status === 'skipped').length,
)
const queueComplete = computed(() => props.session.exercises.every((exercise) => exercise.status !== 'pending'))
const savedSetCount = computed(() => props.sets.length)
const hasPendingAction = computed(() => props.pendingAction !== null)
const workoutCalorieExplanation = computed(() => {
	if (workoutCalorieSummary.value.totalCalories === null) {
		return 'Не розраховано: не вказана тривалість або маса тіла.'
	}

	return typeof props.session.estimated_calories === 'number'
		? 'Приблизний розрахунок за загальною тривалістю, масою тіла та інтенсивністю.'
		: 'Сума приблизних оцінок для окремих виконаних вправ.'
})
const calorieEstimate = computed<WorkoutCalorieEstimate | null>(() => {
	if (!String(durationMinutes.value).trim()) return null
	const durationValue = Number(durationMinutes.value)
	const bodyWeightValue = Number(bodyWeightKg.value)
	const calories = estimateWorkoutCalories(durationValue, bodyWeightValue, intensity.value)
	if (calories === null) return null
	return {
		durationMinutes: durationValue,
		bodyWeightKg: bodyWeightValue,
		intensity: intensity.value,
		calories,
	}
})
const calorieEstimateInputError = computed(() => {
	if (!String(durationMinutes.value).trim() || calorieEstimate.value) return ''
	if (!Number.isInteger(Number(durationMinutes.value)) || Number(durationMinutes.value) < 1 || Number(durationMinutes.value) > 600) {
		return 'Вкажіть загальну тривалість від 1 до 600 хвилин або очистьте поле.'
	}
	return 'Для оцінки вкажіть масу тіла від 20 до 400 кг або очистьте тривалість.'
})
const canCompleteWorkout = computed(
	() => !hasPendingAction.value && setDraftMode.value === null && !calorieEstimateInputError.value,
)
const canSaveSet = computed(() => {
	const repsValue = Number(reps.value)
	const weightValue = String(weightKg.value).trim()
	const canEditSelectedExercise =
		currentExercise.value?.status === 'pending' || setDraftMode.value !== null
	return (
		!hasPendingAction.value &&
		canEditSelectedExercise &&
		Number.isSafeInteger(repsValue) &&
		repsValue > 0 &&
		(!weightValue || (Number.isFinite(Number(weightValue)) && Number(weightValue) >= 0))
	)
})
const canCompleteExercise = computed(
	() =>
		currentExercise.value?.status === 'pending' &&
		currentExerciseSets.value.length > 0 &&
		setDraftMode.value !== 'edit' &&
		!hasPendingAction.value,
)
const workoutCalorieSummary = computed(() => summarizeWorkoutDay([props.session]))
const targetSummary = computed(() => {
	if (!currentExercise.value) return ''
	const targets: string[] = []
	if (currentExercise.value.targetSets !== null) targets.push(`${currentExercise.value.targetSets} підходи`)
	if (currentExercise.value.targetReps !== null) targets.push(`${currentExercise.value.targetReps} повторень`)
	if (currentExercise.value.targetWeightKg !== null) targets.push(`${currentExercise.value.targetWeightKg} кг`)
	return targets.length ? `Орієнтир: ${targets.join(' · ')}` : 'Цільові значення не задані'
})

watch(
	() => props.session.exercises,
	(exercises, previousExercises) => {
		const selected = exercises.find((exercise) => exercise.id === selectedExerciseId.value)
		const previousSelected = previousExercises?.find((exercise) => exercise.id === selectedExerciseId.value)

		if (!selected) {
			selectedExerciseId.value = exercises.find((exercise) => exercise.status === 'pending')?.id ?? exercises[0]?.id ?? null
			return
		}

		if (previousSelected?.status === 'pending' && selected.status !== 'pending') {
			selectedExerciseId.value =
				exercises.find((exercise) => exercise.status === 'pending')?.id ?? selected.id
		}
	},
	{ immediate: true },
)

watch(
	() => [currentExercise.value?.id, currentExercise.value?.status, currentExerciseSets.value.length] as const,
	() => {
		const lastSet = currentExerciseSets.value.at(-1)
		editingSetNumber.value = null
		setDraftMode.value = currentExercise.value?.status === 'pending' ? 'new' : null
		reps.value = String(lastSet?.reps ?? currentExercise.value?.targetReps ?? '')
		weightKg.value =
			lastSet?.weight_kg !== null && lastSet?.weight_kg !== undefined
				? String(lastSet.weight_kg)
				: String(currentExercise.value?.targetWeightKg ?? '')
	},
	{ immediate: true },
)

watch(
	() => props.sets,
	(sets) => {
		if (setDraftMode.value !== 'edit' || !currentExercise.value) return
		const savedSet = sets.find(
			(set) =>
				set.exercise_id === currentExercise.value?.id &&
				set.set_number === editingSetNumber.value &&
				set.reps === Number(reps.value) &&
				set.weight_kg === (String(weightKg.value).trim() ? Number(weightKg.value) : null),
		)
		if (savedSet) {
			editingSetNumber.value = null
			setDraftMode.value = currentExercise.value.status === 'pending' ? 'new' : null
		}
	},
)

const exerciseStatusLabel = computed(() => {
	if (!currentExercise.value) return ''
	if (currentExercise.value.status === 'skipped') return 'Пропущено · можна відновити'
	if (currentExercise.value.status === 'completed') return 'Виконано · можна відредагувати'
	return 'Виконується'
})

function groupLabel(group: WorkoutSessionExercise['group']): string {
	return EXERCISE_GROUPS.find((item) => item.id === group)?.label ?? 'Інше'
}

function exerciseSets(exerciseId: string): WorkoutSessionSet[] {
	return props.sets
		.filter((set) => set.exercise_id === exerciseId)
		.sort((left, right) => left.set_number - right.set_number)
}

function exerciseTargetsSummary(exercise: WorkoutSessionExercise): string | null {
	const targets: string[] = []
	if (exercise.targetSets !== null) targets.push(`${exercise.targetSets} підх.`)
	if (exercise.targetReps !== null) targets.push(`${exercise.targetReps} повт.`)
	if (exercise.targetWeightKg !== null) targets.push(`${formatNumber(exercise.targetWeightKg)} кг`)
	return targets.length ? `Цілі: ${targets.join(' · ')}` : null
}

function moveExercise(id: string, direction: -1 | 1) {
	emit('updateExercises', movePendingWorkoutExercise(props.session.exercises, id, direction))
}

function selectExercise(id: string) {
	selectedExerciseId.value = id
	editingSetNumber.value = null
}

function cancelSetEdit() {
	if (currentExercise.value?.status === 'pending') {
		setDraftMode.value = 'new'
	} else {
		setDraftMode.value = null
	}
	editingSetNumber.value = null
}

function editSet(set: WorkoutSessionSet) {
	editingSetNumber.value = set.set_number
	setDraftMode.value = 'edit'
	reps.value = String(set.reps)
	weightKg.value = set.weight_kg === null ? '' : String(set.weight_kg)
}

function addSet() {
	editingSetNumber.value = null
	setDraftMode.value = 'new'
	reps.value = String(currentExercise.value?.targetReps ?? currentExerciseSets.value.at(-1)?.reps ?? '')
	weightKg.value = String(
		currentExercise.value?.targetWeightKg ?? currentExerciseSets.value.at(-1)?.weight_kg ?? '',
	)
}

function markCurrentComplete() {
	if (!currentExercise.value || !canCompleteExercise.value) return
	emit(
		'updateExercises',
		props.session.exercises.map((exercise) =>
			exercise.id === currentExercise.value?.id
				? { ...exercise, status: 'completed' }
				: exercise,
		),
	)
}

function skipCurrentExercise() {
	if (!currentExercise.value || hasPendingAction.value) return
	emit(
		'updateExercises',
		props.session.exercises.map((exercise) =>
			exercise.id === currentExercise.value?.id ? { ...exercise, status: 'skipped' } : exercise,
		),
	)
}

function resumeCurrentExercise() {
	if (currentExercise.value?.status !== 'skipped' || hasPendingAction.value) return
	emit(
		'updateExercises',
		props.session.exercises.map((exercise) =>
			exercise.id === currentExercise.value?.id ? { ...exercise, status: 'pending' } : exercise,
		),
	)
}

function submitSet() {
	if (!currentExercise.value || !canSaveSet.value) return
	const normalizedWeight = String(weightKg.value).trim()
	emit('saveSet', {
		exerciseId: currentExercise.value.id,
		exerciseName: currentExercise.value.name,
		setNumber: editingSetNumber.value ?? nextSetNumber.value,
		reps: Number(reps.value),
		weightKg: normalizedWeight ? Number(normalizedWeight) : null,
	})
}
</script>

<template>
	<main
		class="min-h-dvh bg-[#111715] px-4 pb-10 pt-3 text-[#F3F4EF] sm:px-6 sm:pt-5 lg:px-8"
	>
		<div class="mx-auto max-w-[1480px]">
			<header class="flex min-h-[68px] items-center justify-between gap-4 border-b border-[#29362F] pb-3">
				<NuxtLink
					to="/training"
					class="inline-flex min-h-11 items-center gap-2 rounded-xl pr-3 text-sm font-semibold text-[#A7B5AC] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F27A] motion-reduce:transition-none"
				>
					<ArrowLeft :size="17" aria-hidden="true" />
					До тренувань
				</NuxtLink>
				<div class="flex min-w-0 items-center gap-3 text-right">
					<span
						class="hidden size-10 shrink-0 items-center justify-center rounded-full border border-[#35483D] text-[#C9F27A] sm:flex"
						aria-hidden="true"
					>
						<Dumbbell :size="18" />
					</span>
					<div class="min-w-0">
						<p class="text-xs text-[#8FA096]">
							{{ session.status === 'completed' ? 'Тренування завершено' : 'Триває тренування' }}
						</p>
						<p class="truncate font-semibold">{{ session.name }}</p>
					</div>
				</div>
			</header>

			<div
				class="mt-5 grid gap-7 lg:mt-8 lg:items-start lg:gap-12"
				:class="session.status === 'active' ? 'lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[19rem_minmax(0,1fr)]' : 'lg:grid-cols-1'"
			>
				<WorkoutSessionQueue
					v-if="session.status === 'active'"
					:exercises="session.exercises"
					:selected-exercise-id="currentExercise?.id ?? null"
					:sets="sets"
					:pending="hasPendingAction"
					@move="moveExercise"
					@reorder="emit('updateExercises', $event)"
					@select="selectExercise"
				/>

				<section class="min-w-0">
					<div v-if="session.status === 'completed'" class="mx-auto max-w-4xl">
						<div class="rounded-[2rem] border border-[#2F4939] bg-[#18231C] p-5 sm:p-9">
							<div class="flex items-start gap-4">
								<span
									class="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#C9F27A] text-[#17211A]"
									aria-hidden="true"
								>
									<Check :size="23" :stroke-width="2.5" />
								</span>
								<div>
									<p class="text-sm font-semibold text-[#B8D591]">Сесію завершено</p>
									<h1 id="workout-summary-heading" class="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
										Гарна робота
									</h1>
									<p class="mt-2 text-[#A7B5AC]">{{ session.name }}</p>
								</div>
							</div>

							<div class="mt-8 grid border-y border-[#35453A] sm:grid-cols-3">
								<div class="py-4 sm:py-5 sm:pr-5">
									<p class="text-sm text-[#98A89E]">Виконано вправ</p>
									<p class="mt-1 text-3xl font-semibold tabular-nums">{{ completedExerciseCount }}</p>
								</div>
								<div class="border-t border-[#35453A] py-4 sm:border-l sm:border-t-0 sm:px-5 sm:py-5">
									<p class="text-sm text-[#98A89E]">Записано підходів</p>
									<p class="mt-1 text-3xl font-semibold tabular-nums">{{ savedSetCount }}</p>
								</div>
								<div class="border-t border-[#35453A] py-4 sm:border-l sm:border-t-0 sm:pl-5 sm:py-5">
									<p class="text-sm text-[#98A89E]">Пропущено вправ</p>
									<p class="mt-1 text-3xl font-semibold tabular-nums">{{ skippedExerciseCount }}</p>
								</div>
							</div>

							<div class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0C6A58] px-4 py-4 sm:px-5">
								<div>
									<p class="font-semibold text-[#F1F7E9]">Оцінка витрат</p>
									<p class="mt-1 text-xs leading-5 text-[#C8E1D2]">{{ workoutCalorieExplanation }}</p>
								</div>
								<p class="text-xl font-bold tabular-nums text-[#D8F89B]">
									{{
										workoutCalorieSummary.totalCalories === null
											? 'Оцінки немає'
											: `≈ ${workoutCalorieSummary.totalCalories} ккал`
									}}
								</p>
							</div>

							<ol class="mt-5 divide-y divide-[#304037]" aria-label="Вправи та записані підходи">
								<li v-for="exercise in session.exercises" :key="exercise.id" class="py-4">
									<div class="flex items-start justify-between gap-4">
										<div class="min-w-0">
											<p class="font-semibold">{{ exercise.name }}</p>
											<p class="mt-1 text-sm text-[#9BAAA0]">
												{{
													exercise.status === 'skipped'
														? 'Пропущено'
														: `${exerciseSets(exercise.id).length} підходів`
												}}
											</p>
											<p v-if="exerciseTargetsSummary(exercise)" class="mt-1 text-xs text-[#9BAAA0]">
												{{ exerciseTargetsSummary(exercise) }}
											</p>
										</div>
										<div class="shrink-0 pt-1 text-right">
											<p class="text-xs text-[#9BAAA0]">{{ groupLabel(exercise.group) }}</p>
											<p v-if="exercise.calorieEstimate" class="mt-1 text-sm font-semibold tabular-nums text-[#D8F89B]">
												≈ {{ exercise.calorieEstimate.calories }} ккал
											</p>
										</div>
									</div>
									<ol
										v-if="exerciseSets(exercise.id).length"
										class="mt-3 space-y-1"
										:aria-label="`Підходи: ${exercise.name}`"
									>
										<li
											v-for="set in exerciseSets(exercise.id)"
											:key="`${set.exercise_id}-${set.set_number}`"
											class="flex items-center justify-between gap-3 rounded-lg bg-[#202D25] px-3 py-2 text-sm"
										>
											<span class="shrink-0 text-[#9BAAA0]">Підхід {{ set.set_number }}</span>
											<span class="text-right font-medium tabular-nums text-[#E4EAE4]">
												{{ set.reps }} повт.
												<span v-if="set.weight_kg !== null" class="text-[#9BAAA0]">
													· {{ formatNumber(set.weight_kg) }} кг
												</span>
											</span>
										</li>
									</ol>
								</li>
							</ol>

							<NuxtLink
								to="/training"
								class="mt-5 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#C9F27A] px-5 font-bold text-[#17211A] transition-colors hover:bg-[#D8F89B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAF7D4] motion-reduce:transition-none"
							>
								До тренувань
							</NuxtLink>
						</div>
					</div>

					<div v-else-if="currentExercise" class="mx-auto max-w-5xl">
						<section
							class="overflow-hidden rounded-[1.75rem] bg-[#0C6A58] px-5 pb-6 pt-5 text-[#F1F7E9] sm:px-8 sm:pb-8 sm:pt-7"
							aria-labelledby="current-exercise-heading"
						>
							<div class="flex items-start justify-between gap-4">
								<div>
									<p class="text-sm font-medium text-[#C8E1D2]">Вправа {{ currentExerciseIndex }} із {{ session.exercises.length }}</p>
									<p class="mt-1 text-xs text-[#A9D0BC]">{{ exerciseStatusLabel }}</p>
								</div>
								<p class="shrink-0 rounded-full bg-[#075746] px-3 py-1.5 text-sm font-semibold tabular-nums text-[#F1F7E9]">
									Підхід {{ nextSetNumber }}
									<span v-if="currentExercise.targetSets !== null"> / {{ currentExercise.targetSets }}</span>
								</p>
							</div>

							<div
								class="my-5 grid aspect-[1.65] min-h-[150px] place-items-center rounded-[1.2rem] bg-[#075746] px-4 text-center sm:my-7 sm:aspect-[2.25] sm:min-h-[220px]"
								aria-label="Місце для фото або відео вправи"
							>
								<div>
									<p class="text-[11px] font-semibold tracking-[0.16em] text-[#A7D1BA]">МЕДІА ВПРАВИ</p>
									<p class="mt-2 text-sm text-[#D0E5D8]">Фото або відео з’явиться тут</p>
								</div>
							</div>

							<div>
								<p class="text-sm font-medium text-[#B7D9C5]">{{ groupLabel(currentExercise.group) }}</p>
								<h1 id="current-exercise-heading" class="mt-1 max-w-3xl text-[1.7rem] font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">
									{{ currentExercise.name }}
								</h1>
							</div>
						</section>

						<div class="mt-5">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<p class="text-sm text-[#A5B5AA]">{{ targetSummary }}</p>
								<p class="text-xs tabular-nums text-[#83938A]">
									{{ currentExerciseSets.length }} збережено
								</p>
							</div>

							<section v-if="currentExerciseSets.length" class="mt-4" aria-label="Збережені підходи">
								<ol>
									<li
										v-for="set in currentExerciseSets"
										:key="set.id"
										class="flex min-h-12 items-center gap-3 border-b border-[#29372F] py-2.5 last:border-0"
									>
										<span class="w-20 shrink-0 text-sm text-[#9BAAA0]">Підхід {{ set.set_number }}</span>
										<span class="min-w-0 flex-1 text-sm font-medium tabular-nums text-[#E4EAE4]">
											{{ set.reps }} повт.
											<span v-if="set.weight_kg !== null" class="text-[#9BAAA0]"> · {{ set.weight_kg }} кг</span>
										</span>
										<button
											type="button"
											class="min-h-10 rounded-lg px-3 text-sm font-medium text-[#C9F27A] transition-colors hover:bg-[#1B2921] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F27A] disabled:opacity-40 motion-reduce:transition-none"
											:aria-label="`Редагувати підхід ${set.set_number}`"
											:disabled="hasPendingAction"
											@click="editSet(set)"
										>
											{{ editingSetNumber === set.set_number ? 'Обрано' : 'Змінити' }}
										</button>
									</li>
								</ol>
							</section>

							<div v-if="currentExercise.status === 'completed'" class="mt-3 flex flex-wrap items-center gap-2">
								<button
									v-if="setDraftMode === null"
									type="button"
									class="min-h-10 rounded-lg px-3 text-sm font-semibold text-[#C9F27A] transition-colors hover:bg-[#1B2921] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F27A] disabled:opacity-40 motion-reduce:transition-none"
									:disabled="hasPendingAction"
									@click="addSet"
								>
									Додати підхід
								</button>
								<button
									v-else
									type="button"
									class="min-h-10 rounded-lg px-3 text-sm font-medium text-[#9BAAA0] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F27A] disabled:opacity-40"
									:disabled="hasPendingAction"
									@click="cancelSetEdit"
								>
									Скасувати редагування
								</button>
							</div>

							<div
								v-if="currentExercise.status === 'skipped'"
								class="mt-5 border-t border-[#2B3D32] pt-5"
							>
								<p class="text-sm leading-6 text-[#A7B5AC]">
									Відновіть вправу, щоб записати підхід і виконати її. Завершити тренування з активною вправою не можна.
								</p>
								<button
									type="button"
									class="mt-4 min-h-12 rounded-xl bg-[#C9F27A] px-5 font-bold text-[#17211A] transition-colors hover:bg-[#D8F89B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAF7D4] disabled:opacity-50 motion-reduce:transition-none"
									:disabled="hasPendingAction"
									@click="resumeCurrentExercise"
								>
									{{ pendingAction === 'saving-queue' ? 'Відновлюємо…' : 'Відновити вправу' }}
								</button>
							</div>

							<form
								v-if="currentExercise.status !== 'skipped'"
								class="mt-5 rounded-2xl bg-[#17211B] p-4 sm:p-5"
								@submit.prevent="submitSet"
							>
								<div class="grid gap-3 sm:grid-cols-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
									<label class="min-w-0 space-y-2 text-sm font-medium text-[#B7C4BA]">
										<span>Повторення</span>
										<input
											v-model="reps"
											type="number"
											min="1"
											step="1"
											required
											:disabled="hasPendingAction || (currentExercise.status !== 'pending' && setDraftMode === null)"
											class="h-14 w-full rounded-lg border-0 border-b-2 border-transparent bg-[#1A251E] px-4 text-xl font-semibold tabular-nums text-[#F3F4EF] outline-none transition-colors focus:border-[#C9F27A] focus:bg-[#202D24] focus:ring-0 disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none"
											aria-label="Фактичні повторення"
										>
									</label>
									<label class="min-w-0 space-y-2 text-sm font-medium text-[#B7C4BA]">
										<span>Вага, кг <span class="font-normal text-[#819187]">необов’язково</span></span>
										<input
											v-model="weightKg"
											type="number"
											min="0"
											step="0.1"
											:disabled="hasPendingAction || (currentExercise.status !== 'pending' && setDraftMode === null)"
											class="h-14 w-full rounded-lg border-0 border-b-2 border-transparent bg-[#1A251E] px-4 text-xl font-semibold tabular-nums text-[#F3F4EF] outline-none transition-colors focus:border-[#C9F27A] focus:bg-[#202D24] focus:ring-0 disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none"
											aria-label="Фактична вага, кг"
										>
									</label>
									<button
										type="submit"
										class="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#C9F27A] px-4 text-sm font-bold text-[#17211A] transition-colors hover:bg-[#D8F89B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAF7D4] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none sm:col-span-2 md:col-span-1 md:self-end"
										:disabled="!canSaveSet"
									>
										<Check :size="16" aria-hidden="true" />
										{{
											pendingAction === 'saving-set'
												? 'Зберігаємо…'
												: setDraftMode === 'edit'
													? 'Зберегти зміни'
													: 'Зберегти підхід'
										}}
									</button>
								</div>

								<div class="mt-4 flex flex-col items-stretch justify-between gap-2 sm:flex-row sm:items-center">
									<button
										v-if="currentExercise.status === 'pending'"
										type="button"
										class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#9BAAA0] transition-colors hover:bg-[#202D24] hover:text-[#F1F5EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F27A] disabled:opacity-50 motion-reduce:transition-none sm:justify-start"
										:disabled="hasPendingAction"
										@click="skipCurrentExercise"
									>
										<SkipForward :size="16" aria-hidden="true" />
										Пропустити вправу
									</button>
								</div>
								<button
									v-if="currentExercise.status === 'pending'"
									type="button"
									class="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#C9F27A] px-5 text-base font-bold text-[#17211A] transition-colors hover:bg-[#D8F89B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAF7D4] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none"
									:disabled="!canCompleteExercise"
									@click="markCurrentComplete"
								>
									<Check :size="19" :stroke-width="2.5" aria-hidden="true" />
									{{ pendingAction === 'saving-queue' ? 'Завершуємо…' : 'Завершити вправу' }}
								</button>
							</form>

							<div v-if="queueComplete" class="mt-5 border-t border-[#2B3D32] pt-5">
								<p class="text-sm text-[#A7B5AC]">Усі вправи позначені. Збережені підходи залишаться у підсумку.</p>
								<section class="mt-4 rounded-2xl bg-[#17211B] p-4 sm:p-5" aria-label="Необов’язкова оцінка витрат">
									<div class="flex flex-wrap items-start justify-between gap-3">
										<div>
											<p class="text-sm font-semibold text-[#E4EAE4]">Оцінити витрати енергії</p>
											<p class="mt-1 max-w-xl text-xs leading-5 text-[#98A89E]">
												Необов’язково: вкажіть загальний час тренування. Оцінка приблизна й не буде розрахована без
												маси тіла.
											</p>
										</div>
										<p v-if="calorieEstimate" class="text-lg font-bold tabular-nums text-[#D8F89B]">
											≈ {{ calorieEstimate.calories }} ккал
										</p>
									</div>
									<div class="mt-3 grid gap-3 sm:grid-cols-2">
										<label class="min-w-0 space-y-2 text-sm font-medium text-[#B7C4BA]">
											<span>Тривалість тренування, хвилини</span>
											<input
												v-model="durationMinutes"
												type="number"
												min="1"
												max="600"
												step="1"
												:disabled="hasPendingAction"
												class="h-12 w-full rounded-lg border-0 border-b-2 border-transparent bg-[#1A251E] px-4 text-base font-semibold tabular-nums text-[#F3F4EF] outline-none transition-colors focus:border-[#C9F27A] focus:bg-[#202D24] focus:ring-0 disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none"
												aria-label="Загальна тривалість тренування, хвилини"
											>
										</label>
										<label class="min-w-0 space-y-2 text-sm font-medium text-[#B7C4BA]">
											<span>Маса тіла, кг</span>
											<input
												v-model="bodyWeightKg"
												type="number"
												min="20"
												max="400"
												step="0.1"
												:disabled="hasPendingAction"
												class="h-12 w-full rounded-lg border-0 border-b-2 border-transparent bg-[#1A251E] px-4 text-base font-semibold tabular-nums text-[#F3F4EF] outline-none transition-colors focus:border-[#C9F27A] focus:bg-[#202D24] focus:ring-0 disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none"
												aria-label="Маса тіла для оцінки тренування, кілограми"
											>
										</label>
									</div>
									<label class="mt-3 block space-y-2 text-sm font-medium text-[#B7C4BA]">
										<span>Інтенсивність</span>
										<select
											v-model="intensity"
											:disabled="hasPendingAction"
											class="h-12 w-full rounded-lg border-0 bg-[#1A251E] px-4 text-base font-semibold text-[#F3F4EF] outline-none focus-visible:ring-2 focus-visible:ring-[#C9F27A] disabled:cursor-not-allowed disabled:opacity-55"
											aria-label="Інтенсивність тренування"
										>
											<option value="light">Легка</option>
											<option value="moderate">Помірна</option>
											<option value="vigorous">Інтенсивна</option>
										</select>
									</label>
									<p v-if="profileWeightError" role="status" class="mt-2 text-xs leading-5 text-[#C8E1D2]">
										{{ profileWeightError }} Можна ввести значення тут або продовжити без оцінки.
									</p>
									<p v-if="calorieEstimateInputError" role="alert" class="mt-2 text-xs leading-5 text-[#F4C9B5]">
										{{ calorieEstimateInputError }}
									</p>
								</section>
								<button
									type="button"
									class="mt-4 min-h-12 rounded-xl bg-[#C9F27A] px-5 font-bold text-[#17211A] transition-colors hover:bg-[#D8F89B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAF7D4] disabled:opacity-50 motion-reduce:transition-none"
									:disabled="!canCompleteWorkout"
									@click="emit('complete', calorieEstimate)"
								>
									{{ pendingAction === 'completing' ? 'Завершуємо…' : 'Завершити тренування' }}
								</button>
							</div>
						</div>
					</div>

					<div v-else class="mx-auto max-w-4xl rounded-[2rem] border border-[#2F4939] bg-[#18231C] p-5 sm:p-9">
						<p class="text-sm font-semibold text-[#B8D591]">Черга завершена</p>
						<h1 class="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Підсумувати тренування?</h1>
						<p class="mt-3 max-w-xl leading-6 text-[#A7B5AC]">
							Підтверджені підходи вже збережені. Завершення закриє цю сесію; пропущені вправи залишаться позначеними.
						</p>
						<p v-if="calorieEstimateInputError" role="alert" class="mt-3 text-sm text-[#F4C9B5]">
							{{ calorieEstimateInputError }}
						</p>
						<button
							type="button"
							class="mt-6 min-h-12 rounded-xl bg-[#C9F27A] px-5 font-bold text-[#17211A] transition-colors hover:bg-[#D8F89B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EAF7D4] disabled:opacity-50 motion-reduce:transition-none"
							:disabled="!canCompleteWorkout"
							@click="emit('complete', calorieEstimate)"
						>
							{{ pendingAction === 'completing' ? 'Завершуємо…' : 'Завершити тренування' }}
						</button>
					</div>

					<p
						v-if="error"
						role="alert"
						class="mt-4 rounded-xl border border-[#75423A] bg-[#2A211B] px-4 py-3 text-sm text-[#F4C9B5]"
					>
						{{ error }}
					</p>
				</section>
			</div>
		</div>
	</main>
</template>
