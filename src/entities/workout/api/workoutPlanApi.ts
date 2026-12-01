import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '~/src/shared/api/database'
import {
	parseWorkoutPlanExercises,
	type WorkoutPlanDraft,
	type WorkoutPlanExercise,
} from '../model'

type WorkoutPlanRow = Database['public']['Tables']['workout_templates']['Row']

export interface WorkoutPlan extends Omit<WorkoutPlanRow, 'exercises'> {
	exercises: WorkoutPlanExercise[]
}

export type WorkoutPlanApiResult<T, Reason extends string> =
	| { ok: true; data: T }
	| { ok: false; reason: Reason }

function isValidPlanName(name: string): boolean {
	const trimmedName = name.trim()
	return trimmedName.length > 0 && trimmedName.length <= 80
}

function validateWorkoutPlan(row: WorkoutPlanRow): WorkoutPlan | null {
	const exercises = parseWorkoutPlanExercises(row.exercises)
	if (!isValidPlanName(row.name) || !exercises) return null
	return { ...row, name: row.name.trim(), exercises }
}

function serializeWorkoutPlanExercises(exercises: WorkoutPlanExercise[]): Json[] {
	return exercises.map((exercise) => ({
		id: exercise.id,
		catalogId: exercise.catalogId,
		name: exercise.name,
		group: exercise.group,
		targetSets: exercise.targetSets,
		targetReps: exercise.targetReps,
		targetWeightKg: exercise.targetWeightKg,
	}))
}

export async function listWorkoutPlans(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<WorkoutPlanApiResult<WorkoutPlan[], 'load' | 'invalid-data'>> {
	const { data, error } = await supabase
		.from('workout_templates')
		.select('id, user_id, name, exercises, created_at')
		.eq('user_id', userId)
		.order('created_at', { ascending: false })
	if (error) return { ok: false, reason: 'load' }

	const plans: WorkoutPlan[] = []
	for (const row of data ?? []) {
		const plan = validateWorkoutPlan(row)
		if (!plan) return { ok: false, reason: 'invalid-data' }
		plans.push(plan)
	}
	return { ok: true, data: plans }
}

export async function createWorkoutPlan(
	supabase: SupabaseClient<Database>,
	userId: string,
	input: WorkoutPlanDraft,
): Promise<WorkoutPlanApiResult<WorkoutPlan, 'save' | 'invalid-data' | 'invalid-input'>> {
	const name = input.name.trim()
	const exercises = parseWorkoutPlanExercises(input.exercises)
	if (!isValidPlanName(name) || !exercises) return { ok: false, reason: 'invalid-input' }

	const { data, error } = await supabase
		.from('workout_templates')
		.insert({ user_id: userId, name, exercises: serializeWorkoutPlanExercises(exercises) })
		.select('id, user_id, name, exercises, created_at')
		.single()
	if (error) return { ok: false, reason: 'save' }
	const plan = validateWorkoutPlan(data)
	if (!plan) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: plan }
}

export async function updateWorkoutPlan(
	supabase: SupabaseClient<Database>,
	userId: string,
	planId: string,
	input: WorkoutPlanDraft,
): Promise<WorkoutPlanApiResult<WorkoutPlan, 'save' | 'invalid-data' | 'invalid-input'>> {
	const name = input.name.trim()
	const exercises = parseWorkoutPlanExercises(input.exercises)
	if (!isValidPlanName(name) || !exercises) return { ok: false, reason: 'invalid-input' }

	const { data, error } = await supabase
		.from('workout_templates')
		.update({ name, exercises: serializeWorkoutPlanExercises(exercises) })
		.eq('id', planId)
		.eq('user_id', userId)
		.select('id, user_id, name, exercises, created_at')
		.single()
	if (error) return { ok: false, reason: 'save' }
	const plan = validateWorkoutPlan(data)
	if (!plan) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: plan }
}
