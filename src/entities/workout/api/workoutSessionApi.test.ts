import { createClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '~/src/shared/api/database'
import {
	completeWorkoutSession,
	deleteActiveWorkoutSession,
	listActiveWorkoutSessions,
	listCompletedWorkoutSessions,
	saveWorkoutSessionSet,
	startWorkoutSession,
} from './workoutSessionApi'
import type { WorkoutSession } from './workoutSessionApi'
import type { WorkoutSessionExercise, WorkoutSessionSetDraft } from '../sessionModel'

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

const exercise: WorkoutSessionExercise = {
	id: 'item-1',
	catalogId: 'barbell-squat',
	name: 'Присідання зі штангою',
	group: 'legs_glutes',
	targetSets: 3,
	targetReps: 8,
	targetWeightKg: 50,
	status: 'pending',
}

const activeSession: WorkoutSession = {
	id: 'session-1',
	user_id: 'user-1',
	name: 'Силове тренування',
	exercises: [exercise],
	status: 'active',
	started_at: '2026-12-02T10:00:00.000Z',
	completed_at: null,
	created_at: '2026-12-02T10:00:00.000Z',
	updated_at: '2026-12-02T10:00:00.000Z',
}

const setDraft: WorkoutSessionSetDraft = {
	exerciseId: 'item-1',
	exerciseName: 'Присідання зі штангою',
	setNumber: 1,
	reps: 8,
	weightKg: 50,
}

describe('listActiveWorkoutSessions', () => {
	it('loads only active sessions for the requested owner', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse([activeSession]))

		await expect(listActiveWorkoutSessions(createSupabase(fetcher), 'user-1')).resolves.toEqual({
			ok: true,
			data: [activeSession],
		})
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('user_id=eq.user-1')
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('status=eq.active')
	})
})

describe('deleteActiveWorkoutSession', () => {
	it('deletes only the selected active session owned by the user', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ id: 'session-1' }))

		await expect(deleteActiveWorkoutSession(createSupabase(fetcher), 'user-1', 'session-1')).resolves.toEqual({
			ok: true,
			data: undefined,
		})
		const requestUrl = new URL(String(fetcher.mock.calls[0]?.[0]))
		expect(fetcher.mock.calls[0]?.[1]?.method).toBe('DELETE')
		expect(requestUrl.searchParams.get('id')).toBe('eq.session-1')
		expect(requestUrl.searchParams.get('user_id')).toBe('eq.user-1')
		expect(requestUrl.searchParams.get('status')).toBe('eq.active')
	})

	it('reports when no matching active session exists', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(null))

		await expect(deleteActiveWorkoutSession(createSupabase(fetcher), 'user-1', 'session-1')).resolves.toEqual({
			ok: false,
			reason: 'not-found',
		})
	})
})

describe('listCompletedWorkoutSessions', () => {
	it('loads completed sessions for the requested owner ordered by completion time', async () => {
		const completedSession = {
			...activeSession,
			status: 'completed',
			completed_at: '2026-12-02T10:30:00.000Z',
			exercises: [
				{
					...exercise,
					status: 'completed',
					calorieEstimate: {
						durationMinutes: 10,
						bodyWeightKg: 70,
						intensity: 'moderate',
						calories: 61,
					},
				},
			],
		}
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse([completedSession]))

		await expect(listCompletedWorkoutSessions(createSupabase(fetcher), 'user-1')).resolves.toMatchObject({
			ok: true,
			data: [{ id: 'session-1', status: 'completed' }],
		})
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('user_id=eq.user-1')
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('status=eq.completed')
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('order=completed_at.desc')
	})
})

describe('startWorkoutSession', () => {
	it('stores the plan snapshot as a new active session', async () => {
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(activeSession, 201))

		await expect(
			startWorkoutSession(createSupabase(fetcher), 'user-1', {
				name: ' Силове тренування ',
				exercises: [exercise],
			}),
		).resolves.toEqual({ ok: true, data: activeSession })
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({
			user_id: 'user-1',
			name: 'Силове тренування',
			exercises: [exercise],
		})
	})
})

describe('saveWorkoutSessionSet', () => {
	it('upserts each confirmed set by its session, exercise, and set number', async () => {
		const savedSet = {
			id: 'set-1',
			user_id: 'user-1',
			session_id: 'session-1',
			exercise_id: 'item-1',
			exercise_name: 'Присідання зі штангою',
			set_number: 1,
			reps: 8,
			weight_kg: 50,
			completed_at: '2026-12-02T10:01:00.000Z',
		}
		const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(savedSet))

		await expect(
			saveWorkoutSessionSet(createSupabase(fetcher), 'user-1', 'session-1', setDraft),
		).resolves.toEqual({ ok: true, data: savedSet })
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('on_conflict=session_id%2Cexercise_id%2Cset_number')
		expect(fetcher.mock.calls[0]?.[1]?.method).toBe('POST')
		const preferHeader = new Headers(fetcher.mock.calls[0]?.[1]?.headers).get('Prefer') ?? ''
		expect(preferHeader).toContain('resolution=merge-duplicates')
		expect(preferHeader).toContain('return=representation')
	})

	it('rejects invalid set values before making a request', async () => {
		const fetcher = vi.fn<typeof fetch>()

		await expect(
			saveWorkoutSessionSet(createSupabase(fetcher), 'user-1', 'session-1', {
				...setDraft,
				reps: 0,
			}),
		).resolves.toEqual({ ok: false, reason: 'invalid-input' })
		expect(fetcher).not.toHaveBeenCalled()
	})
})

describe('completeWorkoutSession', () => {
	it('does not complete a session while any exercise is pending', async () => {
		const fetcher = vi.fn<typeof fetch>()

		await expect(
			completeWorkoutSession(createSupabase(fetcher), 'user-1', activeSession),
		).resolves.toEqual({ ok: false, reason: 'invalid-input' })
		expect(fetcher).not.toHaveBeenCalled()
	})
})
