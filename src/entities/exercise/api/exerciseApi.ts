import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~/src/shared/api/database'
import { EXERCISE_GROUPS, type ExerciseGroup } from '../catalog'

type UserExerciseRow = Database['public']['Tables']['user_exercises']['Row']
export type UserExercise = Omit<UserExerciseRow, 'group_key'> & { group_key: ExerciseGroup }
export type ExerciseApiResult<T, Reason extends string> =
	| { ok: true; data: T }
	| { ok: false; reason: Reason }

export function mergeUserExercises(
	loaded: readonly UserExercise[],
	current: readonly UserExercise[],
): UserExercise[] {
	const byId = new Map<string, UserExercise>()
	for (const exercise of loaded) byId.set(exercise.id, exercise)
	for (const exercise of current) byId.set(exercise.id, exercise)
	return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'uk'))
}

function validateUserExercise(row: UserExerciseRow): UserExercise | null {
	const group = EXERCISE_GROUPS.find((option) => option.id === row.group_key)
	return group ? { ...row, group_key: group.id } : null
}

export async function listUserExercises(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<ExerciseApiResult<UserExercise[], 'load' | 'invalid-data'>> {
	const { data, error } = await supabase
		.from('user_exercises')
		.select('id, user_id, name, group_key, name_key, created_at')
		.eq('user_id', userId)
		.order('name')
	if (error) return { ok: false, reason: 'load' }
	const exercises: UserExercise[] = []
	for (const row of data ?? []) {
		const exercise = validateUserExercise(row)
		if (!exercise) return { ok: false, reason: 'invalid-data' }
		exercises.push(exercise)
	}
	return { ok: true, data: exercises }
}

export async function createUserExercise(
	supabase: SupabaseClient<Database>,
	userId: string,
	input: { name: string; group: ExerciseGroup },
): Promise<ExerciseApiResult<UserExercise, 'duplicate' | 'save' | 'invalid-data'>> {
	const { data, error } = await supabase
		.from('user_exercises')
		.insert({
			user_id: userId,
			name: input.name.trim(),
			group_key: input.group,
		})
		.select('id, user_id, name, group_key, name_key, created_at')
		.single()
	if (error) return { ok: false, reason: error.code === '23505' ? 'duplicate' : 'save' }
	const exercise = validateUserExercise(data)
	if (!exercise) return { ok: false, reason: 'invalid-data' }
	return { ok: true, data: exercise }
}
