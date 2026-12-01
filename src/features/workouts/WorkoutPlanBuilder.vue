<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { ArrowDown, ArrowUp, Plus, Search, X } from '@lucide/vue'
import { EXERCISE_GROUPS, filterExerciseCatalog, type ExerciseCatalogItem, type ExerciseGroup } from '~/src/entities/exercise/catalog'
import { moveWorkoutExercise, type WorkoutPlanDraft, type WorkoutPlanExercise } from '~/src/entities/workout/model'
import type { WorkoutPlan } from '~/src/entities/workout/api/workoutPlanApi'
import { Button } from '~/src/shared/ui/button'
import { Input } from '~/src/shared/ui/input'

interface DraftExercise extends Omit<WorkoutPlanExercise, 'targetSets' | 'targetReps' | 'targetWeightKg'> {
	targetSets: string | number
	targetReps: string | number
	targetWeightKg: string | number
}

const props = defineProps<{
	plan: WorkoutPlan | null
	catalog: ExerciseCatalogItem[]
	pending: boolean
	error: string
}>()
const emit = defineEmits<{
	save: [draft: WorkoutPlanDraft]
	cancel: []
}>()

const name = shallowRef(props.plan?.name ?? '')
const searchQuery = shallowRef('')
const exercises = ref<DraftExercise[]>(
	(props.plan?.exercises ?? []).map((exercise) => ({
		...exercise,
		targetSets: exercise.targetSets === null ? '' : String(exercise.targetSets),
		targetReps: exercise.targetReps === null ? '' : String(exercise.targetReps),
		targetWeightKg: exercise.targetWeightKg === null ? '' : String(exercise.targetWeightKg),
	})),
)
const matchingExercises = computed(() => filterExerciseCatalog(props.catalog, searchQuery.value, 'all'))
const canSave = computed(
	() =>
		!props.pending &&
		name.value.trim().length > 0 &&
		name.value.trim().length <= 80 &&
		exercises.value.length > 0,
)

function addExercise(exercise: ExerciseCatalogItem) {
	exercises.value = [
		...exercises.value,
		{
			id: crypto.randomUUID(),
			catalogId: exercise.id,
			name: exercise.name,
			group: exercise.group,
			targetSets: '',
			targetReps: '',
			targetWeightKg: '',
		},
	]
}

function moveExercise(id: string, direction: -1 | 1) {
	exercises.value = moveWorkoutExercise(exercises.value, id, direction)
}

function optionalNumber(value: string | number): number | null {
	const normalized = String(value).trim()
	return normalized ? Number(normalized) : null
}

function removeExercise(id: string) {
	exercises.value = exercises.value.filter((exercise) => exercise.id !== id)
}

function submitPlan() {
	if (!canSave.value) return
	emit('save', {
		name: name.value.trim(),
		exercises: exercises.value.map((exercise) => ({
			...exercise,
			targetSets: optionalNumber(exercise.targetSets),
			targetReps: optionalNumber(exercise.targetReps),
			targetWeightKg: optionalNumber(exercise.targetWeightKg),
		})),
	})
}

function groupLabel(group: ExerciseGroup): string {
	return EXERCISE_GROUPS.find((item) => item.id === group)?.label ?? 'Інше'
}
</script>

<template>
	<form class="rounded-3xl border border-border bg-white p-4 sm:p-6" @submit.prevent="submitPlan">
		<header class="flex items-start justify-between gap-4">
			<div>
				<h2 class="text-xl font-bold">{{ plan ? 'Редагування плану' : 'Новий план тренування' }}</h2>
				<p class="mt-1 text-sm leading-6 text-muted-foreground">
					Оберіть рухи, задайте порядок і за бажанням вкажіть цільові значення.
				</p>
			</div>
			<button
				type="button"
				class="flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				aria-label="Закрити редактор плану"
				@click="emit('cancel')"
			>
				<X :size="18" aria-hidden="true" />
			</button>
		</header>

		<label class="mt-5 block space-y-1.5 text-sm font-semibold">
			<span>Назва плану</span>
			<Input
				v-model="name"
				type="text"
				maxlength="80"
				autocomplete="off"
				placeholder="Наприклад, тренування на все тіло"
				required
			/>
		</label>

		<section class="mt-6" aria-labelledby="selected-exercises-heading">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h3 id="selected-exercises-heading" class="font-bold">Вправи в плані</h3>
				<p class="text-xs text-muted-foreground">Цілі можна залишити порожніми</p>
			</div>

			<p v-if="!exercises.length" class="mt-3 rounded-2xl bg-muted/40 px-4 py-5 text-sm text-muted-foreground">
				Додайте вправи нижче — потім зможете змінити їхній порядок.
			</p>
			<ol v-else class="mt-3 divide-y divide-border border-y border-border">
				<li v-for="(exercise, index) in exercises" :key="exercise.id" class="py-4">
					<div class="flex items-start gap-3">
						<span
							class="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground"
							aria-hidden="true"
						>
							{{ index + 1 }}
						</span>
						<div class="min-w-0 flex-1 pt-1">
							<p class="font-semibold leading-5">{{ exercise.name }}</p>
							<p class="mt-1 text-xs text-muted-foreground">{{ groupLabel(exercise.group) }}</p>
						</div>
						<div class="flex shrink-0 gap-1">
							<Button
								type="button"
								variant="ghost"
								class="size-11 min-h-11 rounded-xl p-0"
								:aria-label="`Перемістити ${exercise.name} вище`"
								:disabled="index === 0"
								@click="moveExercise(exercise.id, -1)"
							>
								<ArrowUp :size="18" aria-hidden="true" />
							</Button>
							<Button
								type="button"
								variant="ghost"
								class="size-11 min-h-11 rounded-xl p-0"
								:aria-label="`Перемістити ${exercise.name} нижче`"
								:disabled="index === exercises.length - 1"
								@click="moveExercise(exercise.id, 1)"
							>
								<ArrowDown :size="18" aria-hidden="true" />
							</Button>
							<Button
								type="button"
								variant="ghost"
								class="size-11 min-h-11 rounded-xl p-0 text-muted-foreground"
								:aria-label="`Вилучити ${exercise.name} з плану`"
								@click="removeExercise(exercise.id)"
							>
								<X :size="18" aria-hidden="true" />
							</Button>
						</div>
					</div>
					<div class="mt-3 grid grid-cols-3 gap-2 pl-11">
						<label class="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
							<span>Підходи</span>
							<Input
								v-model="exercise.targetSets"
								type="number"
								min="1"
								step="1"
								class="h-10 px-2 text-sm"
								:aria-label="`Підходи для ${exercise.name}`"
							/>
						</label>
						<label class="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
							<span>Повторення</span>
							<Input
								v-model="exercise.targetReps"
								type="number"
								min="1"
								step="1"
								class="h-10 px-2 text-sm"
								:aria-label="`Повторення для ${exercise.name}`"
							/>
						</label>
						<label class="min-w-0 space-y-1 text-xs font-medium text-muted-foreground">
							<span>Вага, кг</span>
							<Input
								v-model="exercise.targetWeightKg"
								type="number"
								min="0"
								step="0.1"
								class="h-10 px-2 text-sm"
								:aria-label="`Вага для ${exercise.name}, кг`"
							/>
						</label>
					</div>
				</li>
			</ol>
		</section>

		<section class="mt-6" aria-labelledby="exercise-search-heading">
			<h3 id="exercise-search-heading" class="font-bold">Додати з каталогу</h3>
			<div class="relative mt-2">
				<Search
					class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
					:size="18"
					aria-hidden="true"
				/>
				<Input
					v-model="searchQuery"
					type="search"
					class="h-11 pl-10"
					aria-label="Пошук вправ для плану"
					placeholder="Знайти вправу"
				/>
			</div>
			<ul
				v-if="matchingExercises.length"
				class="mt-2 max-h-64 divide-y divide-border overflow-y-auto rounded-2xl border border-border"
				aria-label="Результати пошуку вправ"
			>
				<li
					v-for="exercise in matchingExercises"
					:key="`${exercise.source}-${exercise.id}`"
					class="flex min-h-14 items-center justify-between gap-3 px-3 py-2"
				>
					<div class="min-w-0">
						<p class="truncate text-sm font-medium">{{ exercise.name }}</p>
						<p class="text-xs text-muted-foreground">{{ groupLabel(exercise.group) }}</p>
					</div>
					<Button
						type="button"
						variant="outline"
						class="min-h-11 shrink-0 rounded-xl px-3"
						:aria-label="`Додати ${exercise.name}`"
						@click="addExercise(exercise)"
					>
						<Plus :size="16" aria-hidden="true" />
						<span class="sr-only sm:not-sr-only">Додати</span>
					</Button>
				</li>
			</ul>
			<p v-else class="mt-3 text-sm text-muted-foreground">Вправ за цим запитом не знайдено.</p>
		</section>

		<p v-if="error" role="alert" class="mt-4 text-sm text-destructive">{{ error }}</p>
		<div class="mt-5 flex flex-wrap gap-2">
			<Button type="submit" class="min-h-11 rounded-xl" :disabled="!canSave">
				{{ pending ? 'Зберігаю…' : plan ? 'Зберегти зміни' : 'Зберегти план' }}
			</Button>
			<Button type="button" variant="outline" class="min-h-11 rounded-xl" :disabled="pending" @click="emit('cancel')">
				Скасувати
			</Button>
		</div>
	</form>
</template>
