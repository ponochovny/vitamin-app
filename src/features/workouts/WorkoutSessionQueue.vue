<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ArrowDown, ArrowUp, Check, Circle, GripVertical, SkipForward } from '@lucide/vue'
import {
	reorderPendingWorkoutExercise,
	type WorkoutSessionExercise,
	type WorkoutSessionSet,
} from '~/src/entities/workout/sessionModel'

const props = defineProps<{
	exercises: WorkoutSessionExercise[]
	selectedExerciseId: string | null
	sets: WorkoutSessionSet[]
	pending: boolean
}>()
const emit = defineEmits<{
	move: [id: string, direction: -1 | 1]
	reorder: [exercises: WorkoutSessionExercise[]]
	select: [id: string]
}>()

const queueExpanded = shallowRef(false)
const draggingExerciseId = shallowRef<string | null>(null)
const dragOver = shallowRef<{ id: string; position: 'before' | 'after' } | null>(null)
const finishedCount = computed(
	() => props.exercises.filter((exercise) => exercise.status !== 'pending').length,
)
const completionPercent = computed(() =>
	props.exercises.length ? Math.round((finishedCount.value / props.exercises.length) * 100) : 0,
)

function exerciseSetCount(exerciseId: string): number {
	return props.sets.filter((set) => set.exercise_id === exerciseId).length
}

function startDrag(event: DragEvent, id: string) {
	const exercise = props.exercises.find((item) => item.id === id)
	if (props.pending || exercise?.status !== 'pending') {
		event.preventDefault()
		return
	}

	draggingExerciseId.value = id
	if (event.dataTransfer) {
		event.dataTransfer.effectAllowed = 'move'
		event.dataTransfer.setData('text/plain', id)
	}
}

function updateDropTarget(event: DragEvent, id: string) {
	const target = props.exercises.find((item) => item.id === id)
	if (
		props.pending ||
		!draggingExerciseId.value ||
		draggingExerciseId.value === id ||
		target?.status !== 'pending'
	) {
		dragOver.value = null
		return
	}

	event.preventDefault()
	if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'

	const row = event.currentTarget
	if (!(row instanceof HTMLElement)) return
	const bounds = row.getBoundingClientRect()
	dragOver.value = {
		id,
		position: event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after',
	}
}

function dropExercise(event: DragEvent, id: string) {
	event.preventDefault()
	const movingId = draggingExerciseId.value ?? event.dataTransfer?.getData('text/plain') ?? ''
	const position = dragOver.value?.id === id ? dragOver.value.position : 'before'
	const nextExercises = reorderPendingWorkoutExercise(props.exercises, movingId, id, position)
	const changed = nextExercises.some((exercise, index) => exercise.id !== props.exercises[index]?.id)
	if (changed) emit('reorder', nextExercises)
	clearDragState()
}

function clearDragState() {
	draggingExerciseId.value = null
	dragOver.value = null
}
</script>

<template>
	<aside class="min-w-0 lg:sticky lg:top-6" aria-label="Послідовність вправ">
		<button
			type="button"
			class="flex min-h-12 w-full items-center justify-between border-y border-[#35453D] py-3 text-left lg:hidden"
			:aria-expanded="queueExpanded"
			aria-controls="workout-exercise-list"
			:aria-label="queueExpanded ? 'Сховати чергу вправ' : 'Показати чергу вправ'"
			@click="queueExpanded = !queueExpanded"
		>
			<span class="font-semibold">Черга вправ</span>
			<span class="flex items-center gap-3 text-sm text-[#A6B7AD]">
				{{ finishedCount }} / {{ exercises.length }}
				<ArrowDown
					:size="17"
					aria-hidden="true"
					class="transition-transform motion-reduce:transition-none"
					:class="queueExpanded ? 'rotate-180' : ''"
				/>
			</span>
		</button>

		<div class="hidden items-start justify-between gap-3 lg:flex">
			<div>
				<h2 class="font-bold text-[#F0F3EE]">Послідовність</h2>
				<p class="mt-1 text-sm text-[#98A89E]">{{ finishedCount }} з {{ exercises.length }} пройдено</p>
			</div>
			<span class="pt-0.5 text-sm font-semibold tabular-nums text-[#C9F27A]">{{ completionPercent }}%</span>
		</div>

		<div
			class="mt-3 h-1 overflow-hidden rounded-full bg-[#2D3B34]"
			role="progressbar"
			:aria-valuenow="finishedCount"
			:aria-valuemin="0"
			:aria-valuemax="exercises.length"
			:aria-label="`Пройдено вправ: ${finishedCount} із ${exercises.length}`"
		>
			<div
				class="h-full rounded-full bg-[#C9F27A] transition-[width] motion-reduce:transition-none"
				:style="{ width: `${completionPercent}%` }"
			/>
		</div>

		<ol
			id="workout-exercise-list"
			aria-label="Порядок вправ"
			class="relative mt-3 before:absolute before:bottom-[38px] before:left-[13px] before:top-[38px] before:w-px before:bg-[#34453A] before:content-['']"
			:class="queueExpanded ? 'block' : 'hidden lg:block'"
		>
			<li
				v-for="(exercise, index) in exercises"
				:key="exercise.id"
				class="group relative flex min-h-[76px] items-center gap-2"
				:class="draggingExerciseId === exercise.id ? 'opacity-45' : ''"
				@dragover="updateDropTarget($event, exercise.id)"
				@drop="dropExercise($event, exercise.id)"
			>
				<span
					class="relative z-10 ml-[2px] flex size-[23px] shrink-0 items-center justify-center rounded-full"
					:class="
						exercise.status === 'completed'
							? 'bg-[#C9F27A] text-[#17211A]'
							: exercise.status === 'skipped'
								? 'bg-[#34423A] text-[#A6B2A9]'
								: exercise.id === selectedExerciseId
									? 'bg-[#C9F27A] text-[#17211A] shadow-[0_0_14px_rgb(201_242_122_/_0.14)]'
									: 'bg-[#35433A] text-[#95A399]'
					"
					aria-hidden="true"
				>
					<Check v-if="exercise.status === 'completed'" :size="14" :stroke-width="2.5" />
					<SkipForward v-else-if="exercise.status === 'skipped'" :size="13" />
					<Circle v-else-if="exercise.id === selectedExerciseId" :size="9" fill="currentColor" />
					<span v-else class="size-1.5 rounded-full bg-current" />
				</span>

				<button
					type="button"
					class="min-h-12 min-w-0 flex-1 rounded-md py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F27A]"
					:aria-current="exercise.id === selectedExerciseId ? 'step' : undefined"
					:aria-label="`Обрати ${exercise.name}${exercise.status === 'skipped' ? ', пропущено' : exercise.status === 'completed' ? ', виконано' : ''}`"
					@click="emit('select', exercise.id)"
				>
					<p
						class="text-sm font-semibold leading-5"
						:class="
							exercise.status === 'completed'
								? 'text-[#B9C8BE]'
								: exercise.status === 'skipped'
									? 'text-[#89968D]'
									: exercise.id === selectedExerciseId
										? 'text-[#F3F6F1]'
										: 'text-[#AAB8AF]'
						"
					>
						{{ exercise.name }}
					</p>
					<p class="mt-1 text-xs text-[#87968D]">
						{{ exerciseSetCount(exercise.id) }} підходів
						<span v-if="exercise.status === 'skipped'"> · пропущено</span>
						<span v-else-if="exercise.status === 'completed'">
							· виконано<span v-if="exercise.calorieEstimate"> · ≈ {{ exercise.calorieEstimate.calories }} ккал</span>
						</span>
						<span v-else-if="exercise.id === selectedExerciseId"> · обрано</span>
					</p>
				</button>

				<div
					v-if="exercise.status === 'pending'"
					class="flex shrink-0 items-center"
					:class="pending ? 'pointer-events-none opacity-40' : ''"
				>
					<span
						draggable="true"
						class="flex size-10 cursor-grab items-center justify-center rounded-lg text-[#9BAAA0] hover:text-[#E2E9E3] active:cursor-grabbing lg:opacity-40 lg:group-hover:opacity-100"
						aria-hidden="true"
						@dragstart="startDrag($event, exercise.id)"
						@dragend="clearDragState"
					>
						<GripVertical :size="18" aria-hidden="true" />
					</span>
					<button
						type="button"
						class="flex size-10 items-center justify-center rounded-lg text-[#9BAAA0] hover:text-[#E2E9E3] focus-visible:outline-2 focus-visible:outline-[#C9F27A] disabled:opacity-30 lg:opacity-40 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
						:aria-label="`Перемістити ${exercise.name} вище`"
						:disabled="pending || index === finishedCount"
						@click="emit('move', exercise.id, -1)"
					>
						<ArrowUp :size="15" aria-hidden="true" />
					</button>
					<button
						type="button"
						class="flex size-10 items-center justify-center rounded-lg text-[#9BAAA0] hover:text-[#E2E9E3] focus-visible:outline-2 focus-visible:outline-[#C9F27A] disabled:opacity-30 lg:opacity-40 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
						:aria-label="`Перемістити ${exercise.name} нижче`"
						:disabled="pending || index === exercises.length - 1"
						@click="emit('move', exercise.id, 1)"
					>
						<ArrowDown :size="15" aria-hidden="true" />
					</button>
				</div>

				<span
					v-if="dragOver?.id === exercise.id"
					class="pointer-events-none absolute inset-x-0 h-0.5 rounded-full bg-[#C9F27A]"
					:class="dragOver.position === 'before' ? 'top-0' : 'bottom-0'"
					aria-hidden="true"
				/>
			</li>
		</ol>
	</aside>
</template>
