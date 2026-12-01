import { z } from 'zod'
import { serverSupabaseUser, serverSupabaseClient } from '#supabase/server'
import { requestGeminiWithRetry } from '../../utils/geminiRequest'

const requestSchema = z.object({
	image: z.string().startsWith('data:image/').max(8_000_000),
})

interface GeminiResponse {
	candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
	error?: { status?: string }
}

export default defineEventHandler(async (event) => {
	const user = await serverSupabaseUser(event)
	if (!user) {
		throw createError({ statusCode: 401, statusMessage: 'Потрібно увійти в акаунт.' })
	}

	const client = await serverSupabaseClient(event)
	const { data: profile, error: profileError } = await client
		.from('profiles')
		.select('consent_photos')
		.eq('id', user.id)
		.maybeSingle()
	if (profileError) {
		throw createError({ statusCode: 500, statusMessage: 'Не вдалося перевірити згоду на фото.' })
	}
	if (!profile?.consent_photos) {
		throw createError({
			statusCode: 403,
			statusMessage: 'Для розпізнавання фото надайте згоду в налаштуваннях акаунта.',
		})
	}

	const body = await readBody<unknown>(event)
	const parsed = requestSchema.safeParse(body)
	if (!parsed.success) {
		throw createError({ statusCode: 400, statusMessage: 'Додайте коректне фото тарілки.' })
	}

	const separatorIndex = parsed.data.image.indexOf(',')
	const mimeType = parsed.data.image.slice(5, separatorIndex).split(';')[0] ?? ''
	const base64 = parsed.data.image.slice(separatorIndex + 1)
	if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType) || !base64) {
		throw createError({ statusCode: 400, statusMessage: 'Підтримуються JPEG, PNG або WebP.' })
	}

	const config = useRuntimeConfig(event)
	const apiKey = String(config.googleGeminiApiKey || '')
	if (!apiKey) {
		throw createError({
			statusCode: 503,
			statusMessage: 'Розпізнавання тимчасово недоступне. Можна ввести страву вручну.',
		})
	}

	const model = String(config.googleGeminiModel || 'gemini-3.5-flash-lite').replace(/^models\//, '')
	const prompt = [
		'Розпізнай ймовірні страви та інгредієнти на фото тарілки.',
		'Це лише приблизна пропозиція для перевірки користувачем.',
		'Не стверджуй точний склад і не записуй дані автоматично.',
		'Поверни рівно JSON-об’єкт: {"dishes":[{"name":string,"ingredients":string[],"portionLabel":"мала|середня|велика","portionGrams":number,"confidence":"low|medium|high"}]}',
		'Обмежся максимум 5 найбільш ймовірними стравами. Усі назви і інгредієнти українською.',
	]
	const requestBody = JSON.stringify({
		contents: [
			{
				parts: [{ text: prompt.join('\n') }, { inlineData: { mimeType, data: base64 } }],
			},
		],
		generationConfig: {
			responseMimeType: 'application/json',
		},
	})
	const requestModel = (modelName: string) =>
		fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
			body: requestBody,
		})

	let response: Response
	try {
		response = await requestGeminiWithRetry(() => requestModel(model))
	} catch {
		throw createError({ statusCode: 502, statusMessage: 'Не вдалося зв’язатися з ШІ. Спробуйте вручну.' })
	}
	const payload = (await response.json()) as GeminiResponse
	if (!response.ok) {
		throw createError({
			statusCode: 502,
			statusMessage: 'ШІ не зміг розпізнати фото. Спробуйте інше фото або ручний ввод.',
		})
	}
	const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('')
	if (!text) {
		throw createError({ statusCode: 502, statusMessage: 'ШІ не повернув пропозиції.' })
	}

	try {
		const cleaned = text
			.trim()
			.replace(/^```(?:json)?\s*/i, '')
			.replace(/\s*```$/, '')
		const parsedResult = JSON.parse(cleaned) as {
			dishes?: Array<Record<string, unknown>>
		}
		const dishes = (parsedResult.dishes ?? [])
			.flatMap((dish) => {
				const name = typeof dish.name === 'string' ? dish.name.trim().slice(0, 120) : ''
				const ingredients = Array.isArray(dish.ingredients)
					? dish.ingredients
							.filter((item): item is string => typeof item === 'string')
							.slice(0, 12)
							.map((item) => item.trim())
							.filter(Boolean)
					: []
				const portionGrams = Number(dish.portionGrams)
				const confidence = ['low', 'medium', 'high'].includes(String(dish.confidence)) ? String(dish.confidence) : 'low'
				const portionLabel = ['мала', 'середня', 'велика'].includes(String(dish.portionLabel))
					? String(dish.portionLabel)
					: 'середня'
				if (!name || !Number.isFinite(portionGrams) || portionGrams <= 0) return []
				return [
					{
						name,
						ingredients,
						portionLabel,
						portionGrams: Math.round(Math.min(portionGrams, 3000)),
						confidence,
					},
				]
			})
			.slice(0, 5)
		return { dishes }
	} catch {
		throw createError({ statusCode: 502, statusMessage: 'ШІ повернув незрозумілу пропозицію. Спробуйте ручний ввод.' })
	}
})
