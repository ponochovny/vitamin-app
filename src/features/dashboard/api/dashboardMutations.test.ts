import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '~/src/shared/api/database'
import {
	findFoodLogByIdempotencyKey,
	insertActivityLog,
	persistFoodProduct,
	type NewFoodEntry,
} from './dashboardMutations'

const product = {
	id: 'product-1',
	name: 'Вівсянка',
	quantity: 100,
	package_size: null,
	package_unit: null,
	chars: {
		calories: 70,
		proteins: 2,
		fats: 1,
		carbs: 12,
		unit: 'g',
		nutritionKnown: true,
	},
	composition: [],
	idempotency_key: 'submission-1',
}

const submission: NewFoodEntry = {
	name: 'Вівсянка',
	unit: 'g',
	referenceQuantity: 100,
	quantity: 150,
	nutrition: { calories: 70, proteins: 2, fats: 1, carbs: 12 },
	idempotencyKey: 'submission-1',
}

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

describe('persistFoodProduct', () => {
	it('recovers a product after an idempotent upsert returns no row', async () => {
		const fetcher = vi
			.fn<typeof fetch>()
			.mockResolvedValueOnce(
				jsonResponse(
					{
						code: 'PGRST116',
						message: 'The result contains 0 rows',
					},
					406,
				),
			)
			.mockResolvedValueOnce(jsonResponse(product))

		const result = await persistFoodProduct(createSupabase(fetcher), 'user-1', submission, false)

		expect(result).toEqual({
			ok: true,
			data: { product, recovered: true },
		})
		expect(fetcher).toHaveBeenCalledTimes(2)
	})

	it('reports a distinct error when a pending product cannot be recovered', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(
			jsonResponse(
				{
					code: 'PGRST116',
					message: 'The result contains 0 rows',
				},
				406,
			),
		)

		const result = await persistFoodProduct(createSupabase(fetcher), 'user-1', submission, true)

		expect(result).toEqual({ ok: false, reason: 'pending-recovery' })
		expect(fetcher).toHaveBeenCalledTimes(1)
	})
})

describe('findFoodLogByIdempotencyKey', () => {
	it('reports whether the original log exists', async () => {
		const existingLogFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ id: 'log-1' }))
		const missingLogFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse([]))

		await expect(
			findFoodLogByIdempotencyKey(createSupabase(existingLogFetch), 'user-1', 'submission-1'),
		).resolves.toEqual({ ok: true, data: true })
		await expect(
			findFoodLogByIdempotencyKey(createSupabase(missingLogFetch), 'user-1', 'submission-1'),
		).resolves.toEqual({ ok: true, data: false })
	})

	it('reports lookup errors instead of assuming the log is missing', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ message: 'Unavailable' }, 500))

		await expect(findFoodLogByIdempotencyKey(createSupabase(fetcher), 'user-1', 'submission-1')).resolves.toEqual({
			ok: false,
			reason: 'lookup',
		})
	})
})

describe('insertActivityLog', () => {
	it('uses the idempotency key supplied by the logical submission', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 204 }))

		const result = await insertActivityLog(createSupabase(fetcher), 'user-1', {
			kind: 'walk',
			level: null,
			durationMinutes: null,
			measurement: { type: 'steps', value: 6200 },
			exercises: [],
			entryDate: '2026-12-01',
			recordedAt: '2026-12-01T10:00:00.000Z',
			idempotencyKey: 'activity-submission-1',
		})

		expect(result).toEqual({ ok: true, data: null })
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
			idempotency_key: 'activity-submission-1',
			level: null,
			details: {
				steps: 6200,
				distanceKm: null,
				durationMinutes: null,
			},
		})
	})

	it('stores a walking distance separately from steps', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 204 }))

		const result = await insertActivityLog(createSupabase(fetcher), 'user-1', {
			kind: 'walk',
			level: null,
			durationMinutes: 40,
			measurement: { type: 'distanceKm', value: 3.5 },
			exercises: [],
			entryDate: '2026-12-01',
			recordedAt: '2026-12-01T10:00:00.000Z',
			idempotencyKey: 'activity-distance-1',
		})

		expect(result).toEqual({ ok: true, data: null })
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
			details: {
				steps: null,
				distanceKm: 3.5,
				durationMinutes: 40,
			},
		})
	})

	it('stores optional exercise details for yoga', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 204 }))

		const result = await insertActivityLog(createSupabase(fetcher), 'user-1', {
			kind: 'yoga',
			level: 2,
			durationMinutes: 45,
			measurement: null,
			exercises: [
				{ name: 'Привітання сонцю', durationMinutes: 15 },
				{ name: 'Дихальна практика', durationMinutes: 10 },
			],
			entryDate: '2026-12-01',
			recordedAt: '2026-12-01T10:00:00.000Z',
			idempotencyKey: 'activity-yoga-1',
		})

		expect(result).toEqual({ ok: true, data: null })
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
			details: {
				exercises: [
					{ name: 'Привітання сонцю', durationMinutes: 15 },
					{ name: 'Дихальна практика', durationMinutes: 10 },
				],
			},
		})
	})
})
