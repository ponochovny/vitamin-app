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

interface VisualExerciseInsert {
	user_id: string
	name: string
	group_key: string
}

interface VisualWorkoutPlanPayload {
	name: string
	exercises: unknown[]
	user_id?: string
}

interface VisualWorkoutSessionPayload {
	name?: string
	exercises?: unknown[]
	user_id?: string
	status?: string
	completed_at?: string | null
	duration_minutes?: number | null
	body_weight_kg?: number | null
	intensity?: string | null
	estimated_calories?: number | null
	updated_at?: string
}

interface VisualProfilePayload {
	id: string
	body_weight_kg: number | null
}

interface VisualWorkoutSetPayload {
	user_id: string
	session_id: string
	exercise_id: string
	exercise_name: string
	set_number: number
	reps: number
	weight_kg: number | null
}

function isVisualExerciseInsert(value: unknown): value is VisualExerciseInsert {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		'user_id' in value &&
		typeof value.user_id === 'string' &&
		'name' in value &&
		typeof value.name === 'string' &&
		'group_key' in value &&
		typeof value.group_key === 'string'
	)
}

function isVisualWorkoutPlanPayload(value: unknown): value is VisualWorkoutPlanPayload {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		(!('name' in value) || typeof value.name === 'string') &&
		(!('exercises' in value) || Array.isArray(value.exercises)) &&
		(!('user_id' in value) || typeof value.user_id === 'string')
	)
}

function isVisualWorkoutSessionPayload(value: unknown): value is VisualWorkoutSessionPayload {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		(!('name' in value) || typeof value.name === 'string') &&
		(!('exercises' in value) || Array.isArray(value.exercises)) &&
		(!('user_id' in value) || typeof value.user_id === 'string') &&
		(!('status' in value) || typeof value.status === 'string') &&
		(!('completed_at' in value) || value.completed_at === null || typeof value.completed_at === 'string') &&
		(!('duration_minutes' in value) || value.duration_minutes === null || typeof value.duration_minutes === 'number') &&
		(!('body_weight_kg' in value) || value.body_weight_kg === null || typeof value.body_weight_kg === 'number') &&
		(!('intensity' in value) || value.intensity === null || typeof value.intensity === 'string') &&
		(!('estimated_calories' in value) || value.estimated_calories === null || typeof value.estimated_calories === 'number') &&
		(!('updated_at' in value) || typeof value.updated_at === 'string')
	)
}

function isVisualProfilePayload(value: unknown): value is VisualProfilePayload {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		'id' in value &&
		typeof value.id === 'string' &&
		'body_weight_kg' in value &&
		(value.body_weight_kg === null || typeof value.body_weight_kg === 'number')
	)
}

function isVisualWorkoutSetPayload(value: unknown): value is VisualWorkoutSetPayload {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value) &&
		'user_id' in value &&
		typeof value.user_id === 'string' &&
		'session_id' in value &&
		typeof value.session_id === 'string' &&
		'exercise_id' in value &&
		typeof value.exercise_id === 'string' &&
		'exercise_name' in value &&
		typeof value.exercise_name === 'string' &&
		'set_number' in value &&
		typeof value.set_number === 'number' &&
		'reps' in value &&
		typeof value.reps === 'number' &&
		'weight_kg' in value &&
		(value.weight_kg === null || typeof value.weight_kg === 'number')
	)
}

export function createVisualSupabaseFetch(): typeof fetch {
	const userExercises: FixtureRow[] = []
	const workoutPlans: FixtureRow[] = []
	const workoutSessions: FixtureRow[] = []
	const workoutSessionSets: FixtureRow[] = []
	let exerciseSequence = 400
	let planSequence = 300
	let sessionSequence = 100
	let setSequence = 200
	let visualBodyWeightKg: number | null = null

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

		if (table === 'profiles' && request.method === 'POST') {
			const body: unknown = await request.json()
			if (!isVisualProfilePayload(body) || body.id !== VISUAL_USER_ID) {
				return new Response(JSON.stringify({ message: 'Invalid visual profile fixture payload.' }), {
					status: 400,
					headers: { 'content-type': 'application/json' },
				})
			}
			const rows = rowsForTable('profiles')
			const row = rows.find((profile) => profile.id === body.id)
			if (!row) {
				return new Response(JSON.stringify({ message: 'Visual profile not found.' }), {
					status: 406,
					headers: { 'content-type': 'application/json' },
				})
			}
			row.body_weight_kg = body.body_weight_kg
			visualBodyWeightKg = body.body_weight_kg
			return new Response(JSON.stringify(row), {
				status: 200,
				headers: { 'content-type': 'application/json' },
			})
		}

		if (table === 'user_exercises' && request.method === 'POST') {
			const body: unknown = await request.json()
			if (!isVisualExerciseInsert(body)) {
				return new Response(JSON.stringify({ message: 'Invalid visual exercise fixture payload.' }), {
					status: 400,
					headers: { 'content-type': 'application/json' },
				})
			}
			const row = {
				id: `00000000-0000-4000-8000-${String(exerciseSequence++).padStart(12, '0')}`,
				user_id: body.user_id,
				name: body.name,
				group_key: body.group_key,
				name_key: body.name.trim().toLocaleLowerCase('uk-UA'),
				created_at: new Date().toISOString(),
			}
			userExercises.unshift(row)
			return new Response(JSON.stringify(row), {
				status: 201,
				headers: { 'content-type': 'application/json' },
			})
		}

		if (table === 'workout_templates' && ['POST', 'PATCH'].includes(request.method)) {
			const body: unknown = await request.json()
			if (!isVisualWorkoutPlanPayload(body)) {
				return new Response(JSON.stringify({ message: 'Invalid visual workout plan fixture payload.' }), {
					status: 400,
					headers: { 'content-type': 'application/json' },
				})
			}

			if (request.method === 'POST') {
				if (body.user_id !== VISUAL_USER_ID) {
					return new Response(JSON.stringify({ message: 'Unexpected visual workout plan owner.' }), {
						status: 400,
						headers: { 'content-type': 'application/json' },
					})
				}
				const row: FixtureRow = {
					id: `00000000-0000-4000-8000-${String(planSequence++).padStart(12, '0')}`,
					user_id: body.user_id,
					name: body.name,
					exercises: body.exercises,
					created_at: new Date().toISOString(),
				}
				workoutPlans.unshift(row)
				return new Response(JSON.stringify(row), {
					status: 201,
					headers: { 'content-type': 'application/json' },
				})
			}

			const idFilter = url.searchParams.get('id')
			const ownerFilter = url.searchParams.get('user_id')
			const planId = idFilter?.startsWith('eq.') ? idFilter.slice(3) : ''
			const ownerId = ownerFilter?.startsWith('eq.') ? ownerFilter.slice(3) : ''
			const row = workoutPlans.find((plan) => plan.id === planId && plan.user_id === ownerId)
			if (!row) {
				return new Response(JSON.stringify({ message: 'Visual workout plan not found.' }), {
					status: 406,
					headers: { 'content-type': 'application/json' },
				})
			}
			row.name = body.name
			row.exercises = body.exercises
			return new Response(JSON.stringify(row), {
				status: 200,
				headers: { 'content-type': 'application/json' },
			})
		}

		if (table === 'workout_sessions' && request.method === 'DELETE') {
			const idFilter = url.searchParams.get('id')
			const ownerFilter = url.searchParams.get('user_id')
			const statusFilter = url.searchParams.get('status')
			const sessionId = idFilter?.startsWith('eq.') ? idFilter.slice(3) : ''
			const ownerId = ownerFilter?.startsWith('eq.') ? ownerFilter.slice(3) : ''
			const status = statusFilter?.startsWith('eq.') ? statusFilter.slice(3) : ''
			const sessionIndex = workoutSessions.findIndex(
				(session) => session.id === sessionId && session.user_id === ownerId && session.status === status,
			)
			if (sessionIndex < 0) {
				return new Response('null', {
					status: 200,
					headers: { 'content-type': 'application/json' },
				})
			}

			const [deletedSession] = workoutSessions.splice(sessionIndex, 1)
			if (deletedSession) {
				for (let index = workoutSessionSets.length - 1; index >= 0; index--) {
					if (workoutSessionSets[index]?.session_id === deletedSession.id) {
						workoutSessionSets.splice(index, 1)
					}
				}
			}
			return new Response(JSON.stringify(deletedSession ? { id: deletedSession.id } : null), {
				status: 200,
				headers: { 'content-type': 'application/json' },
			})
		}

		if (table === 'workout_sessions' && ['POST', 'PATCH'].includes(request.method)) {
			const body: unknown = await request.json()
			if (!isVisualWorkoutSessionPayload(body)) {
				return new Response(JSON.stringify({ message: 'Invalid visual workout session fixture payload.' }), {
					status: 400,
					headers: { 'content-type': 'application/json' },
				})
			}

			if (request.method === 'POST') {
				if (
					body.user_id !== VISUAL_USER_ID ||
					typeof body.name !== 'string' ||
					!body.exercises?.length ||
					(body.status !== undefined && body.status !== 'active')
				) {
					return new Response(JSON.stringify({ message: 'Unexpected visual workout session payload.' }), {
						status: 400,
						headers: { 'content-type': 'application/json' },
					})
				}
				const timestamp = new Date().toISOString()
				const row: FixtureRow = {
					id: `00000000-0000-4000-8000-${String(sessionSequence++).padStart(12, '0')}`,
					user_id: body.user_id,
					name: body.name,
					exercises: body.exercises,
					status: 'active',
					started_at: timestamp,
					completed_at: null,
					duration_minutes: null,
					body_weight_kg: null,
					intensity: null,
					estimated_calories: null,
					created_at: timestamp,
					updated_at: timestamp,
				}
				workoutSessions.unshift(row)
				return new Response(JSON.stringify(row), {
					status: 201,
					headers: { 'content-type': 'application/json' },
				})
			}

			const idFilter = url.searchParams.get('id')
			const ownerFilter = url.searchParams.get('user_id')
			const sessionId = idFilter?.startsWith('eq.') ? idFilter.slice(3) : ''
			const ownerId = ownerFilter?.startsWith('eq.') ? ownerFilter.slice(3) : ''
			const row = workoutSessions.find((session) => session.id === sessionId && session.user_id === ownerId)
			if (!row) {
				return new Response(JSON.stringify({ message: 'Visual workout session not found.' }), {
					status: 406,
					headers: { 'content-type': 'application/json' },
				})
			}
			if (body.exercises) row.exercises = body.exercises
			if (body.status) row.status = body.status
			if (body.completed_at !== undefined) row.completed_at = body.completed_at
			if (body.duration_minutes !== undefined) row.duration_minutes = body.duration_minutes
			if (body.body_weight_kg !== undefined) row.body_weight_kg = body.body_weight_kg
			if (body.intensity !== undefined) row.intensity = body.intensity
			if (body.estimated_calories !== undefined) row.estimated_calories = body.estimated_calories
			if (body.updated_at) row.updated_at = body.updated_at
			return new Response(JSON.stringify(row), {
				status: 200,
				headers: { 'content-type': 'application/json' },
			})
		}

		if (table === 'workout_session_sets' && request.method === 'POST') {
			const body: unknown = await request.json()
			if (!isVisualWorkoutSetPayload(body) || body.user_id !== VISUAL_USER_ID) {
				return new Response(JSON.stringify({ message: 'Invalid visual workout set fixture payload.' }), {
					status: 400,
					headers: { 'content-type': 'application/json' },
				})
			}
			const existingSet = workoutSessionSets.find(
				(set) =>
					set.session_id === body.session_id &&
					set.exercise_id === body.exercise_id &&
					set.set_number === body.set_number,
			)
			const row: FixtureRow = existingSet ?? {
				id: `00000000-0000-4000-8000-${String(setSequence++).padStart(12, '0')}`,
				completed_at: new Date().toISOString(),
			}
			Object.assign(row, body)
			if (!existingSet) workoutSessionSets.push(row)
			return new Response(JSON.stringify(row), {
				status: existingSet ? 200 : 201,
				headers: { 'content-type': 'application/json' },
			})
		}

		let rows = table === 'workout_templates' ? workoutPlans : rowsForTable(table)
		if (table === 'user_exercises') rows = userExercises
		if (table === 'workout_sessions') rows = workoutSessions
		if (table === 'workout_session_sets') rows = workoutSessionSets
		if (table === 'profiles' && rows[0]) rows[0].body_weight_kg = visualBodyWeightKg
		for (const key of ['user_id', 'id', 'kind', 'date', 'entry_date', 'status', 'session_id', 'exercise_id']) {
			const filter = url.searchParams.get(key)
			if (filter?.startsWith('eq.')) {
				const value = filter.slice(3)
				rows = rows.filter((row) => String(row[key]) === value)
			}
		}
		const sessionIdFilter = url.searchParams.get('session_id')
		const sessionIds = sessionIdFilter?.match(/^in\.\((.*)\)$/)?.[1]
		if (sessionIds !== undefined) {
			const includedSessionIds = new Set(sessionIds.split(','))
			rows = rows.filter((row) => includedSessionIds.has(String(row.session_id)))
		}

		const rowCount = rows.length
		const offset = Number(url.searchParams.get('offset') ?? 0)
		const limit = Number(url.searchParams.get('limit') ?? rowCount)
		const pageRows = rows.slice(offset, offset + limit)
		const headers = new Headers({
			'content-type': 'application/json',
			'content-range': `${offset}-${Math.max(offset + pageRows.length - 1, offset)}/${rowCount}`,
		})
		if (request.method === 'HEAD') return new Response(null, { headers })

		const isSingleRow = request.headers.get('accept')?.includes('application/vnd.pgrst.object+json')
		const body = JSON.stringify(isSingleRow ? (pageRows[0] ?? null) : pageRows)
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
				body_weight_kg: null,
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
		user_exercises: [],
		workout_templates: [],
		workout_sessions: [],
		workout_session_sets: [],
		reaction_observations: [],
		push_subscriptions: [],
	}

	return fixtures[table] ?? []
}
