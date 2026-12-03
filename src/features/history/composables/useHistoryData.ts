import { shallowReadonly, shallowRef, type Ref } from 'vue'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../../shared/api/database'
import {
	fetchHistoryData,
	type FoodLog,
	type HistoryRecords,
	type HistorySnapshot,
	type MoodEntry,
	type ReactionObservation,
	type SleepEntry,
	type DrinkLog,
} from '../api/fetchHistoryData'
import type { WorkoutSession } from '~/src/entities/workout/api/workoutSessionApi'
import { normalizeMoodPeriodSettings, type MoodPeriodSettings } from '../../dashboard/moodPeriods'

const HISTORY_CACHE_TTL_MS = 5 * 60 * 1000

export function useHistoryData(supabase: SupabaseClient<Database>, userId: Readonly<Ref<string | null>>) {
	const loading = shallowRef(true)
	const refreshing = shallowRef(false)
	const error = shallowRef('')
	const moodSettingsError = shallowRef('')
	const foodLogs = shallowRef<FoodLog[]>([])
	const drinkLogs = shallowRef<DrinkLog[]>([])
	const workoutSessions = shallowRef<WorkoutSession[]>([])
	const moodEntries = shallowRef<MoodEntry[]>([])
	const sleepEntries = shallowRef<SleepEntry[]>([])
	const reactions = shallowRef<ReactionObservation[]>([])
	const moodPeriodSettings = shallowRef<MoodPeriodSettings>(normalizeMoodPeriodSettings(null))
	let loadGeneration = 0
	const historyCache = useState<Record<string, HistorySnapshot>>('history-cache', () => ({}))

	async function onUserChanged() {
		const id = userId.value
		loadGeneration++
		loading.value = true
		refreshing.value = false
		error.value = ''
		moodSettingsError.value = ''
		clearRecords()

		if (!id) {
			loading.value = false
			return
		}

		await loadHistory(id)
	}

	async function loadHistory(id: string, force = false) {
		if (userId.value !== id) return
		loadGeneration++
		const requestGeneration = loadGeneration

		const cached = historyCache.value[id]
		moodSettingsError.value = ''
		if (!force && cached && Date.now() - cached.cachedAt < HISTORY_CACHE_TTL_MS) {
			if (userId.value !== id || loadGeneration !== requestGeneration) return
			restoreSnapshot(cached)
			loading.value = false
			return
		}

		if (force) refreshing.value = true
		else loading.value = true
		error.value = ''

		const result = await fetchHistoryData(supabase, id)

		if (userId.value !== id || loadGeneration !== requestGeneration) return

		moodSettingsError.value = result.moodSettingsError
		if (!result.ok) {
			error.value = result.error
			clearRecords()
			loading.value = false
			refreshing.value = false
			return
		}

		setRecords(result.records)
		if (result.cacheable) {
			historyCache.value = {
				...historyCache.value,
				[id]: {
					cachedAt: Date.now(),
					foodLogs: [...foodLogs.value],
					drinkLogs: [...drinkLogs.value],
					workoutSessions: [...workoutSessions.value],
					moodEntries: [...moodEntries.value],
					sleepEntries: [...sleepEntries.value],
					reactions: [...reactions.value],
					moodPeriodSettings: result.records.moodPeriodSettings,
				},
			}
		}
		loading.value = false
		refreshing.value = false
	}

	function updateFoodLogs(update: (logs: readonly FoodLog[]) => FoodLog[]) {
		foodLogs.value = update(foodLogs.value)
	}

	function invalidateCache(id: string) {
		const { [id]: _removed, ...remainingHistory } = historyCache.value
		historyCache.value = remainingHistory
	}

	function clearRecords() {
		foodLogs.value = []
		drinkLogs.value = []
		workoutSessions.value = []
		moodEntries.value = []
		sleepEntries.value = []
		reactions.value = []
		moodPeriodSettings.value = normalizeMoodPeriodSettings(null)
	}

	function setRecords(records: HistoryRecords) {
		foodLogs.value = records.foodLogs
		drinkLogs.value = records.drinkLogs
		workoutSessions.value = records.workoutSessions
		moodEntries.value = records.moodEntries
		sleepEntries.value = records.sleepEntries
		reactions.value = records.reactions
		moodPeriodSettings.value = records.moodPeriodSettings
	}

	function restoreSnapshot(snapshot: HistorySnapshot) {
		foodLogs.value = snapshot.foodLogs
		drinkLogs.value = snapshot.drinkLogs
		workoutSessions.value = snapshot.workoutSessions ?? []
		moodEntries.value = snapshot.moodEntries
		sleepEntries.value = snapshot.sleepEntries ?? []
		reactions.value = snapshot.reactions
		moodPeriodSettings.value = normalizeMoodPeriodSettings(snapshot.moodPeriodSettings)
	}

	return {
		loading: shallowReadonly(loading),
		refreshing: shallowReadonly(refreshing),
		error: shallowReadonly(error),
		moodSettingsError: shallowReadonly(moodSettingsError),
		foodLogs: shallowReadonly(foodLogs),
		drinkLogs: shallowReadonly(drinkLogs),
		workoutSessions: shallowReadonly(workoutSessions),
		moodEntries: shallowReadonly(moodEntries),
		sleepEntries: shallowReadonly(sleepEntries),
		reactions: shallowReadonly(reactions),
		moodPeriodSettings: shallowReadonly(moodPeriodSettings),
		onUserChanged,
		loadHistory,
		updateFoodLogs,
		invalidateCache,
	}
}
