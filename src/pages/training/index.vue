<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import { listWorkoutPlans, type WorkoutPlan } from '~/src/entities/workout/api/workoutPlanApi'
import {
	deleteActiveWorkoutSession,
	listActiveWorkoutSessions,
	listCompletedWorkoutSessions,
	listWorkoutSessionSetsForSessions,
	startWorkoutSession,
	type WorkoutSession,
} from '~/src/entities/workout/api/workoutSessionApi'
import { createWorkoutSessionExercises } from '~/src/entities/workout/sessionModel'
import type { WorkoutSessionSet } from '~/src/entities/workout/sessionModel'
import { getWorkoutProgressSessions } from '~/src/entities/workout/progress'
import WorkoutCalendar from '~/src/features/workouts/WorkoutCalendar.vue'
import WorkoutProgress from '~/src/features/workouts/WorkoutProgress.vue'
import WorkoutSectionNav from '~/src/features/workouts/WorkoutSectionNav.vue'
import { Button } from '~/src/shared/ui/button'
import { getLocalDate } from '~/src/shared/date'

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const userId = computed(() => user.value?.sub ?? user.value?.id ?? null)
const plans = shallowRef<WorkoutPlan[]>([])
const sessions = shallowRef<WorkoutSession[]>([])
const completedSessions = shallowRef<WorkoutSession[]>([])
const progressSets = shallowRef<WorkoutSessionSet[]>([])
const plansLoading = shallowRef(true)
const sessionsLoading = shallowRef(true)
const completedSessionsLoading = shallowRef(true)
const progressSetsLoading = shallowRef(true)
const pendingPlanId = shallowRef<string | null>(null)
const pendingDeleteSessionId = shallowRef<string | null>(null)
const plansError = shallowRef('')
const sessionsError = shallowRef('')
const completedSessionsError = shallowRef('')
const progressSetsError = shallowRef('')
const startError = shallowRef('')
const deleteError = shallowRef('')

watch(
	userId,
	(id) => {
		plans.value = []
		sessions.value = []
		completedSessions.value = []
		progressSets.value = []
		plansError.value = ''
		sessionsError.value = ''
		completedSessionsError.value = ''
		progressSetsError.value = ''
		deleteError.value = ''
		pendingDeleteSessionId.value = null
		if (!id) {
			plansLoading.value = false
			sessionsLoading.value = false
			completedSessionsLoading.value = false
			progressSetsLoading.value = false
			return
		}
		plansLoading.value = true
		sessionsLoading.value = true
		completedSessionsLoading.value = true
		void loadPlans(id)
		void loadSessions(id)
		void loadCompletedSessions(id)
	},
	{ immediate: true },
)

async function loadPlans(id = userId.value) {
	if (!id) return
	plansLoading.value = true
	plansError.value = ''
	try {
		const result = await listWorkoutPlans(supabase, id)
		if (userId.value !== id) return
		if (!result.ok) {
			plansError.value =
				result.reason === 'invalid-data'
					? 'Один із планів містить некоректні дані. Оновіть сторінку або зверніться до підтримки.'
					: 'Не вдалося завантажити плани. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		plans.value = result.data
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося завантажити плани для тренування.', cause)
			plansError.value = 'Не вдалося завантажити плани. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		if (userId.value === id) plansLoading.value = false
	}
}

async function loadSessions(id = userId.value) {
	if (!id) return
	sessionsLoading.value = true
	sessionsError.value = ''
	try {
		const result = await listActiveWorkoutSessions(supabase, id)
		if (userId.value !== id) return
		if (!result.ok) {
			sessionsError.value =
				result.reason === 'invalid-data'
					? 'Одна з активних сесій містить некоректні дані. Оновіть сторінку або зверніться до підтримки.'
					: 'Не вдалося завантажити незавершені тренування. Спробуйте ще раз.'
			return
		}
		sessions.value = result.data
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося завантажити незавершені тренування.', cause)
			sessionsError.value = 'Не вдалося завантажити незавершені тренування. Спробуйте ще раз.'
		}
	} finally {
		if (userId.value === id) sessionsLoading.value = false
	}
}

async function loadCompletedSessions(id = userId.value) {
	if (!id) return
	completedSessionsLoading.value = true
	progressSetsLoading.value = true
	completedSessionsError.value = ''
	progressSetsError.value = ''
	try {
		const result = await listCompletedWorkoutSessions(supabase, id)
		if (userId.value !== id) return
		if (!result.ok) {
			completedSessionsError.value =
				result.reason === 'invalid-data'
					? 'Завершене тренування містить некоректні дані. Оновіть сторінку або зверніться до підтримки.'
					: 'Не вдалося завантажити календар тренувань. Перевірте з’єднання та спробуйте ще раз.'
			progressSetsError.value = 'Не вдалося завантажити завершені тренування для графіків прогресу.'
			return
		}
		completedSessions.value = result.data
		completedSessionsLoading.value = false

		const progressSessions = getWorkoutProgressSessions(result.data, getLocalDate(), 365)
		const setsResult = await listWorkoutSessionSetsForSessions(
			supabase,
			id,
			progressSessions.map((session) => session.id),
		)
		if (userId.value !== id) return
		if (!setsResult.ok) {
			progressSetsError.value =
				setsResult.reason === 'invalid-data'
					? 'Записи підходів містять некоректні дані. Оновіть сторінку або зверніться до підтримки.'
					: 'Не вдалося завантажити підходи для графіків прогресу. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		progressSets.value = setsResult.data
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося завантажити календар тренувань.', cause)
			completedSessionsError.value =
				'Не вдалося завантажити календар тренувань. Перевірте з’єднання та спробуйте ще раз.'
			progressSetsError.value = 'Не вдалося завантажити дані для графіків прогресу. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		if (userId.value === id) {
			completedSessionsLoading.value = false
			progressSetsLoading.value = false
		}
	}
}

async function deleteSession(session: WorkoutSession) {
	const id = userId.value
	if (!id || pendingDeleteSessionId.value) return
	if (
		!window.confirm(
			`Видалити незавершене тренування «${session.name}»? Усі збережені підходи буде видалено. Цю дію не можна скасувати.`,
		)
	) {
		return
	}

	pendingDeleteSessionId.value = session.id
	deleteError.value = ''
	try {
		const result = await deleteActiveWorkoutSession(supabase, id, session.id)
		if (userId.value !== id) return
		if (!result.ok) {
			deleteError.value =
				result.reason === 'not-found'
					? 'Тренування вже видалено або завершено. Оновіть сторінку.'
					: 'Не вдалося видалити тренування. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		sessions.value = sessions.value.filter((item) => item.id !== session.id)
		toast.success('Незавершене тренування видалено.')
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося видалити незавершене тренування.', cause)
			deleteError.value = 'Не вдалося видалити тренування. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		if (userId.value === id) pendingDeleteSessionId.value = null
	}
}

async function beginSession(plan: WorkoutPlan) {
	const id = userId.value
	if (!id || pendingPlanId.value) return
	pendingPlanId.value = plan.id
	startError.value = ''
	try {
		const result = await startWorkoutSession(supabase, id, {
			name: plan.name,
			exercises: createWorkoutSessionExercises(plan.exercises, () => crypto.randomUUID()),
		})
		if (userId.value !== id) return
		if (!result.ok) {
			startError.value =
				result.reason === 'invalid-input'
					? 'Не вдалося розпочати тренування: перевірте вибраний план.'
					: result.reason === 'invalid-data'
						? 'Сервер повернув некоректну сесію. Оновіть сторінку або зверніться до підтримки.'
						: 'Не вдалося розпочати тренування. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		await navigateTo(`/training/${result.data.id}`)
	} catch (cause) {
		if (userId.value === id) {
			console.error('Не вдалося розпочати тренування.', cause)
			startError.value = 'Не вдалося розпочати тренування. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		pendingPlanId.value = null
	}
}

function exerciseCountLabel(count: number): string {
	const remainder = count % 10
	const remainderHundred = count % 100
	if (remainder === 1 && remainderHundred !== 11) return 'вправа'
	if (remainder >= 2 && remainder <= 4 && (remainderHundred < 12 || remainderHundred > 14)) return 'вправи'
	return 'вправ'
}

function pendingExerciseCount(session: WorkoutSession): number {
	return session.exercises.filter((exercise) => exercise.status === 'pending').length
}

function formatStartedAt(value: string): string {
	return new Intl.DateTimeFormat('uk-UA', {
		timeZone: 'Europe/Kyiv',
		dateStyle: 'medium',
		timeStyle: 'short',
	}).format(new Date(value))
}

useSeoMeta({
	title: 'Тренування',
	description: 'Продовжуйте тренування або почніть нове за збереженим планом.',
	robots: 'noindex,follow',
})
</script>

<template>
	<main class="pb-12 pt-6 sm:pt-8">
		<WorkoutSectionNav />
		<header class="max-w-2xl">
			<h1 class="text-3xl font-bold tracking-[-0.04em] sm:text-4xl">Тренування</h1>
			<p class="mt-2 text-sm leading-6 text-muted-foreground">
				Почніть із плану або поверніться до сесії, яку ще не завершили.
			</p>
		</header>

		<section class="mt-7" aria-labelledby="active-sessions-heading">
			<div class="flex items-baseline justify-between gap-3 border-b border-border/80 pb-3">
				<h2 id="active-sessions-heading" class="text-lg font-bold">Незавершені тренування</h2>
				<p v-if="!sessionsLoading && !sessionsError" class="text-sm text-muted-foreground">{{ sessions.length }}</p>
			</div>
			<p v-if="sessionsLoading" role="status" class="py-5 text-sm text-muted-foreground">
				Перевіряємо незавершені тренування…
			</p>
			<div v-else-if="sessionsError" class="py-5">
				<p role="alert" class="text-sm text-destructive">{{ sessionsError }}</p>
				<Button type="button" variant="outline" class="mt-3 min-h-11 rounded-xl" @click="loadSessions()">
					Спробувати ще раз
				</Button>
			</div>
			<p v-else-if="!sessions.length" class="py-5 text-sm text-muted-foreground">
				Незавершених тренувань немає.
			</p>
			<ul v-else class="grid gap-3 sm:grid-cols-2">
				<li
					v-for="session in sessions"
					:key="session.id"
					class="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-white p-4 sm:p-5"
				>
					<div>
						<p class="text-xs text-muted-foreground">{{ formatStartedAt(session.started_at) }}</p>
						<h3 class="mt-1 text-lg font-bold">{{ session.name }}</h3>
						<p class="mt-1 text-sm text-muted-foreground">
							{{ pendingExerciseCount(session) }} {{ exerciseCountLabel(pendingExerciseCount(session)) }} залишилося
						</p>
					</div>
					<div class="flex flex-col gap-2 sm:flex-row">
						<NuxtLink
							v-if="pendingDeleteSessionId !== session.id"
							:to="`/training/${session.id}`"
							class="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						>
							Продовжити
						</NuxtLink>
						<p
							v-else
							role="status"
							class="sr-only"
						>
							Тренування видаляється…
						</p>
						<Button
							type="button"
							variant="ghost"
							class="min-h-11 rounded-xl text-destructive hover:bg-destructive/5"
							:disabled="pendingDeleteSessionId !== null"
							@click="deleteSession(session)"
						>
							{{ pendingDeleteSessionId === session.id ? 'Видаляємо…' : 'Видалити' }}
						</Button>
					</div>
				</li>
			</ul>
			<p v-if="deleteError" role="alert" class="mt-3 text-sm text-destructive">{{ deleteError }}</p>
		</section>

		<WorkoutCalendar
			:sessions="completedSessions"
			:loading="completedSessionsLoading"
			:error="completedSessionsError"
			@retry="loadCompletedSessions()"
		/>

		<WorkoutProgress
			:sessions="completedSessions"
			:sets="progressSets"
			:loading="progressSetsLoading"
			:error="progressSetsError"
			@retry="loadCompletedSessions()"
		/>

		<section class="mt-8" aria-labelledby="start-from-plan-heading">
			<div class="flex flex-wrap items-baseline justify-between gap-3 border-b border-border/80 pb-3">
				<div>
					<h2 id="start-from-plan-heading" class="text-lg font-bold">Почати за планом</h2>
					<p class="mt-1 text-sm text-muted-foreground">Порядок і цілі можна змінювати під час тренування.</p>
				</div>
				<NuxtLink
					to="/workouts"
					class="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				>
					Керувати планами
				</NuxtLink>
			</div>

			<p v-if="plansLoading" role="status" class="py-5 text-sm text-muted-foreground">Завантажуємо плани…</p>
			<div v-else-if="plansError" class="py-5">
				<p role="alert" class="text-sm text-destructive">{{ plansError }}</p>
				<Button type="button" variant="outline" class="mt-3 min-h-11 rounded-xl" @click="loadPlans()">
					Спробувати ще раз
				</Button>
			</div>
			<div v-else-if="!plans.length" class="mt-4 rounded-2xl border border-dashed border-border px-5 py-8 text-center">
				<h3 class="font-bold">Спершу створіть план</h3>
				<p class="mt-1 text-sm leading-6 text-muted-foreground">
					Збережений план стане основою тренування; фактичні підходи ви записуватимете вже під час виконання.
				</p>
				<NuxtLink
					to="/workouts"
					class="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				>
					Перейти до планів
				</NuxtLink>
			</div>
			<ul v-else class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
				<li
					v-for="plan in plans"
					:key="plan.id"
					class="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-white p-4 sm:p-5"
				>
					<div>
						<h3 class="text-lg font-bold">{{ plan.name }}</h3>
						<p class="mt-1 text-sm text-muted-foreground">
							{{ plan.exercises.length }} {{ exerciseCountLabel(plan.exercises.length) }}
						</p>
						<ol class="mt-3 space-y-1.5">
							<li v-for="(exercise, index) in plan.exercises" :key="exercise.id" class="flex gap-2 text-sm">
								<span class="w-5 shrink-0 text-muted-foreground">{{ index + 1 }}.</span>
								<span class="min-w-0 truncate">{{ exercise.name }}</span>
							</li>
						</ol>
					</div>
					<Button
						type="button"
						class="min-h-11 w-full rounded-xl"
						:disabled="pendingPlanId !== null"
						@click="beginSession(plan)"
					>
						{{ pendingPlanId === plan.id ? 'Готуємо тренування…' : 'Почати' }}
					</Button>
				</li>
			</ul>
		</section>

		<p v-if="startError" role="alert" class="mt-4 text-sm text-destructive">{{ startError }}</p>
	</main>
</template>
