<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Check, SkipForward } from '@lucide/vue'
import { EXERCISE_GROUPS } from '~/src/entities/exercise/catalog'
import {
	movePendingWorkoutExercise,
	type WorkoutSessionExercise,
	type WorkoutSessionSet,
	type WorkoutSessionSetDraft,
} from '~/src/entities/workout/sessionModel'
import type { WorkoutSession } from '~/src/entities/workout/api/workoutSessionApi'
import WorkoutSessionQueue from './WorkoutSessionQueue.vue'

type PendingAction = 'saving-set' | 'saving-queue' | 'completing' | null

const props = defineProps<{
	session: WorkoutSession
	sets: WorkoutSessionSet[]
	pendingAction: PendingAction
	error: string
}>()
const emit = defineEmits<{
	saveSet: [draft: WorkoutSessionSetDraft]
	updateExercises: [exercises: WorkoutSessionExercise[]]
	complete: []
}>()

const reps = shallowRef<string | number>('')
const weightKg = shallowRef<string | number>('')
const currentExercise = computed(
	() => props.session.exercises.find((exercise) => exercise.status === 'pending') ?? null,
)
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
const nextSetNumber = computed(() => (currentExerciseSets.value.at(-1)?.set_number ?? 0) + 1)
const completedExerciseCount = computed(
	() => props.session.exercises.filter((exercise) => exercise.status === 'completed').length,
)
const skippedExerciseCount = computed(
	() => props.session.exercises.filter((exercise) => exercise.status === 'skipped').length,
)
const savedSetCount = computed(() => props.sets.length)
const hasPendingAction = computed(() => props.pendingAction !== null)
const canSaveSet = computed(() => {
	const repsValue = Number(reps.value)
	const weightValue = String(weightKg.value).trim()
	return (
		!hasPendingAction.value &&
		Number.isSafeInteger(repsValue) &&
		repsValue > 0 &&
		(!weightValue || (Number.isFinite(Number(weightValue)) && Number(weightValue) >= 0))
	)
})
const targetSummary = computed(() => {
	if (!currentExercise.value) return ''
	const targets: string[] = []
	if (currentExercise.value.targetSets !== null) targets.push(`${currentExercise.value.targetSets} підходи`)
	if (currentExercise.value.targetReps !== null) targets.push(`${currentExercise.value.targetReps} повторень`)
	if (currentExercise.value.targetWeightKg !== null) targets.push(`${currentExercise.value.targetWeightKg} кг`)
	return targets.length ? `Орієнтир: ${targets.join(' · ')}` : 'Цільові значення не задані'
})
watch(
	() => [currentExercise.value?.id, currentExerciseSets.value.length] as const,
	() => {
		const lastSet = currentExerciseSets.value.at(-1)
		reps.value = String(lastSet?.reps ?? currentExercise.value?.targetReps ?? '')
		weightKg.value =
			lastSet?.weight_kg !== null && lastSet?.weight_kg !== undefined
				? String(lastSet.weight_kg)
				: String(currentExercise.value?.targetWeightKg ?? '')
	},
	{ immediate: true },
)

function groupLabel(group: WorkoutSessionExercise['group']): string {
	return EXERCISE_GROUPS.find((item) => item.id === group)?.label ?? 'Інше'
}

function exerciseSets(exerciseId: string): WorkoutSessionSet[] {
	return props.sets
		.filter((set) => set.exercise_id === exerciseId)
		.sort((left, right) => left.set_number - right.set_number)
}

function moveExercise(id: string, direction: -1 | 1) {
	emit('updateExercises', movePendingWorkoutExercise(props.session.exercises, id, direction))
}

function markCurrentComplete() {
	if (!currentExercise.value || !currentExerciseSets.value.length || hasPendingAction.value) return
	emit(
		'updateExercises',
		props.session.exercises.map((exercise) =>
			exercise.id === currentExercise.value?.id ? { ...exercise, status: 'completed' } : exercise,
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

function submitSet() {
	if (!currentExercise.value || !canSaveSet.value) return
	const normalizedWeight = String(weightKg.value).trim()
	emit('saveSet', {
		exerciseId: currentExercise.value.id,
		exerciseName: currentExercise.value.name,
		setNumber: nextSetNumber.value,
		reps: Number(reps.value),
		weightKg: normalizedWeight ? Number(normalizedWeight) : null,
	})
}
</script>

<template>
	<main class="mx-auto min-h-dvh max-w-[1440px] px-4 pb-8 pt-4 text-slate-100 sm:px-6 lg:px-8">
		<header class="flex flex-wrap items-center justify-between gap-3 border-b border-[#333A44] pb-4">
			<NuxtLink
				to="/training"
				class="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-300 hover:bg-[#222831] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E35B62]"
			>
				<span aria-hidden="true">←</span>
				До тренувань
			</NuxtLink>
			<div class="text-right">
				<p class="text-xs text-slate-400">{{ session.status === 'completed' ? 'Тренування завершено' : 'Триває тренування' }}</p>
				<p class="font-semibold">{{ session.name }}</p>
			</div>
		</header>

		<div
			class="mt-5 grid gap-5 lg:items-start lg:gap-8"
			:class="session.status === 'active' ? 'lg:grid-cols-[17rem_minmax(0,1fr)]' : 'lg:grid-cols-1'"
		>
			<WorkoutSessionQueue
				v-if="session.status === 'active'"
				:exercises="session.exercises"
				:current-exercise-id="currentExercise?.id ?? null"
				:sets="sets"
				:pending="hasPendingAction"
				@move="moveExercise"
			/>

			<section class="min-w-0">
				<div
					v-if="session.status === 'completed'"
					class="rounded-3xl border border-[#333A44] bg-[#1B2027] p-5 sm:p-8"
					aria-labelledby="workout-summary-heading"
				>
					<p class="text-sm font-semibold text-[#E78688]">Сесію завершено</p>
					<h1 id="workout-summary-heading" class="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
						Гарна робота
					</h1>
					<p class="mt-2 text-slate-300">{{ session.name }}</p>
					<div class="mt-6 grid gap-3 sm:grid-cols-3">
						<div class="rounded-2xl bg-[#252B33] p-4">
							<p class="text-sm text-slate-400">Виконано вправ</p>
							<p class="mt-1 text-2xl font-bold">{{ completedExerciseCount }}</p>
						</div>
						<div class="rounded-2xl bg-[#252B33] p-4">
							<p class="text-sm text-slate-400">Записано підходів</p>
							<p class="mt-1 text-2xl font-bold">{{ savedSetCount }}</p>
						</div>
						<div class="rounded-2xl bg-[#252B33] p-4">
							<p class="text-sm text-slate-400">Пропущено вправ</p>
							<p class="mt-1 text-2xl font-bold">{{ skippedExerciseCount }}</p>
						</div>
					</div>
					<ol class="mt-6 divide-y divide-[#343B45]">
						<li v-for="exercise in session.exercises" :key="exercise.id" class="py-3">
							<div class="flex items-start justify-between gap-3">
								<div>
									<p class="font-semibold">{{ exercise.name }}</p>
									<p class="mt-1 text-sm text-slate-400">
										{{ exercise.status === 'skipped' ? 'Пропущено' : `${exerciseSets(exercise.id).length} підходів` }}
									</p>
								</div>
								<span class="text-xs text-slate-400">{{ groupLabel(exercise.group) }}</span>
							</div>
						</li>
					</ol>
					<NuxtLink
						to="/training"
						class="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#C7464F] px-5 font-semibold text-white hover:bg-[#D3545C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F08D91]"
					>
						До тренувань
					</NuxtLink>
				</div>

				<div v-else-if="currentExercise" class="rounded-3xl border border-[#333A44] bg-[#1B2027] p-5 sm:p-8">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div>
							<p class="text-sm font-semibold text-[#E78688]">
								Вправа {{ currentExerciseIndex }} із {{ session.exercises.length }}
							</p>
							<h1 class="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{{ currentExercise.name }}</h1>
							<p class="mt-2 text-sm text-slate-400">{{ groupLabel(currentExercise.group) }}</p>
						</div>
						<p class="rounded-full bg-[#2A3039] px-3 py-1.5 text-sm font-semibold text-slate-300">
							Підхід {{ nextSetNumber }}
							<span v-if="currentExercise.targetSets !== null"> / {{ currentExercise.targetSets }}</span>
						</p>
					</div>

					<p class="mt-5 rounded-xl bg-[#252B33] px-4 py-3 text-sm text-slate-300">{{ targetSummary }}</p>

					<form class="mt-6" @submit.prevent="submitSet">
						<div class="grid gap-3 sm:grid-cols-2">
							<label class="space-y-1.5 text-sm font-medium text-slate-300">
								<span>Повторення</span>
								<input
									v-model="reps"
									type="number"
									min="1"
									step="1"
									required
									:disabled="hasPendingAction"
									class="h-12 w-full rounded-xl border border-[#414A56] bg-[#11161C] px-3 text-lg text-white outline-none focus:border-[#E35B62] focus:ring-2 focus:ring-[#C7464F]/30 disabled:opacity-60"
									aria-label="Фактичні повторення"
								>
							</label>
							<label class="space-y-1.5 text-sm font-medium text-slate-300">
								<span>Вага, кг <span class="font-normal text-slate-500">необов’язково</span></span>
								<input
									v-model="weightKg"
									type="number"
									min="0"
									step="0.1"
									:disabled="hasPendingAction"
									class="h-12 w-full rounded-xl border border-[#414A56] bg-[#11161C] px-3 text-lg text-white outline-none focus:border-[#E35B62] focus:ring-2 focus:ring-[#C7464F]/30 disabled:opacity-60"
									aria-label="Фактична вага, кг"
								>
							</label>
						</div>
						<button
							type="submit"
							class="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#C7464F] px-5 font-bold text-white hover:bg-[#D3545C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F08D91] disabled:cursor-not-allowed disabled:opacity-50"
							:disabled="!canSaveSet"
						>
							<Check :size="18" aria-hidden="true" />
							{{ pendingAction === 'saving-set' ? 'Зберігаю підхід…' : 'Зберегти підхід' }}
						</button>
					</form>

					<p v-if="currentExerciseSets.length" role="status" class="mt-4 text-sm text-[#9ED1B9]">
						Збережено підходів: {{ currentExerciseSets.length }}
					</p>

					<div class="mt-5 flex flex-wrap gap-2 border-t border-[#343B45] pt-4">
						<button
							type="button"
							class="min-h-11 rounded-xl border border-[#414A56] px-4 text-sm font-semibold text-slate-200 hover:bg-[#2B323B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E35B62] disabled:opacity-50"
							:disabled="!currentExerciseSets.length || hasPendingAction"
							@click="markCurrentComplete"
						>
							Завершити вправу
						</button>
						<button
							type="button"
							class="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-slate-400 hover:bg-[#252B33] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E35B62] disabled:opacity-50"
							:disabled="hasPendingAction"
							@click="skipCurrentExercise"
						>
							<SkipForward :size="16" aria-hidden="true" />
							Пропустити вправу
						</button>
					</div>
				</div>

				<div v-else class="rounded-3xl border border-[#333A44] bg-[#1B2027] p-5 sm:p-8">
					<p class="text-sm font-semibold text-[#E78688]">Черга завершена</p>
					<h1 class="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Підсумувати тренування?</h1>
					<p class="mt-2 max-w-xl leading-6 text-slate-300">
						Підтверджені підходи вже збережені. Завершення закриє цю сесію; пропущені вправи залишаться позначеними.
					</p>
					<button
						type="button"
						class="mt-6 min-h-12 rounded-xl bg-[#C7464F] px-5 font-bold text-white hover:bg-[#D3545C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F08D91] disabled:opacity-50"
						:disabled="hasPendingAction"
						@click="emit('complete')"
					>
						{{ pendingAction === 'completing' ? 'Завершую…' : 'Завершити тренування' }}
					</button>
				</div>

				<p v-if="error" role="alert" class="mt-4 rounded-xl border border-[#80373E] bg-[#351E23] px-4 py-3 text-sm text-[#FFC8CA]">
					{{ error }}
				</p>
			</section>
		</div>
	</main>
</template>
