import { z } from 'zod'
import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'
import { requestGeminiWithRetry } from '../../utils/geminiRequest'
import { normalizeLabelSuggestion } from '../../utils/labelSuggestion'

const requestSchema = z.object({
	image: z.string().startsWith('data:image/').max(8_000_000),
})

interface GeminiResponse {
	candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
}

export default defineEventHandler(async (event) => {
	const user = await serverSupabaseUser(event)
	if (!user) {
		throw createError({ statusCode: 401, statusMessage: 'Потрібно увійти в акаунт.' })
	}

	const supabase = await serverSupabaseClient(event)
	const { data: profile, error: profileError } = await supabase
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

	const parsedBody = requestSchema.safeParse(await readBody<unknown>(event))
	if (!parsedBody.success) {
		throw createError({ statusCode: 400, statusMessage: 'Додайте коректне фото етикетки.' })
	}
	const image = parsedBody.data.image
	const separator = image.indexOf(',')
	const mimeType = image.slice(5, separator).split(';')[0] ?? ''
	const base64 = image.slice(separator + 1)
	if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType) || !base64) {
		throw createError({ statusCode: 400, statusMessage: 'Підтримуються JPEG, PNG або WebP.' })
	}

	const config = useRuntimeConfig(event)
	const apiKey = String(config.googleGeminiApiKey || '')
	if (!apiKey) {
		throw createError({
			statusCode: 503,
			statusMessage: 'Розпізнавання тимчасово недоступне. Можна ввести дані вручну.',
		})
	}
	const model = String(config.googleGeminiModel || 'gemini-3.5-flash-lite').replace(/^models\//, '')
	const prompt = [
		'Прочитай фото етикетки харчового продукту.',
		'Поверни точні дані, лише якщо їх можна прочитати; не вигадуй значення.',
		'Назву і склад поверни українською, збережи порядок компонентів.',
		'Харчову цінність повертай на 100 г або 100 мл (як зазначено на етикетці), ніколи не на всю упаковку.',
		'Якщо хоча б одне з чотирьох значень харчової цінності не прочитане, nutritionKnown=false.',
		'У nutritionUnit вкажи базу надрукованих значень: g або ml; якщо не прочитано, unknown.',
		'packageQuantity — маса/об’єм упаковки числом, packageUnit g або ml; якщо не прочитано, поверни 0 та unknown.',
		'confidence має описувати якість прочитання етикетки загалом.',
		'Поверни JSON: {"name":string,"composition":string[],"packageQuantity":number,"packageUnit":"g|ml|unknown","nutritionKnown":boolean,"nutritionUnit":"g|ml|unknown","calories":number,"proteins":number,"fats":number,"carbs":number,"confidence":"low|medium|high"}',
	].join('\n')
	const requestBody = JSON.stringify({
		contents: [
			{
				parts: [{ text: prompt }, { inlineData: { mimeType, data: base64 } }],
			},
		],
		generationConfig: { responseMimeType: 'application/json' },
	})
	const request = (modelName: string) =>
		fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
			body: requestBody,
		})

	let response: Response
	try {
		response = await requestGeminiWithRetry(() => request(model))
	} catch {
		throw createError({ statusCode: 502, statusMessage: 'Не вдалося зв’язатися з ШІ. Спробуйте вручну.' })
	}
	if (!response.ok) {
		console.error('[label-suggestion] Gemini request failed', { httpStatus: response.status })
		throw createError({
			statusCode: 502,
			statusMessage: 'Не вдалося розпізнати етикетку. Спробуйте інше фото або ручний ввід.',
		})
	}

	let payload: GeminiResponse
	try {
		payload = (await response.json()) as GeminiResponse
	} catch {
		throw createError({ statusCode: 502, statusMessage: 'ШІ повернув незрозумілу відповідь.' })
	}
	const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('')
	if (!text) {
		throw createError({ statusCode: 502, statusMessage: 'ШІ не повернув розпізнаних даних.' })
	}
	try {
		const cleaned = text
			.trim()
			.replace(/^```(?:json)?\s*/i, '')
			.replace(/\s*```$/, '')
		const suggestion = normalizeLabelSuggestion(JSON.parse(cleaned))
		if (!suggestion) throw new Error('Invalid label suggestion')
		return suggestion
	} catch {
		throw createError({ statusCode: 502, statusMessage: 'ШІ повернув неповні або некоректні дані. Спробуйте вручну.' })
	}
})
