<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import TrainingSessionRunner from '~/src/features/workouts/TrainingSessionRunner.vue'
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

type PendingAction = 'saving-set' | 'saving-queue' | 'completing' | null

const route = useRoute()
const supabase = useSupabaseClient()
const user = useSupabaseUser()
const userId = computed(() => user.value?.sub ?? user.value?.id ?? null)
const sessionId = computed(() => (typeof route.params.sessionId === 'string' ? route.params.sessionId : null))
const session = shallowRef<WorkoutSession | null>(null)
const sets = shallowRef<WorkoutSessionSet[]>([])
const loading = shallowRef(true)
const pendingAction = shallowRef<PendingAction>(null)
const loadError = shallowRef('')
const actionError = shallowRef('')

watch(
	() => [userId.value, sessionId.value] as const,
	([id, currentSessionId]) => {
		session.value = null
		sets.value = []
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
		const [sessionResult, setResult] = await Promise.all([
			getWorkoutSession(supabase, id, currentSessionId),
			listWorkoutSessionSets(supabase, id, currentSessionId),
		])
		if (userId.value !== id || sessionId.value !== currentSessionId) return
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
	} catch (cause) {
		if (userId.value === id && session.value?.id === currentSession.id) {
			console.error('Не вдалося зберегти чергу вправ.', cause)
			actionError.value = 'Зміни не збережено. Перевірте з’єднання та повторіть спробу.'
		}
	} finally {
		pendingAction.value = null
	}
}

async function completeSession() {
	const id = userId.value
	const currentSession = session.value
	if (!id || !currentSession || currentSession.status !== 'active' || pendingAction.value) return
	pendingAction.value = 'completing'
	actionError.value = ''
	try {
		const result = await completeWorkoutSession(supabase, id, currentSession)
		if (userId.value !== id || session.value?.id !== currentSession.id) return
		if (!result.ok) {
			actionError.value =
				result.reason === 'invalid-input'
					? 'Завершіть або пропустіть решту вправ перед підсумком.'
					: result.reason === 'invalid-data'
						? 'Сервер повернув некоректний підсумок. Зверніться до підтримки.'
						: 'Тренування не завершено. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		session.value = result.data
	} catch (cause) {
		if (userId.value === id && session.value?.id === currentSession.id) {
			console.error('Не вдалося завершити тренування.', cause)
			actionError.value = 'Тренування не завершено. Перевірте з’єднання та спробуйте ще раз.'
		}
	} finally {
		pendingAction.value = null
	}
}

useSeoMeta({
	title: computed(() => session.value?.name ?? 'Тренування'),
	description: 'Виконання силового тренування із записом кожного підходу.',
	robots: 'noindex,nofollow',
})
</script>

<template>
	<div class="min-h-dvh bg-[#14191F]">
		<div v-if="loading" role="status" class="mx-auto max-w-3xl px-4 py-16 text-center text-slate-300">
			Завантажуємо тренування…
		</div>
		<div v-else-if="loadError" class="mx-auto max-w-3xl px-4 py-8 text-slate-100">
			<NuxtLink
				to="/training"
				class="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-slate-300 hover:bg-[#222831] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E35B62]"
			>
				До тренувань
			</NuxtLink>
			<p role="alert" class="mt-5 rounded-xl border border-[#80373E] bg-[#351E23] px-4 py-3 text-sm text-[#FFC8CA]">
				{{ loadError }}
			</p>
			<button
				v-if="userId && sessionId"
				type="button"
				class="mt-3 min-h-11 rounded-xl border border-[#414A56] px-4 text-sm font-semibold text-white hover:bg-[#252B33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E35B62]"
				@click="loadSession(userId, sessionId)"
			>
				Спробувати ще раз
			</button>
		</div>
		<TrainingSessionRunner
			v-else-if="session"
			:session="session"
			:sets="sets"
			:pending-action="pendingAction"
			:error="actionError"
			@save-set="saveSet"
			@update-exercises="updateExercises"
			@complete="completeSession"
		/>
	</div>
</template>
