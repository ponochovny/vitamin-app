const VISUAL_USER_ID = '00000000-0000-4000-8000-000000000001'
const PRODUCT_ID = '00000000-0000-4000-8000-000000000002'
const LOG_ID = '00000000-0000-4000-8000-000000000003'
const LATTE_TYPE_ID = '00000000-0000-4000-8000-000000000005'
const LATTE_DRINK_ID = '00000000-0000-4000-8000-000000000006'
const ESPRESSO_TYPE_ID = '00000000-0000-4000-8000-000000000007'
const ESPRESSO_DRINK_ID = '00000000-0000-4000-8000-000000000008'
const TEA_TYPE_ID = '00000000-0000-4000-8000-000000000009'
const TEA_DRINK_ID = '00000000-0000-4000-8000-000000000010'
const MILK_TYPE_ID = '00000000-0000-4000-8000-000000000011'
const MILK_DRINK_ID = '00000000-0000-4000-8000-000000000012'

interface FixtureRow {
	[key: string]: unknown
}

export function createVisualSupabaseFetch(): typeof fetch {
	return async (input, init) => {
		const request = input instanceof Request ? input : new Request(input, init)
		const url = new URL(request.url)
		const table = url.pathname.split('/').pop()

		if (!url.pathname.includes('/rest/v1/') || !table) {
			return new Response(JSON.stringify({ message: 'Unknown visual fixture endpoint.' }), {
				status: 404,
				headers: { 'content-type': 'application/json' },
			})
		}

		let rows = rowsForTable(table)
		for (const key of ['user_id', 'id', 'kind', 'date', 'entry_date']) {
			const filter = url.searchParams.get(key)
			if (filter?.startsWith('eq.')) {
				const value = filter.slice(3)
				rows = rows.filter((row) => String(row[key]) === value)
			}
		}

		const headers = new Headers({
			'content-type': 'application/json',
			'content-range': `0-${Math.max(rows.length - 1, 0)}/${rows.length}`,
		})
		if (request.method === 'HEAD') return new Response(null, { headers })

		const isSingleRow = request.headers.get('accept')?.includes('application/vnd.pgrst.object+json')
		const body = JSON.stringify(isSingleRow ? (rows[0] ?? null) : rows)
		return new Response(body, { headers })
	}
}

function rowsForTable(table: string): FixtureRow[] {
	const now = new Date()
	const timestamp = now.toISOString()
	const date = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Europe/Kyiv',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
	}).format(now)

	const product = {
		id: PRODUCT_ID,
		name: 'Вівсянка з яблуком',
		quantity: 100,
		package_size: null,
		package_unit: 'g',
		chars: {
			calories: 370,
			proteins: 13,
			fats: 7,
			carbs: 62,
			unit: 'g',
			nutritionKnown: true,
		},
		composition: ['Вівсяні пластівці', 'Яблуко'],
		idempotency_key: 'visual-oats',
		irritant_ingredient: null,
		irritant_reason: null,
	}

	const fixtures: Record<string, FixtureRow[]> = {
		activities: [],
		profiles: [
			{
				id: VISUAL_USER_ID,
				mood_periods: null,
				consent_photos: false,
				daily_targets: null,
				plan_preset: 'balanced',
			},
		],
		meal_reminder_settings: [
			{
				user_id: VISUAL_USER_ID,
				enabled: false,
				schedule_mode: 'preset',
				morning_at: '08:00:00',
				day_at: '12:00:00',
				evening_at: '18:00:00',
			},
		],
		products: [product],
		logs: [
			{
				id: LOG_ID,
				user_id: VISUAL_USER_ID,
				product_id: PRODUCT_ID,
				date,
				quantity: 50,
				calories: 185,
				proteins: 6.5,
				fats: 3.5,
				carbs: 31,
				created_at: timestamp,
				products: product,
			},
		],
		wellbeing_entries: [
			{
				id: '00000000-0000-4000-8000-000000000004',
				user_id: VISUAL_USER_ID,
				kind: 'mood',
				value: { period: 'morning', mood: 4, label: 'Добре' },
				recorded_at: timestamp,
				entry_date: date,
			},
		],
		drinks: [
			{
				id: LATTE_DRINK_ID,
				user_id: VISUAL_USER_ID,
				kind: 'coffee',
				volume_ml: 300,
				drink_type_id: LATTE_TYPE_ID,
				drink_name: 'Лате',
				created_at: timestamp,
				recorded_at: timestamp,
				entry_date: '2000-01-01',
			},
			{
				id: ESPRESSO_DRINK_ID,
				user_id: VISUAL_USER_ID,
				kind: 'coffee',
				volume_ml: 60,
				drink_type_id: ESPRESSO_TYPE_ID,
				drink_name: 'Еспресо',
				created_at: timestamp,
				recorded_at: timestamp,
				entry_date: '2000-01-01',
			},
			{
				id: TEA_DRINK_ID,
				user_id: VISUAL_USER_ID,
				kind: 'tea',
				volume_ml: 250,
				drink_type_id: TEA_TYPE_ID,
				drink_name: 'Чорний чай',
				created_at: timestamp,
				recorded_at: timestamp,
				entry_date: '2000-01-01',
			},
			{
				id: MILK_DRINK_ID,
				user_id: VISUAL_USER_ID,
				kind: 'milk',
				volume_ml: 200,
				drink_type_id: MILK_TYPE_ID,
				drink_name: 'Молоко',
				created_at: timestamp,
				recorded_at: timestamp,
				entry_date: '2000-01-01',
			},
		],
		user_drink_types: [
			{
				id: LATTE_TYPE_ID,
				user_id: VISUAL_USER_ID,
				kind: 'coffee',
				name: 'Лате',
				irritant_ingredient: null,
				irritant_reason: null,
				created_at: timestamp,
			},
			{
				id: ESPRESSO_TYPE_ID,
				user_id: VISUAL_USER_ID,
				kind: 'coffee',
				name: 'Еспресо',
				irritant_ingredient: null,
				irritant_reason: null,
				created_at: timestamp,
			},
			{
				id: TEA_TYPE_ID,
				user_id: VISUAL_USER_ID,
				kind: 'tea',
				name: 'Чорний чай',
				irritant_ingredient: null,
				irritant_reason: null,
				created_at: timestamp,
			},
			{
				id: MILK_TYPE_ID,
				user_id: VISUAL_USER_ID,
				kind: 'milk',
				name: 'Молоко',
				irritant_ingredient: null,
				irritant_reason: null,
				created_at: timestamp,
			},
		],
		reaction_observations: [],
		push_subscriptions: [],
	}

	return fixtures[table] ?? []
}
