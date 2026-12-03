import { createClient } from '@supabase/supabase-js'
import { shallowRef } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Database } from '../../../shared/api/database'
import { normalizeMoodPeriodSettings } from '../../dashboard/moodPeriods'
import {
	fetchHistoryData,
	type FoodLog,
	type HistoryDataResult,
	type HistoryRecords,
	type HistorySnapshot,
} from '../api/fetchHistoryData'
import { useHistoryData } from './useHistoryData'

vi.mock('../api/fetchHistoryData', () => ({
	fetchHistoryData: vi.fn(),
}))

let historyCache = shallowRef<Record<string, HistorySnapshot>>({})

const supabase = createClient<Database>('https://example.test', 'test-key')

beforeEach(() => {
	historyCache = shallowRef({})
	vi.stubGlobal('useState', () => historyCache)
	vi.mocked(fetchHistoryData).mockReset()
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('useHistoryData', () => {
	it('restores a fresh cached snapshot without fetching', async () => {
		const userId = shallowRef<string | null>('user-1')
		const records = createRecords('cached')
		historyCache.value['user-1'] = {
			...records,
			cachedAt: Date.now(),
		}
		const history = useHistoryData(supabase, userId)

		await history.onUserChanged()

		expect(fetchHistoryData).not.toHaveBeenCalled()
		expect(history.foodLogs.value).toEqual(records.foodLogs)
		expect(history.workoutSessions.value).toEqual(records.workoutSessions)
		expect(history.loading.value).toBe(false)
	})

	it('does not apply or cache a response after the active user changes', async () => {
		const userId = shallowRef<string | null>('user-1')
		const history = useHistoryData(supabase, userId)
		let resolveFirst!: (result: HistoryDataResult) => void
		let resolveSecond!: (result: HistoryDataResult) => void
		vi.mocked(fetchHistoryData).mockImplementation(
			(_client, id) =>
				new Promise((resolve) => {
					if (id === 'user-1') resolveFirst = resolve
					else resolveSecond = resolve
				}),
		)

		const firstRequest = history.onUserChanged()
		userId.value = 'user-2'
		const secondRequest = history.onUserChanged()

		resolveSecond(createSuccessResult(createRecords('current')))
		await secondRequest
		resolveFirst(createSuccessResult(createRecords('stale')))
		await firstRequest

		expect(history.foodLogs.value[0]?.id).toBe('current')
		expect(historyCache.value['user-2']?.foodLogs[0]?.id).toBe('current')
		expect(historyCache.value['user-1']).toBeUndefined()
	})
})

function createRecords(id: string): HistoryRecords {
	return {
		foodLogs: [createFoodLog(id)],
		drinkLogs: [],
		workoutSessions: [
			{
				id: `${id}-workout`,
				user_id: 'user-1',
				name: 'Силове тренування',
				exercises: [],
				status: 'completed',
				started_at: '2026-11-28T11:00:00.000Z',
				completed_at: '2026-11-28T12:00:00.000Z',
				duration_minutes: null,
				body_weight_kg: null,
				intensity: null,
				estimated_calories: null,
				created_at: '2026-11-28T11:00:00.000Z',
				updated_at: '2026-11-28T12:00:00.000Z',
			},
		],
		moodEntries: [],
		sleepEntries: [],
		reactions: [],
		moodPeriodSettings: normalizeMoodPeriodSettings(null),
	}
}

function createFoodLog(id: string): FoodLog {
	return {
		id,
		product_id: null,
		quantity: 1,
		calories: 1,
		proteins: 0,
		fats: 0,
		carbs: 0,
		date: '2026-11-28',
		created_at: '2026-11-28T12:00:00.000Z',
		products: null,
	}
}

function createSuccessResult(records: HistoryRecords): HistoryDataResult {
	return {
		ok: true,
		records,
		moodSettingsError: '',
		cacheable: true,
	}
}
