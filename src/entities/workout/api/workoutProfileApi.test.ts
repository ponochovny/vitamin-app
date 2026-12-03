import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '~/src/shared/api/database'
import { getWorkoutProfileSettings, saveWorkoutProfileSettings } from './workoutProfileApi'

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

describe('getWorkoutProfileSettings', () => {
	it('loads the owner’s optional body weight', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ body_weight_kg: 72.5 }))

		await expect(getWorkoutProfileSettings(createSupabase(fetcher), 'user-1')).resolves.toEqual({
			ok: true,
			data: { bodyWeightKg: 72.5 },
		})
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('id=eq.user-1')
	})

	it('accepts a profile without a saved body weight', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(null))

		await expect(getWorkoutProfileSettings(createSupabase(fetcher), 'user-1')).resolves.toEqual({
			ok: true,
			data: { bodyWeightKg: null },
		})
	})

	it('reports out-of-range stored values instead of using them', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ body_weight_kg: 500 }))

		await expect(getWorkoutProfileSettings(createSupabase(fetcher), 'user-1')).resolves.toEqual({
			ok: false,
			reason: 'invalid-data',
		})
	})
})

describe('saveWorkoutProfileSettings', () => {
	it('saves a body weight for the requested profile', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ body_weight_kg: 72.5 }))

		await expect(
			saveWorkoutProfileSettings(createSupabase(fetcher), 'user-1', { bodyWeightKg: 72.5 }),
		).resolves.toEqual({ ok: true, data: { bodyWeightKg: 72.5 } })
		expect(fetcher.mock.calls[0]?.[1]?.method).toBe('POST')
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
			id: 'user-1',
			body_weight_kg: 72.5,
		})
	})

	it('rejects invalid values without writing', async () => {
		const fetcher = vi.fn<typeof fetch>()

		await expect(
			saveWorkoutProfileSettings(createSupabase(fetcher), 'user-1', { bodyWeightKg: 19 }),
		).resolves.toEqual({ ok: false, reason: 'invalid-input' })
		expect(fetcher).not.toHaveBeenCalled()
	})

	it('allows clearing the optional body weight', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ body_weight_kg: null }))

		await expect(
			saveWorkoutProfileSettings(createSupabase(fetcher), 'user-1', { bodyWeightKg: null }),
		).resolves.toEqual({ ok: true, data: { bodyWeightKg: null } })
	})
})
