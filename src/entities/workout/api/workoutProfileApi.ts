import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~/src/shared/api/database'

export interface WorkoutProfileSettings {
	bodyWeightKg: number | null
}

export type WorkoutProfileApiResult<T> =
	| { ok: true; data: T }
	| { ok: false; reason: 'load' | 'save' | 'invalid-data' | 'invalid-input' }

function parseBodyWeight(value: unknown): number | null | undefined {
	if (value === null) return null
	return typeof value === 'number' && Number.isFinite(value) && value >= 20 && value <= 400
		? value
		: undefined
}

export async function getWorkoutProfileSettings(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<WorkoutProfileApiResult<WorkoutProfileSettings>> {
	const { data, error } = await supabase.from('profiles').select('body_weight_kg').eq('id', userId).maybeSingle()
	if (error) return { ok: false, reason: 'load' }
	if (!data) return { ok: true, data: { bodyWeightKg: null } }
	const bodyWeightKg = parseBodyWeight(data.body_weight_kg)
	if (bodyWeightKg === undefined) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: { bodyWeightKg } }
}

export async function saveWorkoutProfileSettings(
	supabase: SupabaseClient<Database>,
	userId: string,
	settings: WorkoutProfileSettings,
): Promise<WorkoutProfileApiResult<WorkoutProfileSettings>> {
	if (settings.bodyWeightKg !== null && parseBodyWeight(settings.bodyWeightKg) === undefined) {
		return { ok: false, reason: 'invalid-input' }
	}

	const { data, error } = await supabase
		.from('profiles')
		.upsert({ id: userId, body_weight_kg: settings.bodyWeightKg })
		.select('body_weight_kg')
		.single()
	if (error) return { ok: false, reason: 'save' }
	const bodyWeightKg = parseBodyWeight(data.body_weight_kg)
	if (bodyWeightKg === undefined) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: { bodyWeightKg } }
}
