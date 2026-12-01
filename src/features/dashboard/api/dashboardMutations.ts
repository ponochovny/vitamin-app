import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '~/src/shared/api/database'
import type { FoodProductDraft, FoodNutrition } from '../diary'
import { serializeTargets, type DashboardProduct } from './dashboardData'
import type { ProductIrritant } from '~/src/entities/product/irritant'
import type { DrinkKind, DrinkTypeProfile } from '../drinkType'
import type { MoodPeriodKey } from '../moodPeriods'
import type { DailyTargets, TargetPreset } from '../targets'
import { scaleNutrition } from '../targets'
import type { ActivitySubmission } from '../activity'

export interface NewFoodEntry extends FoodProductDraft {
	quantity: number
	idempotencyKey: string
}

export interface SavedProductRow {
	id: string
	name: string
	quantity: number
	package_size: number | null
	package_unit: string | null
	chars: unknown
	composition: string[] | null
	idempotency_key: string | null
}

export type MutationResult<T, Reason extends string> = { ok: true; data: T } | { ok: false; reason: Reason }

function success<T>(data: T): MutationResult<T, never> {
	return { ok: true, data }
}

function failure<Reason extends string>(reason: Reason): MutationResult<never, Reason> {
	return { ok: false, reason }
}

async function findProductByIdempotencyKey(supabase: SupabaseClient<Database>, userId: string, idempotencyKey: string) {
	return supabase
		.from('products')
		.select('id, name, quantity, package_size, package_unit, chars, composition, idempotency_key')
		.eq('user_id', userId)
		.eq('idempotency_key', idempotencyKey)
		.maybeSingle()
}

export async function persistFoodProduct(
	supabase: SupabaseClient<Database>,
	userId: string,
	submission: NewFoodEntry,
	recoverPendingProduct: boolean,
): Promise<MutationResult<{ product: SavedProductRow; recovered: boolean }, 'pending-recovery' | 'product-save'>> {
	let product: SavedProductRow
	let recovered = recoverPendingProduct

	if (recoverPendingProduct) {
		const result = await findProductByIdempotencyKey(supabase, userId, submission.idempotencyKey)
		if (result.error || !result.data) return failure('pending-recovery')
		product = result.data
	} else {
		const nutrition = submission.nutrition ?? {
			calories: 0,
			proteins: 0,
			fats: 0,
			carbs: 0,
		}
		const { data, error } = await supabase
			.from('products')
			.upsert(
				{
					user_id: userId,
					name: submission.name.trim(),
					quantity: submission.referenceQuantity,
					package_size: submission.packageSize ?? null,
					package_unit: submission.packageUnit ?? null,
					chars: {
						...nutrition,
						unit: submission.unit,
						nutritionKnown: submission.nutrition !== null,
					},
					composition: submission.composition,
					idempotency_key: submission.idempotencyKey,
				},
				{ onConflict: 'idempotency_key', ignoreDuplicates: true },
			)
			.select('id, name, quantity, package_size, package_unit, chars, composition, idempotency_key')
			.single()

		if (error || !data) {
			const result = await findProductByIdempotencyKey(supabase, userId, submission.idempotencyKey)
			if (result.error || !result.data) return failure('product-save')
			product = result.data
			recovered = true
		} else {
			product = data
		}
	}

	return success({ product, recovered })
}

export async function insertFoodLog(
	supabase: SupabaseClient<Database>,
	userId: string,
	product: DashboardProduct,
	quantity: number,
	date: string,
): Promise<MutationResult<null, 'save'>> {
	const values = scaleNutrition(product.chars, quantity, product.quantity)
	const vitamins = Object.fromEntries(
		Object.entries(product.chars.vitamins ?? {}).map(([name, value]) => [
			name,
			(Number(value) * quantity) / product.quantity,
		]),
	)
	const { error } = await supabase.from('logs').insert({
		user_id: userId,
		product_id: product.id,
		date,
		quantity,
		calories: values.calories,
		proteins: values.proteins,
		fats: values.fats,
		carbs: values.carbs,
		vitamins,
		idempotency_key: globalThis.crypto?.randomUUID?.() ?? `${userId}-${Date.now()}`,
	})
	return error ? failure('save') : success(null)
}

export async function upsertFoodLog(
	supabase: SupabaseClient<Database>,
	userId: string,
	productId: string,
	submission: NewFoodEntry,
	date: string,
): Promise<MutationResult<null, 'save'>> {
	const values: FoodNutrition = submission.nutrition
		? scaleNutrition(submission.nutrition, submission.quantity, submission.referenceQuantity)
		: { calories: 0, proteins: 0, fats: 0, carbs: 0 }
	const { error } = await supabase.from('logs').upsert(
		{
			user_id: userId,
			product_id: productId,
			date,
			quantity: submission.quantity,
			calories: values.calories,
			proteins: values.proteins,
			fats: values.fats,
			carbs: values.carbs,
			vitamins: {},
			idempotency_key: submission.idempotencyKey,
		},
		{ onConflict: 'idempotency_key' },
	)
	return error ? failure('save') : success(null)
}

export async function findFoodLogByIdempotencyKey(
	supabase: SupabaseClient<Database>,
	userId: string,
	idempotencyKey: string,
): Promise<MutationResult<boolean, 'lookup'>> {
	const { data, error } = await supabase
		.from('logs')
		.select('id')
		.eq('user_id', userId)
		.eq('idempotency_key', idempotencyKey)
		.maybeSingle()
	if (error) return failure('lookup')
	return success(data !== null)
}

export async function persistDrinkType(
	supabase: SupabaseClient<Database>,
	userId: string,
	input: {
		id: string | null
		kind: Exclude<DrinkKind, 'water'>
		name: string
		irritant: ProductIrritant | null
	},
): Promise<MutationResult<DrinkTypeProfile, 'update' | 'insert'>> {
	const values = {
		irritant_ingredient: input.irritant?.ingredient ?? null,
		irritant_reason: input.irritant?.reason ?? null,
	}
	const request = input.id
		? supabase
				.from('user_drink_types')
				.update(values)
				.eq('id', input.id)
				.eq('user_id', userId)
				.select('id, kind, name, irritant_ingredient, irritant_reason')
				.maybeSingle()
		: supabase
				.from('user_drink_types')
				.insert({
					user_id: userId,
					kind: input.kind,
					name: input.name,
					...values,
				})
				.select('id, kind, name, irritant_ingredient, irritant_reason')
				.single()
	const { data, error } = await request
	if (error || !data) return failure(input.id ? 'update' : 'insert')
	return success(data as DrinkTypeProfile)
}

export async function insertDrinkLog(
	supabase: SupabaseClient<Database>,
	userId: string,
	input: {
		kind: DrinkKind
		typeId: string | null
		name: string | null
		volumeMl: number
		recordedAt: string
		entryDate: string
	},
): Promise<MutationResult<null, 'save'>> {
	const { error } = await supabase.from('drinks').insert({
		user_id: userId,
		kind: input.kind,
		drink_type_id: input.typeId,
		drink_name: input.name,
		volume_ml: input.volumeMl,
		recorded_at: input.recordedAt,
		entry_date: input.entryDate,
	})
	return error ? failure('save') : success(null)
}

export async function insertActivityLog(
	supabase: SupabaseClient<Database>,
	userId: string,
	input: ActivitySubmission & { recordedAt: string; idempotencyKey: string },
): Promise<MutationResult<null, 'save'>> {
	const { error } = await supabase.from('activities').upsert(
		{
			user_id: userId,
			kind: input.kind,
			level: input.level,
			details: {
				durationMinutes: input.durationMinutes,
				steps: input.measurement?.type === 'steps' ? input.measurement.value : null,
				distanceKm: input.measurement?.type === 'distanceKm' ? input.measurement.value : null,
				exercises: input.exercises.map(
					({ name, durationMinutes }): Record<string, Json> => ({
						name,
						durationMinutes,
					}),
				),
			},
			recorded_at: input.recordedAt,
			entry_date: input.entryDate,
			idempotency_key: input.idempotencyKey,
		},
		{ onConflict: 'idempotency_key' },
	)
	return error ? failure('save') : success(null)
}

export async function saveMoodEntry(
	supabase: SupabaseClient<Database>,
	userId: string,
	input: {
		period: MoodPeriodKey
		mood: number
		label: string
		entryDate: string
		recordedAt: string
	},
): Promise<
	MutationResult<{ id: string; value: { period: MoodPeriodKey; mood: number; label: string } }, 'lookup' | 'save'>
> {
	const { data: existing, error: lookupError } = await supabase
		.from('wellbeing_entries')
		.select('id, value')
		.eq('user_id', userId)
		.eq('kind', 'mood')
		.eq('entry_date', input.entryDate)
		.contains('value', { period: input.period })
		.maybeSingle()
	if (lookupError) return failure('lookup')

	const payload = {
		user_id: userId,
		kind: 'mood',
		entry_date: input.entryDate,
		value: {
			period: input.period,
			mood: input.mood,
			label: input.label,
		},
		recorded_at: input.recordedAt,
	}
	const request = existing
		? supabase
				.from('wellbeing_entries')
				.update(payload)
				.eq('id', existing.id)
				.eq('user_id', userId)
				.select('id, value')
				.single()
		: supabase.from('wellbeing_entries').insert(payload).select('id, value').single()
	const { data, error } = await request
	if (error || !data) return failure('save')
	return success({
		id: data.id,
		value: data.value as {
			period: MoodPeriodKey
			mood: number
			label: string
		},
	})
}

export async function saveDailyTargets(
	supabase: SupabaseClient<Database>,
	userId: string,
	targets: DailyTargets,
	preset: TargetPreset,
): Promise<MutationResult<null, 'save'>> {
	const { error } = await supabase.from('profiles').upsert({
		id: userId,
		daily_targets: serializeTargets(targets),
		plan_preset: preset,
	})
	return error ? failure('save') : success(null)
}
