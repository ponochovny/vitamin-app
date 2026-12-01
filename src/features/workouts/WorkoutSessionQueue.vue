<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, Check, Circle, SkipForward } from '@lucide/vue'
import type { WorkoutSessionExercise, WorkoutSessionSet } from '~/src/entities/workout/sessionModel'

const props = defineProps<{
	exercises: WorkoutSessionExercise[]
	currentExerciseId: string | null
	sets: WorkoutSessionSet[]
	pending: boolean
}>()
const emit = defineEmits<{
	move: [id: string, direction: -1 | 1]
}>()

const finishedCount = computed(
	() => props.exercises.filter((exercise) => exercise.status !== 'pending').length,
)
const completionPercent = computed(() =>
	props.exercises.length ? Math.round((finishedCount.value / props.exercises.length) * 100) : 0,
)

function exerciseSetCount(exerciseId: string): number {
	return props.sets.filter((set) => set.exercise_id === exerciseId).length
}
</script>

<template>
	<details open class="rounded-2xl border border-[#333A44] bg-[#1B2027] lg:sticky lg:top-5">
		<summary
			class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E35B62] lg:hidden"
		>
			<span>Черга вправ</span>
			<span class="text-slate-400">{{ finishedCount }} / {{ exercises.length }}</span>
		</summary>
		<div class="p-4">
			<div class="hidden items-start justify-between gap-3 lg:flex">
				<div>
					<h2 class="font-bold">Послідовність</h2>
					<p class="mt-1 text-xs text-slate-400">{{ finishedCount }} з {{ exercises.length }} пройдено</p>
				</div>
				<span class="rounded-full bg-[#2A3039] px-2.5 py-1 text-xs font-semibold text-slate-300">
					{{ completionPercent }}%
				</span>
			</div>
			<div
				class="mt-3 h-1.5 overflow-hidden rounded-full bg-[#343B45]"
				role="progressbar"
				:aria-valuenow="finishedCount"
				:aria-valuemin="0"
				:aria-valuemax="exercises.length"
				:aria-label="`Пройдено вправ: ${finishedCount} із ${exercises.length}`"
			>
				<div
					class="h-full rounded-full bg-[#C7464F] transition-[width] motion-reduce:transition-none"
					:style="{ width: `${completionPercent}%` }"
				/>
			</div>
			<ol class="mt-3 space-y-2">
				<li v-for="(exercise, index) in exercises" :key="exercise.id">
					<div
						class="flex items-start gap-2 rounded-xl border p-2.5"
						:class="
							exercise.status === 'pending' && exercise.id === currentExerciseId
								? 'border-[#C7464F] bg-[#342126]'
								: exercise.status === 'completed'
									? 'border-[#2D5A4F] bg-[#202D2A]'
									: exercise.status === 'skipped'
										? 'border-[#454B54] bg-[#252A31] opacity-70'
										: 'border-transparent bg-[#222831]'
						"
					>
						<span class="mt-0.5 shrink-0" aria-hidden="true">
							<Check v-if="exercise.status === 'completed'" :size="16" class="text-[#80C7A9]" />
							<SkipForward v-else-if="exercise.status === 'skipped'" :size="16" class="text-slate-400" />
							<Circle v-else :size="16" class="text-slate-500" />
						</span>
						<div class="min-w-0 flex-1">
							<p class="text-sm font-semibold leading-5">{{ exercise.name }}</p>
							<p class="mt-1 text-xs text-slate-400">
								{{ exerciseSetCount(exercise.id) }} підходів
								<span v-if="exercise.status === 'skipped'"> · пропущено</span>
							</p>
						</div>
						<div v-if="exercise.status === 'pending'" class="flex shrink-0 gap-0.5">
							<button
								type="button"
								class="flex size-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#39414B] focus-visible:outline-2 focus-visible:outline-[#E35B62] disabled:opacity-30"
								:aria-label="`Перемістити ${exercise.name} вище`"
								:disabled="pending || index === finishedCount"
								@click="emit('move', exercise.id, -1)"
							>
								<ArrowUp :size="16" aria-hidden="true" />
							</button>
							<button
								type="button"
								class="flex size-9 items-center justify-center rounded-lg text-slate-300 hover:bg-[#39414B] focus-visible:outline-2 focus-visible:outline-[#E35B62] disabled:opacity-30"
								:aria-label="`Перемістити ${exercise.name} нижче`"
								:disabled="pending || index === exercises.length - 1"
								@click="emit('move', exercise.id, 1)"
							>
								<ArrowDown :size="16" aria-hidden="true" />
							</button>
						</div>
					</div>
				</li>
			</ol>
		</div>
	</details>
</template>
