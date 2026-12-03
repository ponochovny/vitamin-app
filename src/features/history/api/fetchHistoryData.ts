import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~/src/shared/api/database'
import { listCompletedWorkoutSessions } from '~/src/entities/workout/api/workoutSessionApi'
import type { WorkoutSession } from '~/src/entities/workout/api/workoutSessionApi'
import type { FoodProductInfo } from '~/src/features/dashboard/foodProduct'
import { normalizePackageUnit, parseFoodProductChars } from '~/src/features/dashboard/foodProduct'
import type { MoodPeriodKey, MoodPeriodSettings } from '~/src/features/dashboard/moodPeriods'
import { normalizeMoodPeriodSettings } from '~/src/features/dashboard/moodPeriods'
import type { DrinkTypeProfile } from '~/src/features/dashboard/drinkType'
import { isMarkableDrinkKind } from '~/src/features/dashboard/drinkType'
import type { SleepEntryValue } from '~/src/features/dashboard/sleep'

export interface FoodLog {
	id: string
	product_id: string | null
	quantity: number
	calories: number
	proteins: number
	fats: number
	carbs: number
	date: string
	created_at: string
	products: FoodProductInfo | null
}

export interface MoodValue {
	period: MoodPeriodKey
	mood: number
	label: string
}

export interface MoodEntry {
	id: string
	value: MoodValue
	recorded_at: string
	entry_date?: string | null
}

export interface SleepEntry {
	id: string
	value: SleepEntryValue
	recorded_at: string
	entry_date?: string | null
}

export interface DrinkLog {
	id: string
	kind: string
	volume_ml: number
	recorded_at: string
	entry_date: string | null
	drink_type_id: string | null
	drink_name: string | null
	drink_type: DrinkTypeProfile | null
}

export interface ReactionObservation {
	id: string
	food_log_id: string | null
	drink_id: string | null
	observed_at: string
	note: string | null
}

export interface HistoryRecords {
	foodLogs: FoodLog[]
	drinkLogs: DrinkLog[]
	workoutSessions: WorkoutSession[]
	moodEntries: MoodEntry[]
	sleepEntries: SleepEntry[]
	reactions: ReactionObservation[]
	moodPeriodSettings: MoodPeriodSettings
}

export interface HistorySnapshot extends HistoryRecords {
	cachedAt: number
}

export type HistoryDataResult =
	| {
			ok: true
			records: HistoryRecords
			moodSettingsError: string
			cacheable: boolean
	  }
	| {
			ok: false
			error: string
			moodSettingsError: string
	  }

const HISTORY_LOAD_ERROR = 'Не вдалося завантажити журнал. Спробуйте оновити сторінку.'
const MOOD_SETTINGS_LOAD_ERROR = 'Не вдалося завантажити налаштування моментів настрою. Показано стандартні назви.'

export async function fetchHistoryData(supabase: SupabaseClient<Database>, userId: string): Promise<HistoryDataResult> {
	const [foods, drinks, moods, reactionRows, profile, workoutResult] = await Promise.all([
		supabase
			.from('logs')
			.select(
				'id, product_id, date, quantity, calories, proteins, fats, carbs, created_at, products(id, name, quantity, package_size, package_unit, chars, composition, irritant_ingredient, irritant_reason)',
			)
			.eq('user_id', userId)
			.order('date', { ascending: false }),
		supabase
			.from('drinks')
			.select(
				'id, kind, volume_ml, recorded_at, entry_date, drink_type_id, drink_name, drink_type:user_drink_types(id, kind, name, irritant_ingredient, irritant_reason)',
			)
			.eq('user_id', userId)
			.order('recorded_at', { ascending: false }),
		supabase
			.from('wellbeing_entries')
			.select('id, kind, value, recorded_at, entry_date')
			.eq('user_id', userId)
			.in('kind', ['mood', 'sleep'])
			.order('recorded_at', { ascending: false }),
		supabase
			.from('reaction_observations')
			.select('id, food_log_id, drink_id, observed_at, note')
			.eq('user_id', userId)
			.order('observed_at', { ascending: false }),
		supabase.from('profiles').select('mood_periods').eq('id', userId).maybeSingle(),
		listCompletedWorkoutSessions(supabase, userId),
	])

	const moodSettingsError = profile.error ? MOOD_SETTINGS_LOAD_ERROR : ''

	if (foods.error || drinks.error || moods.error || reactionRows.error || !workoutResult.ok) {
		return {
			ok: false,
			error: HISTORY_LOAD_ERROR,
			moodSettingsError,
		}
	}

	const foodLogs = (foods.data ?? []).map((food) => {
		const chars = food.products ? parseFoodProductChars(food.products.chars) : null
		return {
			...food,
			products:
				food.products && chars
					? {
							...food.products,
							package_unit: normalizePackageUnit(food.products.package_unit),
							chars,
						}
					: null,
		}
	})
	const drinkLogs = (drinks.data ?? []).map((drink) => ({
		...drink,
		entry_date: drink.entry_date ?? null,
		drink_type:
			drink.drink_type && isMarkableDrinkKind(drink.drink_type.kind)
				? { ...drink.drink_type, kind: drink.drink_type.kind }
				: null,
	}))
	const wellbeingRows = moods.data ?? []

	return {
		ok: true,
		records: {
			foodLogs,
			drinkLogs,
			workoutSessions: workoutResult.data,
			moodEntries: wellbeingRows.filter((entry) => entry.kind === 'mood').map((entry) => entry as unknown as MoodEntry),
			sleepEntries: wellbeingRows
				.filter((entry) => entry.kind === 'sleep')
				.map((entry) => entry as unknown as SleepEntry),
			reactions: (reactionRows.data ?? []) as ReactionObservation[],
			moodPeriodSettings: normalizeMoodPeriodSettings(profile.error ? null : profile.data?.mood_periods),
		},
		moodSettingsError,
		cacheable: !profile.error,
	}
}
