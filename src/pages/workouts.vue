<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import WorkoutPlanBuilder from '~/src/features/workouts/WorkoutPlanBuilder.vue'
import {
	EXERCISE_GROUPS,
	STANDARD_EXERCISES,
	mapUserExercisesToCatalogItems,
	type ExerciseCatalogItem,
} from '~/src/entities/exercise/catalog'
import { listUserExercises, type UserExercise } from '~/src/entities/exercise/api/exerciseApi'
import {
	createWorkoutPlan,
	listWorkoutPlans,
	updateWorkoutPlan,
	type WorkoutPlan,
} from '~/src/entities/workout/api/workoutPlanApi'
import type { WorkoutPlanDraft, WorkoutPlanExercise } from '~/src/entities/workout/model'
import WorkoutSectionNav from '~/src/features/workouts/WorkoutSectionNav.vue'
import { Button } from '~/src/shared/ui/button'

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const userId = computed(() => user.value?.sub ?? user.value?.id ?? null)
const plans = shallowRef<WorkoutPlan[]>([])
const userExercises = shallowRef<UserExercise[]>([])
const plansLoading = shallowRef(true)
const exercisesLoading = shallowRef(true)
const pending = shallowRef(false)
const loadError = shallowRef('')
const exercisesError = shallowRef('')
const saveError = shallowRef('')
const notice = shallowRef('')
const editorVisible = shallowRef(false)
const editingPlanId = shallowRef<string | null>(null)
const newPlanKey = shallowRef(0)
const editorGeneration = shallowRef(0)
const catalog = computed<ExerciseCatalogItem[]>(() => [
	...STANDARD_EXERCISES,
	...mapUserExercisesToCatalogItems(userExercises.value),
])
const editingPlan = computed(() => plans.value.find((plan) => plan.id === editingPlanId.value) ?? null)
const editorKey = computed(() => editingPlanId.value ?? `new-${newPlanKey.value}`)

function exerciseCountLabel(count: number): string {
	const remainder = count % 10
	const remainderHundred = count % 100
	if (remainder === 1 && remainderHundred !== 11) return 'вправа'
	if (remainder >= 2 && remainder <= 4 && (remainderHundred < 12 || remainderHundred > 14)) return 'вправи'
	return 'вправ'
}

watch(
	userId,
	(id) => {
		editorGeneration.value += 1
		plans.value = []
		userExercises.value = []
		loadError.value = ''
		exercisesError.value = ''
		editorVisible.value = false
		editingPlanId.value = null
		if (!id) {
			plansLoading.value = false
			exercisesLoading.value = false
			return
		}
		void loadPlans(id)
		void loadExercises(id)
	},
	{ immediate: true },
)

async function loadPlans(id = userId.value) {
	if (!id) return
	plansLoading.value = true
	loadError.value = ''
	try {
		const result = await listWorkoutPlans(supabase, id)
		if (userId.value !== id) return
		if (!result.ok) {
			loadError.value =
				result.reason === 'invalid-data'
					? 'Один із планів містить некоректні дані. Оновіть сторінку або зверніться до підтримки.'
					: 'Не вдалося завантажити плани. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		plans.value = result.data
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося завантажити плани тренувань.', cause)
			loadError.value = 'Не вдалося завантажити плани. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		if (userId.value === id) plansLoading.value = false
	}
}

async function loadExercises(id: string) {
	exercisesLoading.value = true
	try {
		const result = await listUserExercises(supabase, id)
		if (userId.value !== id) return
		if (!result.ok) {
			exercisesError.value = 'Не вдалося завантажити власні вправи; стандартний каталог доступний.'
			return
		}
		exercisesError.value = ''
		userExercises.value = result.data
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося завантажити власні вправи для плану.', cause)
			exercisesError.value = 'Не вдалося завантажити власні вправи; стандартний каталог доступний.'
		}
	} finally {
		if (userId.value === id) exercisesLoading.value = false
	}
}

function startNewPlan() {
	editorGeneration.value += 1
	editingPlanId.value = null
	newPlanKey.value += 1
	editorVisible.value = true
	saveError.value = ''
	notice.value = ''
}

function editPlan(plan: WorkoutPlan) {
	editorGeneration.value += 1
	editingPlanId.value = plan.id
	editorVisible.value = true
	saveError.value = ''
	notice.value = ''
}

function closeEditor() {
	editorGeneration.value += 1
	editorVisible.value = false
	editingPlanId.value = null
	saveError.value = ''
}

async function savePlan(draft: WorkoutPlanDraft) {
	const id = userId.value
	if (!id) return

	pending.value = true
	saveError.value = ''
	notice.value = ''
	const saveEditorGeneration = editorGeneration.value
	const planId = editingPlanId.value
	try {
		const result = planId
			? await updateWorkoutPlan(supabase, id, planId, draft)
			: await createWorkoutPlan(supabase, id, draft)
		if (userId.value !== id) return
		if (!result.ok) {
			if (editorGeneration.value === saveEditorGeneration) {
				saveError.value =
					result.reason === 'invalid-input'
						? 'Перевірте назву плану та додані вправи.'
						: result.reason === 'invalid-data'
							? 'Не вдалося перевірити збережений план. Оновіть сторінку або зверніться до підтримки.'
							: 'Не вдалося зберегти план. Перевірте з’єднання та спробуйте ще раз.'
			}
			return
		}

		plans.value = planId
			? plans.value.map((plan) => (plan.id === planId ? result.data : plan))
			: [result.data, ...plans.value]
		if (editorGeneration.value !== saveEditorGeneration) return
		notice.value = planId ? 'План оновлено.' : 'План тренування збережено.'
		closeEditor()
	} catch (cause) {
		if (userId.value === id && editorGeneration.value === saveEditorGeneration) {
			console.error('Не вдалося зберегти план тренування.', cause)
			saveError.value = 'Не вдалося зберегти план. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		pending.value = false
	}
}

function exerciseTargets(exercise: WorkoutPlanExercise): string {
	const targets: string[] = []
	if (exercise.targetSets !== null) targets.push(`${exercise.targetSets} підх.`)
	if (exercise.targetReps !== null) targets.push(`${exercise.targetReps} повт.`)
	if (exercise.targetWeightKg !== null) targets.push(`${exercise.targetWeightKg} кг`)
	return targets.length ? targets.join(' · ') : 'Цілі не задані'
}

function groupLabel(group: WorkoutPlanExercise['group']): string {
	return EXERCISE_GROUPS.find((item) => item.id === group)?.label ?? 'Інше'
}

useSeoMeta({
	title: 'Плани тренувань',
	description: 'Створюйте плани силових тренувань із каталогу вправ Vitamin.',
	robots: 'noindex,follow',
})
</script>

<template>
	<main class="pb-12 pt-6 sm:pt-8">
		<WorkoutSectionNav />
		<header class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1 class="text-3xl font-bold tracking-[-0.04em] sm:text-4xl">Плани тренувань</h1>
				<p class="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
					Зберігайте послідовність вправ і задавайте цілі, якщо це потрібно.
				</p>
			</div>
			<Button type="button" class="min-h-11 rounded-xl" @click="startNewPlan">Створити план</Button>
		</header>

		<p v-if="notice" role="status" class="mt-4 text-sm font-medium text-primary">{{ notice }}</p>

		<div class="mt-6 grid min-w-0 gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
			<section class="order-last min-w-0 lg:order-first" aria-labelledby="saved-plans-heading">
				<header class="flex items-baseline justify-between gap-3 border-b border-border/80 pb-3">
					<h2 id="saved-plans-heading" class="text-lg font-bold">Мої плани</h2>
					<p class="shrink-0 text-sm text-muted-foreground">{{ plans.length }}</p>
				</header>

				<p v-if="plansLoading" role="status" class="py-6 text-sm text-muted-foreground">Завантажуємо плани…</p>
				<div v-else-if="loadError" class="py-5">
					<p role="alert" class="text-sm text-destructive">{{ loadError }}</p>
					<Button type="button" variant="outline" class="mt-3 min-h-11 rounded-xl" @click="loadPlans()">
						Спробувати ще раз
					</Button>
				</div>
				<p v-else-if="!plans.length" class="py-6 text-sm leading-6 text-muted-foreground">
					Збережені плани з’являться тут.
				</p>
				<ol v-else class="divide-y divide-border">
					<li v-for="plan in plans" :key="plan.id" class="py-4">
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<h3 class="font-semibold leading-5">{{ plan.name }}</h3>
								<p class="mt-1 text-xs text-muted-foreground">
									{{ plan.exercises.length }} {{ exerciseCountLabel(plan.exercises.length) }}
								</p>
							</div>
							<Button
								type="button"
								variant="outline"
								class="min-h-11 shrink-0 rounded-xl px-3"
								:aria-label="`Редагувати план ${plan.name}`"
								@click="editPlan(plan)"
							>
								Редагувати
							</Button>
						</div>
						<ol class="mt-3 space-y-2 border-l-2 border-secondary pl-3" :aria-label="`Вправи у плані «${plan.name}»`">
							<li v-for="(exercise, index) in plan.exercises" :key="exercise.id" class="flex gap-2 text-sm">
								<span class="w-5 shrink-0 font-semibold text-muted-foreground">{{ index + 1 }}.</span>
								<div class="min-w-0">
									<p class="font-medium">{{ exercise.name }}</p>
									<p class="text-xs text-muted-foreground">
										{{ groupLabel(exercise.group) }} · {{ exerciseTargets(exercise) }}
									</p>
								</div>
							</li>
						</ol>
					</li>
				</ol>
			</section>

			<section class="order-first min-w-0 lg:order-last" aria-label="Редактор плану тренування">
				<WorkoutPlanBuilder
					v-if="editorVisible"
					:key="editorKey"
					:plan="editingPlan"
					:catalog="catalog"
					:pending="pending"
					:error="saveError"
					@save="savePlan"
					@cancel="closeEditor"
				/>
				<div v-else class="rounded-3xl border border-dashed border-border bg-white/70 px-5 py-10 text-center sm:px-8">
					<h2 class="text-xl font-bold">Зберіть послідовність вправ</h2>
					<p class="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
						Створіть план, щоб зберегти вправи та бажані підходи, повторення і вагу.
					</p>
					<Button type="button" class="mt-5 min-h-11 rounded-xl" @click="startNewPlan">Створити план</Button>
				</div>
				<div v-if="exercisesError" class="mt-3 flex flex-wrap items-center gap-3">
					<p role="alert" class="text-sm text-destructive">{{ exercisesError }}</p>
					<Button
						type="button"
						variant="outline"
						class="min-h-11 rounded-xl"
						:disabled="exercisesLoading"
						@click="userId && loadExercises(userId)"
					>
						Спробувати ще раз
					</Button>
				</div>
			</section>
		</div>
	</main>
</template>
