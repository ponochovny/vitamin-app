import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '~/src/shared/api/database'
import {
	parseWorkoutSessionExercises,
	parseWorkoutSessionSet,
	type WorkoutSessionDraft,
	type WorkoutSessionExercise,
	type WorkoutSessionSet,
	type WorkoutSessionSetDraft,
} from '../sessionModel'
import {
	parseWorkoutCalorieEstimate,
	type WorkoutCalorieEstimate,
	type WorkoutIntensity,
} from '../calories'

type WorkoutSessionRow = Database['public']['Tables']['workout_sessions']['Row']

export interface WorkoutSession extends Omit<WorkoutSessionRow, 'exercises' | 'intensity'> {
	exercises: WorkoutSessionExercise[]
	intensity: WorkoutIntensity | null
}

export type WorkoutSessionApiResult<T, Reason extends string> =
	| { ok: true; data: T }
	| { ok: false; reason: Reason }

const sessionSelect =
	'id, user_id, name, exercises, status, started_at, completed_at, duration_minutes, body_weight_kg, intensity, estimated_calories, created_at, updated_at'
const setSelect =
	'id, user_id, session_id, exercise_id, exercise_name, set_number, reps, weight_kg, completed_at'
const completedSessionsPageSize = 1000
const workoutSetSessionBatchSize = 100
const workoutSetPageSize = 1000

function isValidName(name: string): boolean {
	const trimmedName = name.trim()
	return trimmedName.length > 0 && trimmedName.length <= 80
}

function serializeExercises(exercises: WorkoutSessionExercise[]): Json[] {
	return exercises.map((exercise) => ({
		id: exercise.id,
		catalogId: exercise.catalogId,
		name: exercise.name,
		group: exercise.group,
		targetSets: exercise.targetSets,
		targetReps: exercise.targetReps,
		targetWeightKg: exercise.targetWeightKg,
		status: exercise.status,
		calorieEstimate: exercise.calorieEstimate
			? {
					durationMinutes: exercise.calorieEstimate.durationMinutes,
					bodyWeightKg: exercise.calorieEstimate.bodyWeightKg,
					intensity: exercise.calorieEstimate.intensity,
					calories: exercise.calorieEstimate.calories,
				}
			: null,
	}))
}

function validateSession(row: WorkoutSessionRow): WorkoutSession | null {
	const exercises = parseWorkoutSessionExercises(row.exercises)
	const hasCalorieEstimate = [
		row.duration_minutes,
		row.body_weight_kg,
		row.intensity,
		row.estimated_calories,
	].some((value) => value !== null)
	const calorieEstimate = hasCalorieEstimate
		? parseWorkoutCalorieEstimate({
				durationMinutes: row.duration_minutes,
				bodyWeightKg: row.body_weight_kg,
				intensity: row.intensity,
				calories: row.estimated_calories,
			})
		: null
	if (
		!isValidName(row.name) ||
		(row.status !== 'active' && row.status !== 'completed') ||
		(row.status === 'active' && row.completed_at !== null) ||
		(row.status === 'completed' && row.completed_at === null) ||
		(hasCalorieEstimate && !calorieEstimate) ||
		!exercises
	) {
		return null
	}
	return {
		...row,
		name: row.name.trim(),
		exercises,
		intensity: calorieEstimate?.intensity ?? null,
	}
}

function validateSets(rows: unknown[]): WorkoutSessionSet[] | null {
	const sets: WorkoutSessionSet[] = []
	for (const row of rows) {
		const set = parseWorkoutSessionSet(row)
		if (!set) return null
		sets.push(set)
	}
	return sets
}

export async function listActiveWorkoutSessions(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<WorkoutSessionApiResult<WorkoutSession[], 'load' | 'invalid-data'>> {
	const { data, error } = await supabase
		.from('workout_sessions')
		.select(sessionSelect)
		.eq('user_id', userId)
		.eq('status', 'active')
		.order('started_at', { ascending: false })
	if (error) return { ok: false, reason: 'load' }

	const sessions: WorkoutSession[] = []
	for (const row of data ?? []) {
		const session = validateSession(row)
		if (!session) return { ok: false, reason: 'invalid-data' }
		sessions.push(session)
	}
	return { ok: true, data: sessions }
}

export async function deleteActiveWorkoutSession(
	supabase: SupabaseClient<Database>,
	userId: string,
	sessionId: string,
): Promise<WorkoutSessionApiResult<void, 'delete' | 'not-found'>> {
	const { data, error } = await supabase
		.from('workout_sessions')
		.delete()
		.eq('id', sessionId)
		.eq('user_id', userId)
		.eq('status', 'active')
		.select('id')
		.maybeSingle()
	if (error) return { ok: false, reason: 'delete' }
	if (!data) return { ok: false, reason: 'not-found' }
	return { ok: true, data: undefined }
}

export async function listCompletedWorkoutSessions(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<WorkoutSessionApiResult<WorkoutSession[], 'load' | 'invalid-data'>> {
	const sessions: WorkoutSession[] = []
	let offset = 0
	while (true) {
		const { data, error } = await supabase
			.from('workout_sessions')
			.select(sessionSelect)
			.eq('user_id', userId)
			.eq('status', 'completed')
			.order('completed_at', { ascending: false })
			.order('id', { ascending: true })
			.range(offset, offset + completedSessionsPageSize - 1)
		if (error) return { ok: false, reason: 'load' }

		for (const row of data ?? []) {
			const session = validateSession(row)
			if (!session) return { ok: false, reason: 'invalid-data' }
			sessions.push(session)
		}
		if ((data?.length ?? 0) < completedSessionsPageSize) break
		offset += completedSessionsPageSize
	}
	return { ok: true, data: sessions }
}

export async function getWorkoutSession(
	supabase: SupabaseClient<Database>,
	userId: string,
	sessionId: string,
): Promise<WorkoutSessionApiResult<WorkoutSession, 'load' | 'not-found' | 'invalid-data'>> {
	const { data, error } = await supabase
		.from('workout_sessions')
		.select(sessionSelect)
		.eq('id', sessionId)
		.eq('user_id', userId)
		.maybeSingle()
	if (error) return { ok: false, reason: 'load' }
	if (!data) return { ok: false, reason: 'not-found' }
	const session = validateSession(data)
	if (!session) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: session }
}

export async function listWorkoutSessionSets(
	supabase: SupabaseClient<Database>,
	userId: string,
	sessionId: string,
): Promise<WorkoutSessionApiResult<WorkoutSessionSet[], 'load' | 'invalid-data'>> {
	const { data, error } = await supabase
		.from('workout_session_sets')
		.select(setSelect)
		.eq('user_id', userId)
		.eq('session_id', sessionId)
		.order('completed_at', { ascending: true })
		.order('set_number', { ascending: true })
	if (error) return { ok: false, reason: 'load' }
	const sets = validateSets(data ?? [])
	if (!sets) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: sets }
}

export async function listWorkoutSessionSetsForSessions(
	supabase: SupabaseClient<Database>,
	userId: string,
	sessionIds: readonly string[],
): Promise<WorkoutSessionApiResult<WorkoutSessionSet[], 'load' | 'invalid-data'>> {
	const uniqueSessionIds = [...new Set(sessionIds)]
	if (!uniqueSessionIds.length) return { ok: true, data: [] }

	const sets: WorkoutSessionSet[] = []
	for (let batchOffset = 0; batchOffset < uniqueSessionIds.length; batchOffset += workoutSetSessionBatchSize) {
		const sessionIdBatch = uniqueSessionIds.slice(batchOffset, batchOffset + workoutSetSessionBatchSize)
		let pageOffset = 0
		while (true) {
			const { data, error } = await supabase
				.from('workout_session_sets')
				.select(setSelect)
				.eq('user_id', userId)
				.in('session_id', sessionIdBatch)
				.order('completed_at', { ascending: true })
				.order('set_number', { ascending: true })
				.range(pageOffset, pageOffset + workoutSetPageSize - 1)
			if (error) return { ok: false, reason: 'load' }

			const pageSets = validateSets(data ?? [])
			if (!pageSets) return { ok: false, reason: 'invalid-data' }
			sets.push(...pageSets)
			if (pageSets.length < workoutSetPageSize) break
			pageOffset += workoutSetPageSize
		}
	}

	return {
		ok: true,
		data: sets.sort(
			(left, right) =>
				left.completed_at.localeCompare(right.completed_at) ||
				left.session_id.localeCompare(right.session_id) ||
				left.set_number - right.set_number,
		),
	}
}

export async function startWorkoutSession(
	supabase: SupabaseClient<Database>,
	userId: string,
	input: WorkoutSessionDraft,
): Promise<WorkoutSessionApiResult<WorkoutSession, 'save' | 'invalid-data' | 'invalid-input'>> {
	const exercises = parseWorkoutSessionExercises(input.exercises)
	if (
		!isValidName(input.name) ||
		!exercises ||
		exercises.some((exercise) => exercise.status !== 'pending')
	) {
		return { ok: false, reason: 'invalid-input' }
	}

	const { data, error } = await supabase
		.from('workout_sessions')
		.insert({
			user_id: userId,
			name: input.name.trim(),
			exercises: serializeExercises(exercises),
		})
		.select(sessionSelect)
		.single()
	if (error) return { ok: false, reason: 'save' }
	const session = validateSession(data)
	if (!session) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: session }
}

export async function updateWorkoutSessionExercises(
	supabase: SupabaseClient<Database>,
	userId: string,
	sessionId: string,
	exercises: WorkoutSessionExercise[],
): Promise<WorkoutSessionApiResult<WorkoutSession, 'save' | 'invalid-data' | 'invalid-input'>> {
	const validExercises = parseWorkoutSessionExercises(exercises)
	if (!validExercises) return { ok: false, reason: 'invalid-input' }

	const { data, error } = await supabase
		.from('workout_sessions')
		.update({
			exercises: serializeExercises(validExercises),
			updated_at: new Date().toISOString(),
		})
		.eq('id', sessionId)
		.eq('user_id', userId)
		.eq('status', 'active')
		.select(sessionSelect)
		.single()
	if (error) return { ok: false, reason: 'save' }
	const session = validateSession(data)
	if (!session) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: session }
}

export async function saveWorkoutSessionSet(
	supabase: SupabaseClient<Database>,
	userId: string,
	sessionId: string,
	input: WorkoutSessionSetDraft,
): Promise<WorkoutSessionApiResult<WorkoutSessionSet, 'save' | 'invalid-data' | 'invalid-input'>> {
	if (
		!input.exerciseId.trim() ||
		!isValidName(input.exerciseName) ||
		!Number.isSafeInteger(input.setNumber) ||
		input.setNumber < 1 ||
		!Number.isSafeInteger(input.reps) ||
		input.reps < 1 ||
		(input.weightKg !== null && (!Number.isFinite(input.weightKg) || input.weightKg < 0))
	) {
		return { ok: false, reason: 'invalid-input' }
	}

	const { data, error } = await supabase
		.from('workout_session_sets')
		.upsert(
			{
				user_id: userId,
				session_id: sessionId,
				exercise_id: input.exerciseId,
				exercise_name: input.exerciseName.trim(),
				set_number: input.setNumber,
				reps: input.reps,
				weight_kg: input.weightKg,
			},
			{ onConflict: 'session_id,exercise_id,set_number' },
		)
		.select(setSelect)
		.single()
	if (error) return { ok: false, reason: 'save' }
	const set = parseWorkoutSessionSet(data)
	if (!set) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: set }
}

export async function completeWorkoutSession(
	supabase: SupabaseClient<Database>,
	userId: string,
	session: WorkoutSession,
	calorieEstimate: WorkoutCalorieEstimate | null = null,
): Promise<WorkoutSessionApiResult<WorkoutSession, 'save' | 'invalid-input' | 'invalid-data'>> {
	if (calorieEstimate && !parseWorkoutCalorieEstimate(calorieEstimate)) {
		return { ok: false, reason: 'invalid-input' }
	}

	const { data: currentData, error: loadError } = await supabase
		.from('workout_sessions')
		.select(sessionSelect)
		.eq('id', session.id)
		.eq('user_id', userId)
		.eq('status', 'active')
		.single()
	if (loadError) return { ok: false, reason: 'save' }
	const currentSession = validateSession(currentData)
	if (!currentSession) return { ok: false, reason: 'invalid-data' }
	if (currentSession.exercises.some((exercise) => exercise.status === 'pending')) {
		return { ok: false, reason: 'invalid-input' }
	}

	const completedAt = new Date().toISOString()
	const { data, error } = await supabase
		.from('workout_sessions')
		.update({
			status: 'completed',
			completed_at: completedAt,
			duration_minutes: calorieEstimate?.durationMinutes ?? null,
			body_weight_kg: calorieEstimate?.bodyWeightKg ?? null,
			intensity: calorieEstimate?.intensity ?? null,
			estimated_calories: calorieEstimate?.calories ?? null,
			updated_at: completedAt,
		})
		.eq('id', session.id)
		.eq('user_id', userId)
		.eq('status', 'active')
		.eq('updated_at', currentSession.updated_at)
		.select(sessionSelect)
		.single()
	if (error) return { ok: false, reason: 'save' }
	const completedSession = validateSession(data)
	if (!completedSession) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: completedSession }
}
