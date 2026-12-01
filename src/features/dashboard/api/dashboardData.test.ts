import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '~/src/shared/api/database'
import {
	fetchDashboardMoodEntriesForDate,
	fetchRecentDrinks,
} from './dashboardData'

function jsonResponse(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' },
	})
}

function createSupabase(fetcher: typeof fetch) {
	return createClient<Database>('https://example.test', 'test-key', {
		global: { fetch: fetcher },
	})
}

describe('fetchDashboardMoodEntriesForDate', () => {
	it('filters mood entries for the requested user and date', async () => {
		const entries = [{
			id: 'entry-1',
			value: { period: 'day', mood: 4, label: 'Добре' },
		}]
		const fetcher = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(entries))

		const result = await fetchDashboardMoodEntriesForDate(
			createSupabase(fetcher),
			'user-1',
			'2026-11-28',
		)

		expect(result).toEqual({ ok: true, data: entries })
		const requestUrl = new URL(String(fetcher.mock.calls[0]?.[0]))
		expect(requestUrl.searchParams.get('select')).toBe('id,value')
		expect(requestUrl.searchParams.get('user_id')).toBe('eq.user-1')
		expect(requestUrl.searchParams.get('kind')).toBe('eq.mood')
		expect(requestUrl.searchParams.get('entry_date')).toBe('eq.2026-11-28')
	})

	it('returns an explicit failure when the request fails', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
			jsonResponse({ message: 'Database unavailable' }, 500),
		)

		const result = await fetchDashboardMoodEntriesForDate(
			createSupabase(fetcher),
			'user-1',
			'2026-11-28',
		)

		expect(result).toEqual({
			ok: false,
			error: 'Не вдалося завантажити позначку настрою за обраною датою.',
		})
	})

	describe('fetchRecentDrinks', () => {
		it('loads the latest drink records and returns unique quick choices', async () => {
			const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
				jsonResponse([
					{
						kind: 'coffee',
						volume_ml: 300,
						drink_type_id: 'latte',
						drink_name: 'Лате',
					},
					{
						kind: 'coffee',
						volume_ml: 300,
						drink_type_id: 'latte',
						drink_name: 'Лате',
					},
					{
						kind: 'water',
						volume_ml: 500,
						drink_type_id: null,
						drink_name: null,
					},
				]),
			)

			const result = await fetchRecentDrinks(createSupabase(fetcher), 'user-1')

			expect(result).toEqual({
				ok: true,
				data: [
					{
						kind: 'coffee',
						volumeMl: 300,
						drinkTypeId: 'latte',
						name: 'Лате',
					},
					{
						kind: 'water',
						volumeMl: 500,
						drinkTypeId: null,
						name: null,
					},
				],
			})
			const requestUrl = new URL(String(fetcher.mock.calls[0]?.[0]))
			expect(requestUrl.searchParams.get('user_id')).toBe('eq.user-1')
			expect(requestUrl.searchParams.get('order')).toBe('created_at.desc')
			expect(requestUrl.searchParams.get('limit')).toBe('30')
		})

		it('returns an explicit failure when recent drinks cannot be loaded', async () => {
			const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
				jsonResponse({ message: 'Database unavailable' }, 500),
			)

			const result = await fetchRecentDrinks(createSupabase(fetcher), 'user-1')

			expect(result).toEqual({
				ok: false,
				error: 'Не вдалося завантажити нещодавні напої.',
			})
		})
	})
})
