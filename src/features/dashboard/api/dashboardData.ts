import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '~/src/shared/api/database'
import type { WorkoutSession } from '~/src/entities/workout/api/workoutSessionApi'
import { getRecentFoods } from '../diary'
import { normalizePackageUnit, parseFoodProductChars, type FoodProductInfo } from '../foodProduct'
import { normalizeMoodPeriodSettings, type MoodPeriodKey, type MoodPeriodSettings } from '../moodPeriods'
import { normalizeSleepEntryValue, type SleepEntryValue } from '../sleep'
import { DEFAULT_TARGETS, type DailyTargets, type TargetPreset } from '../targets'
import { getRecentDrinkPresets, type DrinkTypeProfile, type RecentDrinkPreset } from '../drinkType'

export interface DashboardProduct extends FoodProductInfo {
	idempotencyKey?: string
}

export interface DashboardFoodLog {
	id: string
	product_id: string | null
	quantity: number
	calories: number
	proteins: number
	fats: number
	carbs: number
	created_at: string
	products: FoodProductInfo | null
}

export interface DashboardDrinkLog {
	id: string
	kind: string
	volume_ml: number
	created_at: string
	drink_type_id: string | null
	drink_name: string | null
	drink_type: DrinkTypeProfile | null
}

export interface DashboardActivityLog {
	id: string
	kind: string
	level: number | null
	details: Json
	recorded_at: string
	entry_date: string
}

export interface RecentFood {
	productId: string
	quantity: number
}

export interface DashboardWellbeingEntry {
	id: string
	value: {
		period: MoodPeriodKey
		mood: number
		label: string
	}
}

export interface DashboardSnapshot {
	cachedAt: number
	products: DashboardProduct[]
	recentFoods: RecentFood[]
	recentDrinks: RecentDrinkPreset[]
	foodLogs: DashboardFoodLog[]
	drinkLogs: DashboardDrinkLog[]
	activityLogs?: DashboardActivityLog[]
	workoutSessions: WorkoutSession[]
	drinkTypes: DrinkTypeProfile[]
	wellbeingEntries: DashboardWellbeingEntry[]
	sleepEntry: { id: string; value: SleepEntryValue } | null
	moodPeriodSettings: MoodPeriodSettings
	targets: DailyTargets
	targetPreset: TargetPreset
}

export type DashboardDataResult<T> = { ok: true; data: T } | { ok: false; error: string }

export interface SeedProduct {
	name: string
	quantity: number
	chars: Json
}

const SEED_PRODUCTS: SeedProduct[] = [
	{
		name: 'Банан',
		quantity: 100,
		chars: {
			calories: 89,
			proteins: 1.1,
			fats: 0.3,
			carbs: 22.8,
			vitamins: {},
			unit: 'g',
			estimate: true,
		},
	},
	{
		name: 'Гречка варена',
		quantity: 100,
		chars: {
			calories: 110,
			proteins: 3.6,
			fats: 1.1,
			carbs: 21.3,
			vitamins: {},
			unit: 'g',
			estimate: true,
		},
	},
	{
		name: 'Йогурт натуральний',
		quantity: 100,
		chars: {
			calories: 63,
			proteins: 5.3,
			fats: 1.6,
			carbs: 7,
			vitamins: {},
			unit: 'g',
			estimate: true,
		},
	},
	{
		name: 'Куряча грудка',
		quantity: 100,
		chars: {
			calories: 165,
			proteins: 31,
			fats: 3.6,
			carbs: 0,
			vitamins: {},
			unit: 'g',
			estimate: true,
		},
	},
	{
		name: 'Вівсяна каша на воді',
		quantity: 100,
		chars: {
			calories: 71,
			proteins: 2.5,
			fats: 1.5,
			carbs: 12,
			vitamins: {},
			unit: 'g',
			estimate: true,
		},
	},
	{
		name: 'Яблуко',
		quantity: 100,
		chars: {
			calories: 52,
			proteins: 0.3,
			fats: 0.2,
			carbs: 13.8,
			vitamins: {},
			unit: 'g',
			estimate: true,
		},
	},
]

interface DashboardTargets {
	targets: DailyTargets
	preset: TargetPreset
	moodPeriodSettings: MoodPeriodSettings
}

function success<T>(data: T): DashboardDataResult<T> {
	return { ok: true, data }
}

function failure<T = never>(error: string): DashboardDataResult<T> {
	return { ok: false, error }
}

export function serializeTargets(value: DailyTargets): Json {
	return {
		calories: value.calories,
		proteins: value.proteins,
		fats: value.fats,
		carbs: value.carbs,
		beveragesMl: value.beveragesMl,
	}
}

function serializeMoodPeriods(value: MoodPeriodSettings): Json {
	return {
		morning: {
			label: value.morning.label,
			question: value.morning.question,
			anchor: value.morning.anchor,
		},
		day: {
			label: value.day.label,
			question: value.day.question,
			anchor: value.day.anchor,
		},
		evening: {
			label: value.evening.label,
			question: value.evening.question,
			anchor: value.evening.anchor,
		},
	}
}

export async function fetchDashboardProducts(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<DashboardDataResult<DashboardProduct[]>> {
	let { data, error: requestError } = await supabase
		.from('products')
		.select(
			'id, name, quantity, package_size, package_unit, chars, composition, idempotency_key, irritant_ingredient, irritant_reason',
		)
		.eq('user_id', userId)
		.order('name')
	if (requestError) return failure('Не вдалося завантажити список продуктів.')

	if (!data?.length) {
		const { error: seedError } = await supabase
			.from('products')
			.insert(SEED_PRODUCTS.map((product) => ({ ...product, user_id: userId })))
		if (seedError) return failure('Не вдалося додати початкові продукти.')

		const refreshed = await supabase
			.from('products')
			.select(
				'id, name, quantity, package_size, package_unit, chars, composition, idempotency_key, irritant_ingredient, irritant_reason',
			)
			.eq('user_id', userId)
			.order('name')
		data = refreshed.data
		requestError = refreshed.error
		if (requestError) {
			return failure('Не вдалося завантажити початкові продукти.')
		}
	}

	const products: DashboardProduct[] = []
	for (const product of data ?? []) {
		const chars = parseFoodProductChars(product.chars)
		if (!chars) {
			return failure('У списку є продукт із некоректною харчовою цінністю.')
		}
		products.push({
			id: product.id,
			name: product.name,
			quantity: Number(product.quantity),
			package_size: product.package_size === null ? null : Number(product.package_size),
			package_unit: normalizePackageUnit(product.package_unit),
			idempotencyKey: product.idempotency_key ?? undefined,
			irritant_ingredient: product.irritant_ingredient,
			irritant_reason: product.irritant_reason,
			composition: product.composition ?? [],
			chars,
		})
	}
	return success(products)
}

export async function fetchDashboardDrinkTypes(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<DashboardDataResult<DrinkTypeProfile[]>> {
	const { data, error } = await supabase
		.from('user_drink_types')
		.select('id, kind, name, irritant_ingredient, irritant_reason')
		.eq('user_id', userId)
		.order('name')
	if (error) return failure('Не вдалося завантажити види напоїв.')
	return success((data ?? []) as DrinkTypeProfile[])
}

export async function fetchRecentFoods(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<DashboardDataResult<RecentFood[]>> {
	const { data, error } = await supabase
		.from('logs')
		.select('product_id, quantity')
		.eq('user_id', userId)
		.not('product_id', 'is', null)
		.order('created_at', { ascending: false })
	if (error) return failure('Не вдалося завантажити нещодавні продукти.')

	return success(
		getRecentFoods(
			(data ?? []).map((entry) => ({
				productId: entry.product_id,
				quantity: Number(entry.quantity),
			})),
		).flatMap((entry) => (entry.productId ? [{ productId: entry.productId, quantity: entry.quantity }] : [])),
	)
}

export async function fetchRecentDrinks(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<DashboardDataResult<RecentDrinkPreset[]>> {
	const { data, error } = await supabase
		.from('drinks')
		.select('kind, volume_ml, drink_type_id, drink_name')
		.eq('user_id', userId)
		.order('created_at', { ascending: false })
		.limit(30)
	if (error) return failure('Не вдалося завантажити нещодавні напої.')

	return success(
		getRecentDrinkPresets(
			(data ?? []).map((entry) => ({
				kind: entry.kind,
				volumeMl: Number(entry.volume_ml),
				drinkTypeId: entry.drink_type_id,
				name: entry.drink_name,
			})),
		),
	)
}

export async function fetchDashboardDayEntries(
	supabase: SupabaseClient<Database>,
	userId: string,
	date: string,
): Promise<
	DashboardDataResult<{
		foodLogs: DashboardFoodLog[]
		drinkLogs: DashboardDrinkLog[]
		activityLogs: DashboardActivityLog[]
	}>
> {
	const [foods, drinks, activities] = await Promise.all([
		supabase
			.from('logs')
			.select(
				'id, product_id, quantity, calories, proteins, fats, carbs, created_at, products(id, name, quantity, package_size, package_unit, chars, composition, irritant_ingredient, irritant_reason)',
			)
			.eq('user_id', userId)
			.eq('date', date)
			.order('created_at', { ascending: false }),
		supabase
			.from('drinks')
			.select(
				'id, kind, volume_ml, created_at, drink_type_id, drink_name, drink_type:user_drink_types(id, kind, name, irritant_ingredient, irritant_reason)',
			)
			.eq('user_id', userId)
			.eq('entry_date', date)
			.order('created_at', { ascending: false }),
		supabase
			.from('activities')
			.select('id, kind, level, details, recorded_at, entry_date')
			.eq('user_id', userId)
			.eq('entry_date', date)
			.order('recorded_at', { ascending: false }),
	])
	if (foods.error || drinks.error || activities.error) {
		return failure('Не вдалося завантажити записи за сьогодні.')
	}

	return success({
		foodLogs: (foods.data ?? []) as unknown as DashboardFoodLog[],
		drinkLogs: (drinks.data ?? []) as DashboardDrinkLog[],
		activityLogs: (activities.data ?? []) as DashboardActivityLog[],
	})
}

export async function fetchDashboardWellbeing(
	supabase: SupabaseClient<Database>,
	userId: string,
	date: string,
	validPeriods: readonly MoodPeriodKey[],
): Promise<
	DashboardDataResult<{
		entries: DashboardWellbeingEntry[]
		sleepEntry: { id: string; value: SleepEntryValue } | null
	}>
> {
	const [moods, sleep] = await Promise.all([
		supabase
			.from('wellbeing_entries')
			.select('id, kind, value, recorded_at, entry_date')
			.eq('user_id', userId)
			.eq('kind', 'mood')
			.eq('entry_date', date),
		supabase
			.from('wellbeing_entries')
			.select('id, kind, value, recorded_at, entry_date')
			.eq('user_id', userId)
			.eq('kind', 'sleep')
			.eq('entry_date', date)
			.maybeSingle(),
	])
	if (moods.error || sleep.error) {
		return failure('Не вдалося завантажити самопочуття.')
	}

	const entries = (moods.data ?? [])
		.map((entry) => ({
			id: entry.id,
			value: entry.value as DashboardWellbeingEntry['value'],
		}))
		.filter((entry) => validPeriods.includes(entry.value.period))
	const sleepValue = normalizeSleepEntryValue(sleep.data?.value)

	return success({
		entries,
		sleepEntry: sleep.data && sleepValue ? { id: sleep.data.id, value: sleepValue } : null,
	})
}

export async function fetchDashboardMoodEntriesForDate(
	supabase: SupabaseClient<Database>,
	userId: string,
	date: string,
): Promise<DashboardDataResult<DashboardWellbeingEntry[]>> {
	const { data, error } = await supabase
		.from('wellbeing_entries')
		.select('id, value')
		.eq('user_id', userId)
		.eq('kind', 'mood')
		.eq('entry_date', date)
	if (error) {
		return failure('Не вдалося завантажити позначку настрою за обраною датою.')
	}

	return success(
		(data ?? []).map((entry) => ({
			id: entry.id,
			value: entry.value as DashboardWellbeingEntry['value'],
		})),
	)
}

export async function fetchDashboardTargets(
	supabase: SupabaseClient<Database>,
	userId: string,
): Promise<DashboardDataResult<DashboardTargets>> {
	const { data, error } = await supabase
		.from('profiles')
		.select('daily_targets, plan_preset, mood_periods')
		.eq('id', userId)
		.maybeSingle()
	if (error) return failure('Не вдалося завантажити денні цілі.')

	if (!data) {
		const moodPeriodSettings = normalizeMoodPeriodSettings(null)
		const { error: insertError } = await supabase.from('profiles').upsert({
			id: userId,
			daily_targets: serializeTargets(DEFAULT_TARGETS),
			plan_preset: 'balanced',
			mood_periods: serializeMoodPeriods(moodPeriodSettings),
		})
		if (insertError) {
			return failure('Не вдалося створити налаштування денних цілей.')
		}
		return success({
			targets: { ...DEFAULT_TARGETS },
			preset: 'balanced',
			moodPeriodSettings,
		})
	}

	return success({
		targets: normalizeTargets(data.daily_targets),
		preset: isTargetPreset(data.plan_preset) ? data.plan_preset : 'custom',
		moodPeriodSettings: normalizeMoodPeriodSettings(data.mood_periods),
	})
}

function normalizeTargets(value: unknown): DailyTargets {
	if (!value || typeof value !== 'object') return { ...DEFAULT_TARGETS }
	const candidate = value as Partial<DailyTargets>
	return Object.fromEntries(
		Object.entries(DEFAULT_TARGETS).map(([key, defaultValue]) => {
			const amount = Number(candidate[key as keyof DailyTargets])
			return [key, Number.isFinite(amount) && amount > 0 ? amount : defaultValue]
		}),
	) as DailyTargets
}

function isTargetPreset(value: string): value is TargetPreset {
	return ['light', 'balanced', 'active', 'custom'].includes(value)
}
