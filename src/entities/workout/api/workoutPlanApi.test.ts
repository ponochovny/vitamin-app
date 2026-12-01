import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '~/src/shared/api/database'
import { createWorkoutPlan, listWorkoutPlans, updateWorkoutPlan } from './workoutPlanApi'
import type { WorkoutPlanExercise } from '../model'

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

const exercises: WorkoutPlanExercise[] = [
	{
		id: 'item-1',
		catalogId: 'barbell-squat',
		name: 'Присідання зі штангою',
		group: 'legs_glutes',
		targetSets: 3,
		targetReps: 8,
		targetWeightKg: 50,
	},
	{
		id: 'item-2',
		catalogId: 'plank',
		name: 'Планка',
		group: 'core',
		targetSets: null,
		targetReps: null,
		targetWeightKg: null,
	},
]

const savedPlan = {
	id: 'plan-1',
	user_id: 'user-1',
	name: 'Силове тренування',
	exercises,
	created_at: '2026-12-02T00:00:00.000Z',
}

describe('listWorkoutPlans', () => {
	it('loads plans only for the requested user and validates exercises', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse([savedPlan]))

		await expect(listWorkoutPlans(createSupabase(fetcher), 'user-1')).resolves.toEqual({
			ok: true,
			data: [savedPlan],
		})
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('user_id=eq.user-1')
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('order=created_at.desc')
	})

	it('reports malformed exercise data rather than rendering it', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(
			jsonResponse([{ ...savedPlan, exercises: [{ ...exercises[0], targetSets: 0 }] }]),
		)

		await expect(listWorkoutPlans(createSupabase(fetcher), 'user-1')).resolves.toEqual({
			ok: false,
			reason: 'invalid-data',
		})
	})
})

describe('createWorkoutPlan', () => {
	it('trims the plan name and stores the ordered exercise targets', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(savedPlan, 201))

		await expect(
			createWorkoutPlan(createSupabase(fetcher), 'user-1', {
				name: '  Силове тренування  ',
				exercises,
			}),
		).resolves.toEqual({ ok: true, data: savedPlan })
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
			user_id: 'user-1',
			name: 'Силове тренування',
			exercises,
		})
	})

	it('rejects empty plans before sending a request', async () => {
		const fetcher = vi.fn<typeof fetch>()

		await expect(
			createWorkoutPlan(createSupabase(fetcher), 'user-1', { name: 'План', exercises: [] }),
		).resolves.toEqual({ ok: false, reason: 'invalid-input' })
		expect(fetcher).not.toHaveBeenCalled()
	})
})

describe('updateWorkoutPlan', () => {
	it('updates a plan scoped to its owner and id', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(savedPlan))

		await expect(
			updateWorkoutPlan(createSupabase(fetcher), 'user-1', 'plan-1', {
				name: savedPlan.name,
				exercises,
			}),
		).resolves.toEqual({ ok: true, data: savedPlan })
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('id=eq.plan-1')
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('user_id=eq.user-1')
		expect(fetcher.mock.calls[0]?.[1]?.method).toBe('PATCH')
	})
})
