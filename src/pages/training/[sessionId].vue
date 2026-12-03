<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import TrainingSessionRunner from '~/src/features/workouts/TrainingSessionRunner.vue'
import { getLocalDate } from '~/src/shared/date'
import { useDashboardCache } from '~/src/features/dashboard/composables/useDashboardCache'
import { getWorkoutProfileSettings } from '~/src/entities/workout/api/workoutProfileApi'
import {
	completeWorkoutSession,
	getWorkoutSession,
	listWorkoutSessionSets,
	saveWorkoutSessionSet,
	updateWorkoutSessionExercises,
	type WorkoutSession,
} from '~/src/entities/workout/api/workoutSessionApi'
import type {
	WorkoutSessionExercise,
	WorkoutSessionSet,
	WorkoutSessionSetDraft,
} from '~/src/entities/workout/sessionModel'
import type { WorkoutCalorieEstimate } from '~/src/entities/workout/calories'

type PendingAction = 'saving-set' | 'saving-queue' | 'completing' | null

const route = useRoute()
const supabase = useSupabaseClient()
const user = useSupabaseUser()
const dashboardCache = useDashboardCache()
const historyCache = useState<Record<string, unknown>>('history-cache', () => ({}))
const userId = computed(() => user.value?.sub ?? user.value?.id ?? null)
const sessionId = computed(() => (typeof route.params.sessionId === 'string' ? route.params.sessionId : null))
const session = shallowRef<WorkoutSession | null>(null)
const sets = shallowRef<WorkoutSessionSet[]>([])
const profileWeightKg = shallowRef<number | null>(null)
const profileWeightError = shallowRef('')
const loading = shallowRef(true)
const pendingAction = shallowRef<PendingAction>(null)
const loadError = shallowRef('')
const actionError = shallowRef('')

watch(
	() => [userId.value, sessionId.value] as const,
	([id, currentSessionId]) => {
		session.value = null
		sets.value = []
		profileWeightKg.value = null
		profileWeightError.value = ''
		loadError.value = ''
		actionError.value = ''
		if (!id || !currentSessionId) {
			loading.value = false
			loadError.value = 'Не вдалося визначити тренування. Поверніться до списку тренувань.'
			return
		}
		void loadSession(id, currentSessionId)
	},
	{ immediate: true },
)

async function loadSession(id: string, currentSessionId: string) {
	loading.value = true
	loadError.value = ''
	try {
		const profileResultPromise = getWorkoutProfileSettings(supabase, id).catch((cause) => {
			console.error('Не вдалося завантажити масу тіла для тренування.', cause)
			return { ok: false as const, reason: 'load' as const }
		})
		const [sessionResult, setResult, profileResult] = await Promise.all([
			getWorkoutSession(supabase, id, currentSessionId),
			listWorkoutSessionSets(supabase, id, currentSessionId),
			profileResultPromise,
		])
		if (userId.value !== id || sessionId.value !== currentSessionId) return
		if (profileResult.ok) {
			profileWeightKg.value = profileResult.data.bodyWeightKg
		} else {
			profileWeightError.value =
				profileResult.reason === 'invalid-data'
					? 'У профілі збережена некоректна маса тіла.'
					: 'Не вдалося завантажити масу тіла з профілю.'
		}
		if (!sessionResult.ok) {
			loadError.value =
				sessionResult.reason === 'not-found'
					? 'Це тренування не знайдено або воно вам недоступне.'
					: sessionResult.reason === 'invalid-data'
						? 'Тренування містить некоректні дані. Зверніться до підтримки.'
						: 'Не вдалося завантажити тренування. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		if (!setResult.ok) {
			loadError.value =
				setResult.reason === 'invalid-data'
					? 'Записи підходів містять некоректні дані. Зверніться до підтримки.'
					: 'Не вдалося завантажити записи підходів. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		session.value = sessionResult.data
		sets.value = setResult.data
	} catch (cause) {
		if (userId.value === id && sessionId.value === currentSessionId) {
			console.error('Не вдалося завантажити тренування.', cause)
			loadError.value = 'Не вдалося завантажити тренування. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		if (userId.value === id && sessionId.value === currentSessionId) loading.value = false
	}
}

async function saveSet(draft: WorkoutSessionSetDraft) {
	const id = userId.value
	const currentSession = session.value
	if (!id || !currentSession || currentSession.status !== 'active' || pendingAction.value) return
	pendingAction.value = 'saving-set'
	actionError.value = ''
	try {
		const result = await saveWorkoutSessionSet(supabase, id, currentSession.id, draft)
		if (userId.value !== id || session.value?.id !== currentSession.id) return
		if (!result.ok) {
			actionError.value =
				result.reason === 'invalid-input'
					? 'Перевірте кількість повторень і вагу.'
					: result.reason === 'invalid-data'
						? 'Сервер повернув некоректний запис. Оновіть сторінку або зверніться до підтримки.'
						: 'Підхід не збережено. Перевірте з’єднання та повторіть спробу; вправа не просунута далі.'
			return
		}
		sets.value = [
			...sets.value.filter(
				(set) =>
					!(
						set.session_id === result.data.session_id &&
						set.exercise_id === result.data.exercise_id &&
						set.set_number === result.data.set_number
					),
			),
			result.data,
		].sort((left, right) => left.completed_at.localeCompare(right.completed_at))
	} catch (cause) {
		if (userId.value === id && session.value?.id === currentSession.id) {
			console.error('Не вдалося зберегти підхід.', cause)
			actionError.value = 'Підхід не збережено. Перевірте з’єднання та повторіть спробу; вправа не просунута далі.'
		}
	} finally {
		pendingAction.value = null
	}
}

async function updateExercises(exercises: WorkoutSessionExercise[]) {
	const id = userId.value
	const currentSession = session.value
	if (!id || !currentSession || currentSession.status !== 'active' || pendingAction.value) return
	pendingAction.value = 'saving-queue'
	actionError.value = ''
	try {
		const result = await updateWorkoutSessionExercises(supabase, id, currentSession.id, exercises)
		if (userId.value !== id || session.value?.id !== currentSession.id) return
		if (!result.ok) {
			actionError.value =
				result.reason === 'invalid-input'
					? 'Не вдалося змінити чергу вправ. Оновіть сторінку та спробуйте ще раз.'
					: result.reason === 'invalid-data'
						? 'Сервер повернув некоректну чергу вправ. Зверніться до підтримки.'
						: 'Зміни не збережено. Перевірте з’єднання та повторіть спробу.'
			return
		}
		session.value = result.data
		invalidateWorkoutReadCaches(id)
	} catch (cause) {
		if (userId.value === id && session.value?.id === currentSession.id) {
			console.error('Не вдалося зберегти чергу вправ.', cause)
			actionError.value = 'Зміни не збережено. Перевірте з’єднання та повторіть спробу.'
		}
	} finally {
		pendingAction.value = null
	}
}

async function completeSession(calorieEstimate: WorkoutCalorieEstimate | null) {
	const id = userId.value
	const currentSession = session.value
	if (!id || !currentSession || currentSession.status !== 'active' || pendingAction.value) return
	pendingAction.value = 'completing'
	actionError.value = ''
	try {
		const result = await completeWorkoutSession(supabase, id, currentSession, calorieEstimate)
		if (userId.value !== id || session.value?.id !== currentSession.id) return
		if (!result.ok) {
			actionError.value =
				result.reason === 'invalid-input'
					? 'Завершіть або пропустіть решту вправ і перевірте дані для оцінки.'
					: result.reason === 'invalid-data'
						? 'Сервер повернув некоректний підсумок. Зверніться до підтримки.'
						: 'Тренування не завершено. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		session.value = result.data
		invalidateWorkoutReadCaches(id)
	} catch (cause) {
		if (userId.value === id && session.value?.id === currentSession.id) {
			console.error('Не вдалося завершити тренування.', cause)
			actionError.value = 'Тренування не завершено. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		pendingAction.value = null
	}
}

function invalidateWorkoutReadCaches(id: string) {
	dashboardCache.invalidate(id, getLocalDate())
	const { [id]: _removed, ...remainingHistory } = historyCache.value
	historyCache.value = remainingHistory
}

useSeoMeta({
	title: computed(() => session.value?.name ?? 'Тренування'),
	description: 'Виконання силового тренування із записом кожного підходу.',
	robots: 'noindex,nofollow',
})
</script>

<template>
	<div class="min-h-dvh bg-[#111715]">
		<Transition name="session-state" mode="out-in">
			<div v-if="loading" key="loading" role="status" class="mx-auto max-w-3xl px-4 py-16 text-center text-[#B7C4BA]">
				Завантажуємо тренування…
			</div>
			<div v-else-if="loadError" key="error" class="mx-auto max-w-3xl px-4 py-8 text-[#F3F4EF]">
				<NuxtLink
					to="/training"
					class="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-[#A7B5AC] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F27A]"
				>
					До тренувань
				</NuxtLink>
				<p role="alert" class="mt-5 rounded-xl bg-[#33241F] px-4 py-3 text-sm text-[#F4C9B5]">
					{{ loadError }}
				</p>
				<button
					v-if="userId && sessionId"
					type="button"
					class="mt-3 min-h-11 rounded-xl px-4 text-sm font-semibold text-[#C9F27A] hover:bg-[#1B2921] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F27A]"
					@click="loadSession(userId, sessionId)"
				>
					Спробувати ще раз
				</button>
			</div>
			<TrainingSessionRunner
				v-else-if="session"
				:key="session.id"
				:session="session"
				:sets="sets"
				:profile-weight-kg="profileWeightKg"
				:profile-weight-error="profileWeightError"
				:pending-action="pendingAction"
				:error="actionError"
				@save-set="saveSet"
				@update-exercises="updateExercises"
				@complete="completeSession"
			/>
		</Transition>
	</div>
</template>
