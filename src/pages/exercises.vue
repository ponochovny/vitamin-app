<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Search, Plus, X } from '@lucide/vue'
import { Input } from '~/src/shared/ui/input'
import { Button } from '~/src/shared/ui/button'
import WorkoutSectionNav from '~/src/features/workouts/WorkoutSectionNav.vue'
import {
	EXERCISE_GROUPS,
	STANDARD_EXERCISES,
	filterExerciseCatalog,
	mapUserExercisesToCatalogItems,
	normalizeExerciseName,
	type ExerciseCatalogItem,
	type ExerciseGroup,
	type ExerciseGroupFilter,
} from '~/src/entities/exercise/catalog'
import {
	createUserExercise,
	listUserExercises,
	mergeUserExercises,
	type UserExercise,
} from '~/src/entities/exercise/api/exerciseApi'

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const userId = computed(() => user.value?.sub ?? user.value?.id ?? null)
const loading = shallowRef(true)
const pending = shallowRef(false)
const loadError = shallowRef('')
const saveError = shallowRef('')
const notice = shallowRef('')
const userExercises = shallowRef<UserExercise[]>([])
const query = shallowRef('')
const selectedGroup = shallowRef<ExerciseGroupFilter>('all')
const createFormOpen = shallowRef(false)
const newExerciseName = shallowRef('')
const newExerciseGroup = shallowRef<ExerciseGroup>('other')

const catalogExercises = computed<ExerciseCatalogItem[]>(() => [
	...STANDARD_EXERCISES,
	...mapUserExercisesToCatalogItems(userExercises.value),
])
const duplicateName = computed(() => {
	const normalizedName = normalizeExerciseName(newExerciseName.value)
	return (
		normalizedName.length > 0 &&
		catalogExercises.value.some((exercise) => normalizeExerciseName(exercise.name) === normalizedName)
	)
})
const filteredExercises = computed(() =>
	filterExerciseCatalog(catalogExercises.value, query.value, selectedGroup.value),
)
const visibleGroups = computed(() =>
	EXERCISE_GROUPS.map((group) => ({
		...group,
		exercises: filteredExercises.value.filter((exercise) => exercise.group === group.id),
	})).filter((group) => group.exercises.length > 0),
)
const exerciseCountLabel = computed(() => {
	const count = filteredExercises.value.length
	const remainder = count % 10
	const remainderHundred = count % 100
	if (remainder === 1 && remainderHundred !== 11) return 'вправа'
	if (remainder >= 2 && remainder <= 4 && (remainderHundred < 12 || remainderHundred > 14)) return 'вправи'
	return 'вправ'
})
const canSaveExercise = computed(
	() =>
		!pending.value &&
		newExerciseName.value.trim().length > 0 &&
		newExerciseName.value.trim().length <= 80 &&
		!duplicateName.value,
)

watch(
	userId,
	(id) => {
		userExercises.value = []
		loadError.value = ''
		if (!id) {
			loading.value = false
			return
		}
		void loadExercises(id)
	},
	{ immediate: true },
)

async function loadExercises(id = userId.value) {
	if (!id) return
	loading.value = true
	loadError.value = ''
	try {
		const result = await listUserExercises(supabase, id)
		if (userId.value !== id) return
		if (!result.ok) {
			loadError.value =
				result.reason === 'invalid-data'
					? 'У каталозі знайдено вправу з невідомою групою. Оновіть сторінку або зверніться до підтримки.'
					: 'Не вдалося завантажити ваші вправи. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		userExercises.value = mergeUserExercises(result.data, userExercises.value)
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося завантажити каталог власних вправ.', cause)
			loadError.value = 'Не вдалося завантажити ваші вправи. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		if (userId.value === id) loading.value = false
	}
}

function openCreateForm() {
	createFormOpen.value = true
	saveError.value = ''
	notice.value = ''
}

function closeCreateForm() {
	if (pending.value) return
	createFormOpen.value = false
	newExerciseName.value = ''
	newExerciseGroup.value = 'other'
	saveError.value = ''
}

async function saveExercise() {
	const id = userId.value
	if (!id || !canSaveExercise.value) return

	pending.value = true
	saveError.value = ''
	notice.value = ''
	try {
		const result = await createUserExercise(supabase, id, {
			name: newExerciseName.value.trim(),
			group: newExerciseGroup.value,
		})
		if (userId.value !== id) return
		if (!result.ok) {
			saveError.value =
				result.reason === 'duplicate'
					? 'Така назва вже є у вашому каталозі.'
					: result.reason === 'invalid-data'
						? 'Не вдалося підтвердити групу вправи після збереження.'
						: 'Не вдалося зберегти вправу. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		userExercises.value = [...userExercises.value, result.data].sort((a, b) => a.name.localeCompare(b.name, 'uk'))
		notice.value = 'Вправу додано до вашого каталогу.'
		newExerciseName.value = ''
		createFormOpen.value = false
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося зберегти власну вправу.', cause)
			saveError.value = 'Не вдалося зберегти вправу. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		pending.value = false
	}
}

useSeoMeta({
	title: 'Каталог вправ',
	description: 'Знайдіть вправу або додайте власну до каталогу Vitamin.',
	robots: 'noindex,follow',
})
</script>

<template>
	<main class="pb-12 pt-6 sm:pt-8">
		<WorkoutSectionNav />
		<header class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1 class="text-3xl font-bold tracking-[-0.04em] sm:text-4xl">Каталог вправ</h1>
				<p class="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
					Знайдіть рух для майбутнього тренування або збережіть власну вправу.
				</p>
			</div>
			<Button type="button" class="min-h-11 rounded-xl" @click="createFormOpen ? closeCreateForm() : openCreateForm()">
				<X v-if="createFormOpen" :size="18" aria-hidden="true" />
				<Plus v-else :size="18" aria-hidden="true" />
				{{ createFormOpen ? 'Закрити форму' : 'Додати свою вправу' }}
			</Button>
		</header>

		<form
			v-if="createFormOpen"
			class="mt-6 rounded-3xl border border-primary/20 bg-white p-4 sm:p-6"
			@submit.prevent="saveExercise"
		>
			<div class="flex items-start justify-between gap-4">
				<div>
					<h2 class="text-lg font-bold">Нова вправа</h2>
					<p class="mt-1 text-sm text-muted-foreground">Вона з’явиться лише у вашому каталозі.</p>
				</div>
				<button
					type="button"
					class="flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					aria-label="Закрити форму вправи"
					@click="closeCreateForm"
				>
					<X :size="18" aria-hidden="true" />
				</button>
			</div>
			<div class="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_15rem]">
				<label class="block space-y-1.5 text-sm font-semibold">
					<span>Назва вправи</span>
					<Input
						v-model="newExerciseName"
						type="text"
						maxlength="80"
						autocomplete="off"
						placeholder="Наприклад, тяга гумової стрічки"
						required
					/>
				</label>
				<label class="block space-y-1.5 text-sm font-semibold">
					<span>Група</span>
					<select
						v-model="newExerciseGroup"
						class="h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						<option v-for="group in EXERCISE_GROUPS" :key="group.id" :value="group.id">{{ group.label }}</option>
					</select>
				</label>
			</div>
			<p v-if="duplicateName" class="mt-2 text-sm text-destructive">
				Така вправа вже є у каталозі. Спробуйте іншу назву.
			</p>
			<p v-if="saveError" role="alert" class="mt-3 text-sm text-destructive">{{ saveError }}</p>
			<div class="mt-4 flex flex-wrap gap-2">
				<Button type="submit" class="min-h-11 rounded-xl" :disabled="!canSaveExercise">
					{{ pending ? 'Зберігаю…' : 'Зберегти вправу' }}
				</Button>
				<Button type="button" variant="outline" class="min-h-11 rounded-xl" :disabled="pending" @click="closeCreateForm">
					Скасувати
				</Button>
			</div>
		</form>

		<div class="relative mt-6">
			<Search
				class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
				:size="19"
				aria-hidden="true"
			/>
			<Input
				v-model="query"
				type="search"
				class="h-12 rounded-2xl pl-11"
				aria-label="Пошук вправ"
				placeholder="Наприклад, присідання чи планка"
			/>
		</div>

		<div class="mt-6 grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
			<aside aria-label="Групи вправ" class="min-w-0">
				<p class="mb-2 hidden text-sm font-semibold text-muted-foreground lg:block">Група вправ</p>
				<div
					class="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
					role="group"
					aria-label="Фільтрувати за групою вправ"
				>
					<button
						type="button"
						class="min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:w-full lg:rounded-xl lg:text-left"
						:class="
							selectedGroup === 'all'
								? 'border-primary bg-primary text-primary-foreground'
								: 'border-border bg-white hover:bg-muted/50'
						"
						:aria-pressed="selectedGroup === 'all'"
						@click="selectedGroup = 'all'"
					>
						Усі вправи
					</button>
					<button
						v-for="group in EXERCISE_GROUPS"
						:key="group.id"
						type="button"
						class="min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:w-full lg:rounded-xl lg:text-left"
						:class="
							selectedGroup === group.id
								? 'border-primary bg-primary text-primary-foreground'
								: 'border-border bg-white hover:bg-muted/50'
						"
						:aria-pressed="selectedGroup === group.id"
						@click="selectedGroup = group.id"
					>
						{{ group.label }}
					</button>
				</div>
			</aside>

			<section aria-labelledby="exercise-results-heading" class="min-w-0">
				<header class="flex items-baseline justify-between gap-3 border-b border-border/80 pb-3">
					<h2 id="exercise-results-heading" class="text-lg font-bold">Рухи для тренування</h2>
					<p class="shrink-0 text-sm text-muted-foreground">
						{{ filteredExercises.length }} {{ exerciseCountLabel }}
					</p>
				</header>

				<p v-if="notice" role="status" class="mt-3 text-sm font-medium text-primary">{{ notice }}</p>
				<div v-if="loadError" class="mt-4 flex flex-wrap items-center gap-3">
					<p role="alert" class="text-sm text-destructive">{{ loadError }}</p>
					<button
						type="button"
						class="min-h-11 rounded-lg px-2 text-sm font-semibold text-primary underline-offset-2 hover:underline"
						@click="loadExercises()"
					>
						Спробувати ще раз
					</button>
				</div>
				<p v-if="loading" role="status" class="py-8 text-sm text-muted-foreground">Завантажуємо ваші вправи…</p>
				<div v-else-if="!filteredExercises.length" class="py-10">
					<p class="font-semibold">За цим запитом вправ не знайдено.</p>
					<p class="mt-1 max-w-md text-sm leading-6 text-muted-foreground">
						Спробуйте іншу назву чи групу або додайте власну вправу до каталогу.
					</p>
					<Button type="button" variant="outline" class="mt-4 min-h-11 rounded-xl" @click="openCreateForm">
						Додати свою вправу
					</Button>
				</div>
				<div v-else class="mt-2">
					<section v-for="group in visibleGroups" :key="group.id" class="mt-5 first:mt-3">
						<h3 class="mb-2 text-sm font-semibold text-muted-foreground">{{ group.label }}</h3>
						<ul class="divide-y divide-border/70 border-t border-border/70">
							<li
								v-for="exercise in group.exercises"
								:key="exercise.id"
								class="flex min-h-14 items-center justify-between gap-3 py-3"
							>
								<p class="min-w-0 font-medium">{{ exercise.name }}</p>
								<span
									v-if="exercise.source === 'custom'"
									class="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground"
								>
									Моя
								</span>
							</li>
						</ul>
					</section>
				</div>
			</section>
		</div>
	</main>
</template>
