import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '~/src/shared/api/database'
import { createUserExercise, listUserExercises } from './exerciseApi'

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

describe('listUserExercises', () => {
	it('loads only the requested user’s exercises', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse([]))

		await expect(listUserExercises(createSupabase(fetcher), 'user-1')).resolves.toEqual({ ok: true, data: [] })
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('user_id=eq.user-1')
	})
})

describe('createUserExercise', () => {
	it('trims and stores a user exercise with its group', async () => {
		const saved = {
			id: 'exercise-1',
			user_id: 'user-1',
			name: 'Підйом колін',
			group_key: 'core',
			name_key: 'підйом колін',
			created_at: '2026-12-02T00:00:00.000Z',
		}
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(saved, 201))

		await expect(
			createUserExercise(createSupabase(fetcher), 'user-1', { name: '  Підйом колін  ', group: 'core' }),
		).resolves.toEqual({ ok: true, data: saved })
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
			user_id: 'user-1',
			name: 'Підйом колін',
			group_key: 'core',
		})
	})

	it('reports a duplicate exercise name distinctly', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(
			jsonResponse({ code: '23505', message: 'duplicate key value violates unique constraint' }, 409),
		)

		await expect(
			createUserExercise(createSupabase(fetcher), 'user-1', { name: 'Планка', group: 'core' }),
		).resolves.toEqual({ ok: false, reason: 'duplicate' })
	})
})
