import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '~/src/shared/api/database'
import { persistFoodProduct, type NewFoodEntry } from './dashboardMutations'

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
		const fetcher = vi.fn<typeof fetch>()
			.mockResolvedValueOnce(jsonResponse({
				code: 'PGRST116',
				message: 'The result contains 0 rows',
			}, 406))
			.mockResolvedValueOnce(jsonResponse(product))

		const result = await persistFoodProduct(
			createSupabase(fetcher),
			'user-1',
			submission,
			false,
		)

		expect(result).toEqual({
			ok: true,
			data: { product, recovered: true },
		})
		expect(fetcher).toHaveBeenCalledTimes(2)
	})

	it('reports a distinct error when a pending product cannot be recovered', async () => {
		const fetcher = vi.fn<typeof fetch>()
			.mockResolvedValueOnce(jsonResponse({
				code: 'PGRST116',
				message: 'The result contains 0 rows',
			}, 406))

		const result = await persistFoodProduct(
			createSupabase(fetcher),
			'user-1',
			submission,
			true,
		)

		expect(result).toEqual({ ok: false, reason: 'pending-recovery' })
		expect(fetcher).toHaveBeenCalledTimes(1)
	})
})
