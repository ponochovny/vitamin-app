<script setup lang="ts">
import {
	computed,
	nextTick,
	onMounted,
	shallowRef,
	useTemplateRef,
	watch,
} from 'vue'
import {
	filterProducts,
	getApproximatePortionQuantities,
	parseOptionalNutrition,
} from './diary'
import {
	isDrinkDraftUnchanged,
	normalizeDrinkTypeName,
	type DrinkKind,
	type DrinkDraftSnapshot,
	type DrinkTypeProfile,
} from './drinkType'
import {
	IRRITANT_INGREDIENT_MAX_LENGTH,
	IRRITANT_REASON_MAX_LENGTH,
	PRODUCT_COMPOSITION_MAX_ITEMS,
	parseProductComposition,
	parseProductIrritant,
} from '~/src/entities/product/irritant'
import {
	getNutritionSuggestionNotice,
	requestNutritionSuggestion,
} from '~/src/entities/product/api/suggestNutrition'
import {
	requestPlateSuggestion,
	type PlateDishSuggestion,
} from '~/src/entities/product/api/suggestPlate'
import {
	requestLabelSuggestion,
	type LabelSuggestion,
} from '~/src/entities/product/api/suggestLabel'

interface Product {
	id: string
	name: string
	quantity: number
	package_size?: number | null
	package_unit?: 'g' | 'ml' | null
	chars: {
		calories: number
		proteins: number
		fats: number
		carbs: number
		vitamins?: Record<string, number>
		unit?: 'g' | 'ml' | 'piece'
		nutritionKnown?: boolean
	}
	irritant_ingredient?: string | null
	irritant_reason?: string | null
	composition?: string[]
}

type ProductUnit = 'g' | 'ml' | 'piece'

const props = defineProps<{
	products: Product[]
	recentFoods: Array<{ productId: string; quantity: number }>
	drinkTypes: DrinkTypeProfile[]
	pending: boolean
	requestError: string
}>()

const emit = defineEmits<{
	food: [entry: { productId: string; quantity: number }]
	createFood: [
		entry: {
			name: string
			unit: ProductUnit
			referenceQuantity: number
			quantity: number
			nutrition: {
				calories: number
				proteins: number
				fats: number
				carbs: number
			} | null
			composition: string[]
			packageSize: number | null
			packageUnit: 'g' | 'ml' | null
			idempotencyKey: string
		},
	]
	drink: [
		entry: {
			kind: DrinkKind
			volumeMl: number
			drinkTypeId: string | null
			name: string | null
			irritant: { ingredient: string; reason: string } | null
		},
		onTypeSaved?: (id: string) => void,
	]
	editProduct: [product: Product]
}>()

const mode = shallowRef<'food' | 'drink'>('food')
const creatingProduct = shallowRef(false)
const productId = shallowRef('')
const productSearch = shallowRef('')
const quantity = shallowRef<number | ''>('')
const newProductName = shallowRef('')
const newProductUnit = shallowRef<ProductUnit>('piece')
const newProductQuantity = shallowRef<number | ''>(1)
const newProductCalories = shallowRef('')
const newProductProteins = shallowRef('')
const newProductFats = shallowRef('')
const newProductCarbs = shallowRef('')
const newProductComposition = shallowRef('')
const nutritionSuggestionPending = shallowRef(false)
const nutritionSuggestionNotice = shallowRef('')
const nutritionValueUnit = shallowRef<ProductUnit | null>(null)
const nutritionSuggestionRequestId = shallowRef(0)
const platePhotoInput = useTemplateRef<HTMLInputElement>('platePhotoInput')
const platePhotoPending = shallowRef(false)
const platePhotoError = shallowRef('')
const plateConsentRequired = shallowRef(false)
const plateSuggestions = shallowRef<PlateDishSuggestion[]>([])
const plateConsentGranted = shallowRef(false)
const plateConsentLoaded = shallowRef(false)
const labelPhotoInput = useTemplateRef<HTMLInputElement>('labelPhotoInput')
const labelPhotoPending = shallowRef(false)
const labelPhotoError = shallowRef('')
const labelConsentRequired = shallowRef(false)
const labelSuggestionNotice = shallowRef('')
const labelSuggestionRequestId = shallowRef(0)
const packageSizeDraft = shallowRef<number | ''>('')
const packageUnitDraft = shallowRef<'g' | 'ml'>('g')
const nutritionDetails = useTemplateRef<HTMLDetailsElement>('nutritionDetails')
const newProductRequestId = shallowRef('')
const formError = shallowRef('')
const newProductForm = useTemplateRef<HTMLFormElement>('newProductForm')
const addProductButtonContainer = useTemplateRef<HTMLDivElement>(
	'addProductButtonContainer',
)
const drinkKind = shallowRef<'water' | 'coffee' | 'tea' | 'milk' | 'other'>(
	'water',
)
const drinkTypeId = shallowRef('')
const drinkTypeName = shallowRef('')
const irritantMarked = shallowRef(false)
const irritantIngredient = shallowRef('')
const irritantReason = shallowRef('')
const drinkDraftRevision = shallowRef(0)
const drinkError = shallowRef('')
const volumePreset = shallowRef('300')
const volumeMl = shallowRef<number | ''>(300)

const selectedProduct = computed(() =>
	props.products.find((product) => product.id === productId.value),
)
const selectedProductPortions = computed(() => {
	const product = selectedProduct.value
	return product
		? getApproximatePortionQuantities(
				product.quantity,
				product.chars.unit ?? 'g',
			)
		: []
})
const matchingProducts = computed(() => {
	return filterProducts(props.products, productSearch.value)
})
const recentProducts = computed(() =>
	props.recentFoods.flatMap((entry) => {
		const product = props.products.find((item) => item.id === entry.productId)
		return product ? [{ product, quantity: entry.quantity }] : []
	}),
)
const newProductReferenceQuantity = computed(() =>
	newProductUnit.value === 'piece' ? 1 : 100,
)
const newProductUnitLabel = computed(
	() => ({ g: 'г', ml: 'мл', piece: 'шт.' })[newProductUnit.value],
)
const newProductPortions = computed(() =>
	getApproximatePortionQuantities(
		newProductReferenceQuantity.value,
		newProductUnit.value,
	),
)
const preview = computed(() => {
	if (
		!selectedProduct.value ||
		selectedProduct.value.chars.nutritionKnown === false ||
		!Number(quantity.value)
	)
		return null
	return {
		calories:
			(selectedProduct.value.chars.calories * Number(quantity.value)) /
			selectedProduct.value.quantity,
		proteins:
			(selectedProduct.value.chars.proteins * Number(quantity.value)) /
			selectedProduct.value.quantity,
	}
})
const drinkLabel = computed(
	() =>
		({
			water: 'воду',
			coffee: 'каву',
			tea: 'чай',
			milk: 'молоко',
			other: 'напій',
		})[drinkKind.value],
)
const drinkTypesForKind = computed(() =>
	props.drinkTypes.filter((type) => type.kind === drinkKind.value),
)
const selectedDrinkType = computed(() =>
	props.drinkTypes.find(
		(type) => type.id === drinkTypeId.value && type.kind === drinkKind.value,
	),
)

function getDrinkDraftSnapshot(): DrinkDraftSnapshot {
	return {
		revision: drinkDraftRevision.value,
		kind: drinkKind.value,
		drinkTypeId: drinkTypeId.value,
		drinkTypeName: drinkTypeName.value,
		irritantMarked: irritantMarked.value,
		irritantIngredient: irritantIngredient.value,
		irritantReason: irritantReason.value,
	}
}

watch(
	[
		drinkKind,
		drinkTypeId,
		drinkTypeName,
		irritantMarked,
		irritantIngredient,
		irritantReason,
	],
	() => {
		drinkDraftRevision.value += 1
	},
)

watch(
	() => props.products,
	(products) => {
		const firstProduct = products[0]
		if (!firstProduct) return
		if (!products.some((product) => product.id === productId.value)) {
			productId.value = firstProduct.id
			quantity.value = firstProduct.quantity
		}
	},
	{ immediate: true },
)

watch(
	() => [newProductName.value.trim(), newProductComposition.value],
	() => {
		nutritionSuggestionNotice.value = ''
	},
)

watch(newProductUnit, (unit, previousUnit) => {
	if (nutritionValueUnit.value === unit) return
	if (nutritionValueUnit.value === previousUnit) {
		clearNewProductNutrition()
	}
	nutritionValueUnit.value = null
	nutritionSuggestionNotice.value = ''
})

watch(matchingProducts, (matches) => {
	if (
		productId.value &&
		!matches.some((product) => product.id === productId.value)
	) {
		productId.value = ''
		quantity.value = ''
	}
})

onMounted(() => {
	void loadPlateConsent()
})

async function loadPlateConsent() {
	const user = useSupabaseUser()
	const userId = user.value?.sub
	if (!userId) {
		plateConsentLoaded.value = true
		return
	}
	const supabase = useSupabaseClient()
	const { data } = await supabase
		.from('profiles')
		.select('consent_photos')
		.eq('id', userId)
		.maybeSingle()
	plateConsentGranted.value = data?.consent_photos === true
	plateConsentRequired.value = !plateConsentGranted.value
	plateConsentLoaded.value = true
}

watch(
	() => {
		const type = selectedDrinkType.value
		return {
			id: type?.id ?? null,
			irritantIngredient: type?.irritant_ingredient ?? '',
			irritantReason: type?.irritant_reason ?? '',
		}
	},
	(type, previousType) => {
		const hasDirtyDraft =
			irritantMarked.value !== Boolean(previousType.irritantIngredient) ||
			irritantIngredient.value !== previousType.irritantIngredient ||
			irritantReason.value !== previousType.irritantReason

		if (type.id !== previousType.id || !hasDirtyDraft) {
			irritantMarked.value = Boolean(type.irritantIngredient)
			irritantIngredient.value = type.irritantIngredient
			irritantReason.value = type.irritantReason
		}
		drinkError.value = ''
	},
)

function unitLabel(product: Product) {
	return { g: 'г', ml: 'мл', piece: 'шт.' }[product.chars.unit ?? 'g']
}

function selectProduct(id: string, recentQuantity?: number) {
	const product = props.products.find((item) => item.id === id)
	if (!product) return
	productId.value = id
	quantity.value = recentQuantity ?? product.quantity
	productSearch.value = ''
}

async function startNewProduct() {
	nutritionSuggestionRequestId.value += 1
	nutritionSuggestionPending.value = false
	labelSuggestionRequestId.value += 1
	labelPhotoPending.value = false
	nutritionValueUnit.value = null
	newProductName.value = productSearch.value.trim()
	newProductUnit.value = 'piece'
	newProductQuantity.value = 1
	clearNewProductNutrition()
	newProductComposition.value = ''
	packageSizeDraft.value = ''
	packageUnitDraft.value = 'g'
	nutritionSuggestionNotice.value = ''
	labelPhotoError.value = ''
	labelConsentRequired.value = false
	labelSuggestionNotice.value = ''
	formError.value = ''
	newProductRequestId.value =
		globalThis.crypto?.randomUUID?.() ??
		`product-${Date.now()}-${Math.random().toString(36).slice(2)}`
	creatingProduct.value = true
	await nextTick()
	newProductForm.value?.querySelector<HTMLInputElement>('input')?.focus()
}

async function cancelNewProduct() {
	nutritionSuggestionRequestId.value += 1
	nutritionSuggestionPending.value = false
	labelSuggestionRequestId.value += 1
	labelPhotoPending.value = false
	creatingProduct.value = false
	formError.value = ''
	newProductRequestId.value = ''
	await nextTick()
	addProductButtonContainer.value?.querySelector('button')?.focus()
}

function applyVolumePreset() {
	if (volumePreset.value !== 'custom')
		volumeMl.value = Number(volumePreset.value)
}

async function analyzePlatePhoto(event: Event) {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	input.value = ''
	if (!file) return
	if (!file.type.startsWith('image/')) {
		platePhotoError.value = 'Оберіть зображення тарілки.'
		return
	}
	if (file.size > 12 * 1024 * 1024) {
		platePhotoError.value = 'Фото занадто велике. Оберіть зображення до 12 МБ.'
		return
	}
	platePhotoPending.value = true
	platePhotoError.value = ''
	plateConsentRequired.value = false
	plateSuggestions.value = []
	try {
		const image = await resizeImageForRecognition(file)
		const result = await requestPlateSuggestion(image)
		plateSuggestions.value = result.dishes
		if (!result.dishes.length) {
			platePhotoError.value =
				'Не вдалося впізнати страву. Спробуйте інше фото або ручний ввод.'
		}
	} catch (cause) {
		const fetchError = cause as {
			statusCode?: number
			status?: number
			data?: { statusCode?: number; statusMessage?: string }
			message?: string
		}
		const statusCode =
			fetchError.statusCode ?? fetchError.status ?? fetchError.data?.statusCode
		const message = fetchError.data?.statusMessage ?? fetchError.message ?? ''
		plateConsentRequired.value = statusCode === 403 || message.includes('згоду')
		platePhotoError.value = plateConsentRequired.value
			? 'Надайте згоду на розпізнавання фото в налаштуваннях акаунта.'
			: 'Не вдалося розпізнати фото. Спробуйте ще раз або введіть страву вручну.'
	} finally {
		platePhotoPending.value = false
	}
}

function resizeImageForRecognition(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onerror = () => reject(new Error('Не вдалося прочитати фото.'))
		reader.onload = () => {
			const image = new Image()
			image.onerror = () => reject(new Error('Не вдалося відкрити фото.'))
			image.onload = () => {
				const scale = Math.min(1, 1600 / Math.max(image.width, image.height))
				const canvas = document.createElement('canvas')
				canvas.width = Math.max(1, Math.round(image.width * scale))
				canvas.height = Math.max(1, Math.round(image.height * scale))
				const context = canvas.getContext('2d')
				if (!context) {
					reject(new Error('Не вдалося обробити фото.'))
					return
				}
				context.drawImage(image, 0, 0, canvas.width, canvas.height)
				resolve(canvas.toDataURL('image/jpeg', 0.82))
			}
			image.src = String(reader.result)
		}
		reader.readAsDataURL(file)
	})
}

async function analyzeLabelPhoto(event: Event) {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	input.value = ''
	if (!file) return
	if (!file.type.startsWith('image/')) {
		labelPhotoError.value = 'Оберіть фото етикетки.'
		return
	}
	if (file.size > 12 * 1024 * 1024) {
		labelPhotoError.value = 'Фото занадто велике. Оберіть зображення до 12 МБ.'
		return
	}
	const requestId = ++labelSuggestionRequestId.value
	labelPhotoPending.value = true
	labelPhotoError.value = ''
	labelConsentRequired.value = false
	labelSuggestionNotice.value = ''
	try {
		const image = await resizeImageForRecognition(file)
		const suggestion: LabelSuggestion = await requestLabelSuggestion(image)
		if (requestId !== labelSuggestionRequestId.value) return
		applyLabelSuggestion(suggestion)
	} catch (cause) {
		if (requestId !== labelSuggestionRequestId.value) return
		const fetchError = cause as {
			statusCode?: number
			status?: number
			data?: { statusCode?: number; statusMessage?: string }
			message?: string
		}
		const statusCode =
			fetchError.statusCode ?? fetchError.status ?? fetchError.data?.statusCode
		const message = fetchError.data?.statusMessage ?? fetchError.message ?? ''
		labelConsentRequired.value = statusCode === 403 || message.includes('згоду')
		labelPhotoError.value = labelConsentRequired.value
			? 'Надайте згоду на розпізнавання фото в налаштуваннях акаунта.'
			: 'Не вдалося розпізнати етикетку. Спробуйте ще раз або введіть дані вручну.'
	} finally {
		if (requestId === labelSuggestionRequestId.value) {
			labelPhotoPending.value = false
		}
	}
}

function applyLabelSuggestion(suggestion: LabelSuggestion) {
	newProductName.value = suggestion.name
	newProductComposition.value = suggestion.composition.join(', ')
	packageSizeDraft.value = suggestion.packageSize?.quantity ?? ''
	packageUnitDraft.value = suggestion.packageSize?.unit ?? 'g'
	const nutritionUnit = suggestion.nutritionUnit ?? suggestion.packageSize?.unit
	nutritionValueUnit.value = suggestion.nutrition
		? (nutritionUnit ?? null)
		: null
	nutritionSuggestionNotice.value = ''
	if (nutritionUnit) {
		newProductUnit.value = nutritionUnit
		newProductQuantity.value = 100
	}
	if (suggestion.nutrition) {
		newProductCalories.value = String(suggestion.nutrition.calories)
		newProductProteins.value = String(suggestion.nutrition.proteins)
		newProductFats.value = String(suggestion.nutrition.fats)
		newProductCarbs.value = String(suggestion.nutrition.carbs)
	} else {
		clearNewProductNutrition()
	}
	plateSuggestions.value = []
	labelSuggestionNotice.value = `Пропозицію заповнено · впевненість ${suggestion.confidence === 'high' ? 'висока' : suggestion.confidence === 'medium' ? 'середня' : 'низька'}. Перевірте назву, склад і кожне значення перед збереженням.`
	if (!suggestion.nutrition) {
		labelSuggestionNotice.value +=
			' Харчову цінність не вдалося надійно прочитати.'
	}
	if (!nutritionDetails.value) {
		void nextTick(() => {
			if (nutritionDetails.value) nutritionDetails.value.open = true
		})
	} else {
		nutritionDetails.value.open = true
	}
}

function applyPlateSuggestion(dish: PlateDishSuggestion) {
	creatingProduct.value = true
	newProductName.value = dish.name
	newProductUnit.value = 'g'
	newProductQuantity.value = dish.portionGrams
	newProductComposition.value = dish.ingredients.join(', ')
	clearNewProductNutrition()
	plateSuggestions.value = []
	platePhotoError.value = ''
	void nextTick(() => {
		newProductForm.value?.querySelector<HTMLInputElement>('input')?.focus()
	})
}

function resetDrinkType() {
	drinkTypeId.value = ''
	drinkTypeName.value =
		drinkKind.value === 'coffee'
			? 'Кава'
			: drinkKind.value === 'tea'
				? 'Чай'
				: drinkKind.value === 'milk'
					? 'Молоко'
					: ''
	irritantMarked.value = false
	irritantIngredient.value = ''
	irritantReason.value = ''
	drinkError.value = ''
}

function formatNumber(value: number) {
	return new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 1 }).format(
		value,
	)
}

function clearNewProductNutrition() {
	newProductCalories.value = ''
	newProductProteins.value = ''
	newProductFats.value = ''
	newProductCarbs.value = ''
	nutritionValueUnit.value = null
}

async function suggestNewProductNutrition() {
	const name = newProductName.value.trim()
	const compositionInput = newProductComposition.value
	if (!name) {
		formError.value = 'Спочатку вкажіть назву страви.'
		return
	}
	if (nutritionSuggestionPending.value) return

	const composition = parseProductComposition(compositionInput)
	if (!composition.valid) {
		formError.value =
			composition.reason === 'too-many'
				? `Укажіть не більше ${PRODUCT_COMPOSITION_MAX_ITEMS} компонентів складу.`
				: 'Перевірте довжину кожного компонента складу.'
		return
	}

	const requestId = nutritionSuggestionRequestId.value + 1
	nutritionSuggestionRequestId.value = requestId
	const requestedUnit = newProductUnit.value
	const requestedQuantity = newProductReferenceQuantity.value
	const requestedNutrition = {
		calories: newProductCalories.value,
		proteins: newProductProteins.value,
		fats: newProductFats.value,
		carbs: newProductCarbs.value,
	}
	nutritionSuggestionPending.value = true
	formError.value = ''
	nutritionSuggestionNotice.value = ''
	try {
		const suggestion = await requestNutritionSuggestion({
			name,
			quantity: requestedQuantity,
			unit: requestedUnit,
			composition: composition.value,
		})
		if (
			requestId !== nutritionSuggestionRequestId.value ||
			!creatingProduct.value
		)
			return
		if (
			newProductName.value.trim() !== name ||
			newProductUnit.value !== requestedUnit ||
			newProductReferenceQuantity.value !== requestedQuantity ||
			newProductComposition.value !== compositionInput ||
			newProductCalories.value !== requestedNutrition.calories ||
			newProductProteins.value !== requestedNutrition.proteins ||
			newProductFats.value !== requestedNutrition.fats ||
			newProductCarbs.value !== requestedNutrition.carbs
		) {
			formError.value =
				'Дані змінилися під час запиту. Повторіть запит, щоб отримати актуальну оцінку.'
			return
		}
		newProductCalories.value = String(suggestion.calories)
		newProductProteins.value = String(suggestion.proteins)
		newProductFats.value = String(suggestion.fats)
		newProductCarbs.value = String(suggestion.carbs)
		nutritionValueUnit.value = requestedUnit
		nutritionSuggestionNotice.value = getNutritionSuggestionNotice(
			suggestion.confidence,
		)
		if (nutritionDetails.value) nutritionDetails.value.open = true
	} catch (cause) {
		if (requestId === nutritionSuggestionRequestId.value) {
			formError.value =
				cause instanceof Error
					? cause.message
					: 'Не вдалося отримати пропозицію ШІ. Можна ввести значення вручну.'
		}
	} finally {
		if (requestId === nutritionSuggestionRequestId.value) {
			nutritionSuggestionPending.value = false
		}
	}
}

function submitFood() {
	const selectedQuantity = Number(quantity.value)
	if (
		!selectedProduct.value ||
		!props.products.some(
			(product) => product.id === selectedProduct.value?.id,
		) ||
		!Number.isFinite(selectedQuantity) ||
		selectedQuantity <= 0
	)
		return
	emit('food', {
		productId: selectedProduct.value.id,
		quantity: selectedQuantity,
	})
}

function submitNewProduct() {
	console.log('submitNewProduct called')
	if (nutritionSuggestionPending.value) {
		nutritionSuggestionRequestId.value += 1
		nutritionSuggestionPending.value = false
	}
	const name = newProductName.value.trim()
	const selectedQuantity = Number(newProductQuantity.value)
	if (!name || !Number.isFinite(selectedQuantity) || selectedQuantity <= 0) {
		formError.value = 'Вкажіть назву та кількість, більшу за нуль.'
		return
	}

	const parsedNutrition = parseOptionalNutrition({
		calories: newProductCalories.value,
		proteins: newProductProteins.value,
		fats: newProductFats.value,
		carbs: newProductCarbs.value,
	})
	if (!parsedNutrition.valid) {
		formError.value =
			parsedNutrition.reason === 'partial'
				? 'Укажіть усі чотири значення харчової цінності або залиште поля порожніми.'
				: 'Значення харчової цінності мають бути невід’ємними числами.'
		return
	}
	const parsedComposition = parseProductComposition(newProductComposition.value)
	if (!parsedComposition.valid) {
		formError.value =
			parsedComposition.reason === 'too-many'
				? `Укажіть не більше ${PRODUCT_COMPOSITION_MAX_ITEMS} компонентів складу.`
				: 'Перевірте довжину кожного компонента складу.'
		return
	}
	const packageSize =
		packageSizeDraft.value === '' ? null : Number(packageSizeDraft.value)
	if (
		packageSize !== null &&
		(!Number.isFinite(packageSize) || packageSize <= 0)
	) {
		formError.value = 'Розмір упаковки має бути більшим за нуль.'
		return
	}

	formError.value = ''
	emit('createFood', {
		name,
		unit: newProductUnit.value,
		referenceQuantity: newProductReferenceQuantity.value,
		quantity: selectedQuantity,
		nutrition: parsedNutrition.nutrition,
		composition: parsedComposition.value,
		packageSize,
		packageUnit: packageSize === null ? null : packageUnitDraft.value,
		idempotencyKey: newProductRequestId.value,
	})
}

function submitDrink() {
	const selectedVolume = Number(volumeMl.value)
	if (!Number.isFinite(selectedVolume) || selectedVolume <= 0) {
		drinkError.value = 'Вкажіть об’єм, більший за нуль.'
		return
	}

	if (drinkKind.value === 'water') {
		emit('drink', {
			kind: 'water',
			volumeMl: selectedVolume,
			drinkTypeId: null,
			name: null,
			irritant: null,
		})
		return
	}

	const normalizedName = normalizeDrinkTypeName(
		selectedDrinkType.value?.name ?? drinkTypeName.value,
	)
	if (!normalizedName.name) {
		drinkError.value = 'Вкажіть назву виду напою.'
		return
	}
	if (
		!selectedDrinkType.value &&
		props.drinkTypes.some(
			(type) =>
				normalizeDrinkTypeName(type.name).nameKey === normalizedName.nameKey,
		)
	) {
		drinkError.value = 'Цей вид уже є у списку. Оберіть його вище.'
		return
	}

	const irritantResult = parseProductIrritant(
		irritantMarked.value ? irritantIngredient.value : '',
		irritantMarked.value ? irritantReason.value : '',
	)
	if (!irritantResult.valid) {
		drinkError.value =
			irritantResult.reason === 'incomplete'
				? 'Укажіть інгредієнт і причину помітки.'
				: 'Перевірте довжину полів помітки про подразник.'
		return
	}

	drinkError.value = ''
	const submittedDraft = getDrinkDraftSnapshot()
	emit(
		'drink',
		{
			kind: drinkKind.value,
			volumeMl: selectedVolume,
			drinkTypeId: selectedDrinkType.value?.id ?? null,
			name: normalizedName.name,
			irritant: irritantResult.value,
		},
		(id) => {
			if (isDrinkDraftUnchanged(submittedDraft, getDrinkDraftSnapshot())) {
				drinkTypeId.value = id
			}
		},
	)
}
</script>

<template>
	<section class="space-y-4" aria-label="Швидкий запис">
		<div class="grid grid-cols-2 gap-2">
			<button
				type="button"
				class="rounded-lg border p-3 text-left font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				:class="mode === 'food' ? 'border-primary bg-muted' : ''"
				:aria-pressed="mode === 'food'"
				@click="mode = 'food'"
			>
				Їжа
				<span class="mt-1 block text-xs font-normal text-muted-foreground"
					>Записати продукт</span
				>
			</button>
			<button
				type="button"
				class="rounded-lg border p-3 text-left font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				:class="mode === 'drink' ? 'border-primary bg-muted' : ''"
				:aria-pressed="mode === 'drink'"
				@click="mode = 'drink'"
			>
				Напій
				<span class="mt-1 block text-xs font-normal text-muted-foreground"
					>Вода, кава, чай та інші напої</span
				>
			</button>
		</div>

		<section
			v-if="mode === 'food' && !creatingProduct"
			class="space-y-3 rounded-2xl border border-border p-3"
		>
			<div class="flex items-start justify-between gap-3">
				<div>
					<p class="text-sm font-semibold">Розпізнати тарілку</p>
					<p class="mt-1 text-xs leading-5 text-muted-foreground">
						Фото надійде до ШІ лише для пропозиції. Вибір і порцію потрібно
						підтвердити.
					</p>
				</div>
				<label
					class="flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border border-primary px-3 text-sm font-semibold text-primary"
				>
					{{ platePhotoPending ? 'Розпізнаю…' : 'Сфотографувати' }}
					<input
						ref="platePhotoInput"
						type="file"
						accept="image/jpeg,image/png,image/webp"
						capture="environment"
						class="sr-only"
						:disabled="platePhotoPending || !plateConsentGranted"
						@change="analyzePlatePhoto"
					/>
				</label>
			</div>
			<p
				v-if="plateConsentLoaded && !plateConsentGranted"
				class="text-sm text-amber-950"
			>
				Для розпізнавання потрібно окреме підтвердження.
				<NuxtLink
					to="/account"
					class="font-semibold underline underline-offset-2"
				>
					Надати згоду в акаунті
				</NuxtLink>
			</p>
			<p v-if="platePhotoError" role="alert" class="text-sm text-destructive">
				{{ platePhotoError }}
				<NuxtLink
					v-if="plateConsentRequired"
					to="/account"
					class="ml-1 inline underline underline-offset-2"
				>
					Відкрити налаштування
				</NuxtLink>
			</p>
			<div v-if="plateSuggestions.length" class="space-y-2">
				<button
					v-for="dish in plateSuggestions"
					:key="`${dish.name}-${dish.portionGrams}`"
					type="button"
					class="w-full rounded-xl border border-border p-3 text-left hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					@click="applyPlateSuggestion(dish)"
				>
					<span class="block font-semibold">{{ dish.name }}</span>
					<span class="mt-1 block text-xs text-muted-foreground">
						{{ dish.portionLabel }} порція · ≈{{
							formatNumber(dish.portionGrams)
						}}
						г · впевненість:
						{{
							dish.confidence === 'high'
								? 'висока'
								: dish.confidence === 'medium'
									? 'середня'
									: 'низька'
						}}
					</span>
					<span
						v-if="dish.ingredients.length"
						class="mt-1 block text-xs text-muted-foreground"
					>
						{{ dish.ingredients.join(', ') }}
					</span>
				</button>
			</div>
		</section>

		<div v-if="mode === 'food' && creatingProduct" class="space-y-4">
			<button
				type="button"
				class="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				:disabled="pending"
				@click="cancelNewProduct"
			>
				Назад до списку продуктів
			</button>
			<div>
				<h3 class="font-semibold">Додати продукт та записати порцію</h3>
				<p class="mt-1 text-sm text-muted-foreground">
					Назва, одиниця виміру та кількість обов’язкові. Нову страву буде
					збережено для наступних записів.
				</p>
			</div>
			<form
				ref="newProductForm"
				class="space-y-3"
				@submit.prevent="submitNewProduct"
			>
				<section class="space-y-3 rounded-2xl border border-border p-3">
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="text-sm font-semibold">Розпізнати етикетку</p>
							<p class="mt-1 text-xs leading-5 text-muted-foreground">
								Назва, склад, харчова цінність і розмір упаковки — лише
								пропозиція для перевірки.
							</p>
						</div>
						<label
							class="flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border border-primary px-3 text-sm font-semibold text-primary"
						>
							{{ labelPhotoPending ? 'Розпізнаю…' : 'Сфотографувати' }}
							<input
								ref="labelPhotoInput"
								type="file"
								accept="image/jpeg,image/png,image/webp"
								capture="environment"
								class="sr-only"
								:disabled="labelPhotoPending || !plateConsentGranted"
								@change="analyzeLabelPhoto"
							/>
						</label>
					</div>
					<p
						v-if="plateConsentLoaded && !plateConsentGranted"
						class="text-sm text-amber-950"
					>
						Для розпізнавання потрібна згода.
						<NuxtLink
							to="/account"
							class="font-semibold underline underline-offset-2"
						>
							Надати згоду в акаунті
						</NuxtLink>
					</p>
					<p
						v-if="labelPhotoError"
						role="alert"
						class="text-sm text-destructive"
					>
						{{ labelPhotoError }}
						<NuxtLink
							v-if="labelConsentRequired"
							to="/account"
							class="ml-1 inline underline underline-offset-2"
						>
							Відкрити налаштування
						</NuxtLink>
					</p>
					<p
						v-if="labelSuggestionNotice"
						role="status"
						class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
					>
						{{ labelSuggestionNotice }}
					</p>
				</section>
				<label class="block space-y-1 text-sm font-medium">
					<span>Назва продукту</span>
					<Input
						v-model="newProductName"
						maxlength="120"
						placeholder="Наприклад, млинці з сиром"
						required
					/>
				</label>
				<div class="grid grid-cols-2 gap-3">
					<label class="block space-y-1 text-sm font-medium">
						<span>Одиниця виміру</span>
						<select
							v-model="newProductUnit"
							class="h-10 min-h-11 w-full rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						>
							<option value="piece">Штуках</option>
							<option value="g">Грамах</option>
							<option value="ml">Мілілітрах</option>
						</select>
					</label>
					<label class="block space-y-1 text-sm font-medium">
						<span>З’їдено</span>
						<Input
							v-model="newProductQuantity"
							type="number"
							min="0.1"
							step="any"
							required
						/>
					</label>
				</div>
				<div class="space-y-2">
					<p class="text-sm font-medium">Швидкий вибір порції · приблизно</p>
					<div
						class="flex flex-wrap gap-2"
						role="group"
						aria-label="Приблизний розмір порції"
					>
						<button
							v-for="portion in newProductPortions"
							:key="portion"
							type="button"
							class="min-h-11 rounded-full border border-border px-3 py-2 text-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:aria-pressed="Number(newProductQuantity) === portion"
							@click="newProductQuantity = portion"
						>
							{{ formatNumber(portion) }} {{ newProductUnitLabel }}
						</button>
					</div>
					<p class="text-xs text-muted-foreground">
						{{
							newProductUnit === 'piece'
								? 'Оберіть 1 або 2 штуки.'
								: `Варіанти розраховано від довідкових 100 ${newProductUnitLabel}.`
						}}
						Кількість можна змінити вручну.
					</p>
				</div>
				<div class="space-y-2">
					<Button
						type="button"
						variant="outline"
						class="min-h-11 w-full"
						:disabled="pending || nutritionSuggestionPending"
						@click="suggestNewProductNutrition"
					>
						{{
							nutritionSuggestionPending
								? 'Запитуємо ШІ…'
								: 'Запропонувати харчову цінність з ШІ'
						}}
					</Button>
					<p class="text-xs text-muted-foreground">
						ШІ запропонує оцінку для довідкової кількості. Перевірте та
						відредагуйте значення перед збереженням.
					</p>
					<p
						v-if="nutritionSuggestionNotice"
						role="status"
						class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
					>
						{{ nutritionSuggestionNotice }}
					</p>
				</div>
				<details
					ref="nutritionDetails"
					class="rounded-lg border border-border px-3 py-2.5"
				>
					<summary
						class="flex min-h-11 cursor-pointer items-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						Склад та харчова цінність, якщо відомі
					</summary>
					<label class="mt-3 block space-y-1 text-sm font-medium">
						<span>Склад, необов’язково</span>
						<textarea
							v-model="newProductComposition"
							rows="2"
							placeholder="Наприклад: молоко, овес, сіль"
							class="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						/>
						<span class="block text-xs font-normal text-muted-foreground">
							Склад допоможе уточнити пропозицію, але його можна не вказувати.
						</span>
					</label>
					<div class="mt-3 grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
						<label class="block space-y-1 text-sm font-medium">
							<span>Розмір упаковки, необов’язково</span>
							<Input
								v-model="packageSizeDraft"
								type="number"
								min="0.1"
								step="any"
								placeholder="Наприклад, 500"
							/>
						</label>
						<label class="block space-y-1 text-sm font-medium">
							<span>Од.</span>
							<select
								v-model="packageUnitDraft"
								class="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
							>
								<option value="g">г</option>
								<option value="ml">мл</option>
							</select>
						</label>
					</div>
					<p class="mt-2 text-xs text-muted-foreground">
						На {{ newProductReferenceQuantity }} {{ newProductUnitLabel }}. Якщо
						значення невідомі, залиште всі поля порожніми — ми не вважатимемо
						калорійність страви нульовою.
					</p>
					<div class="mt-3 grid grid-cols-2 gap-3">
						<label class="space-y-1 text-sm">
							<span class="block">Калорії, ккал</span>
							<Input
								v-model="newProductCalories"
								type="text"
								inputmode="decimal"
								placeholder="Наприклад, 6,7"
							/>
						</label>
						<label class="space-y-1 text-sm">
							<span class="block">Білки, г</span>
							<Input
								v-model="newProductProteins"
								type="text"
								inputmode="decimal"
								placeholder="Наприклад, 6,7"
							/>
						</label>
						<label class="space-y-1 text-sm">
							<span class="block">Жири, г</span>
							<Input
								v-model="newProductFats"
								type="text"
								inputmode="decimal"
								placeholder="Наприклад, 6,7"
							/>
						</label>
						<label class="space-y-1 text-sm">
							<span class="block">Вуглеводи, г</span>
							<Input
								v-model="newProductCarbs"
								type="text"
								inputmode="decimal"
								placeholder="Наприклад, 6,7"
							/>
						</label>
					</div>
				</details>
				<p v-if="formError" role="alert" class="text-sm text-destructive">
					{{ formError }}
				</p>
				<p
					v-if="requestError"
					role="alert"
					class="text-sm text-destructive"
				>
					{{ requestError }}
				</p>
				<Button type="submit" class="min-h-11 w-full" :disabled="pending">
					{{ pending ? 'Зберігаю…' : 'Зберегти страву та запис' }}
				</Button>
			</form>
		</div>

		<form
			v-else-if="mode === 'food'"
			class="space-y-3"
			@submit.prevent="submitFood"
		>
			<div v-if="recentProducts.length" class="space-y-2">
				<p class="text-sm font-medium">Нещодавно записували</p>
				<div class="flex flex-wrap gap-2">
					<div
						v-for="entry in recentProducts"
						:key="entry.product.id"
						class="flex items-center gap-1"
					>
						<button
							type="button"
							class="min-h-11 rounded-full border border-border px-3 py-2 text-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:class="
								productId === entry.product.id ? 'border-primary bg-muted' : ''
							"
							:aria-pressed="productId === entry.product.id"
							@click="selectProduct(entry.product.id, entry.quantity)"
						>
							{{ entry.product.name }} · {{ formatNumber(entry.quantity) }}
							{{ unitLabel(entry.product) }}
							<span
								v-if="entry.product.irritant_ingredient"
								class="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-950"
							>
								Можливий подразник
							</span>
						</button>
						<button
							v-if="entry.product.irritant_ingredient"
							type="button"
							class="min-h-11 min-w-11 rounded-full border border-amber-300 text-sm font-bold text-amber-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:aria-label="`Пояснення помітки про подразник у продукті ${entry.product.name}: ${entry.product.irritant_ingredient}`"
							@click="emit('editProduct', entry.product)"
						>
							<span aria-hidden="true">i</span>
						</button>
					</div>
				</div>
			</div>
			<label class="block space-y-1 text-sm font-medium">
				<span>Знайти продукт</span>
				<Input
					v-model="productSearch"
					type="search"
					placeholder="Наприклад, яблуко"
				/>
			</label>
			<div
				class="max-h-44 space-y-1 overflow-y-auto rounded-md border border-border p-1"
				role="group"
				aria-label="Продукти"
			>
				<div
					v-for="product in matchingProducts"
					:key="product.id"
					class="flex gap-1"
				>
					<button
						type="button"
						:aria-pressed="productId === product.id"
						class="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded px-3 py-2 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						:class="productId === product.id ? 'bg-muted font-semibold' : ''"
						@click="selectProduct(product.id)"
					>
						<span class="truncate">{{ product.name }}</span>
						<span
							v-if="product.irritant_ingredient"
							class="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-950"
						>
							Можливий подразник
						</span>
					</button>
					<button
						v-if="product.irritant_ingredient"
						type="button"
						class="min-h-11 min-w-11 rounded border border-amber-300 text-sm font-bold text-amber-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						:aria-label="`Пояснення помітки про подразник у продукті ${product.name}: ${product.irritant_ingredient}`"
						@click="emit('editProduct', product)"
					>
						<span aria-hidden="true">i</span>
					</button>
				</div>
				<p
					v-if="!matchingProducts.length"
					role="status"
					class="px-3 py-2 text-sm text-muted-foreground"
				>
					Нічого не знайдено.
				</p>
			</div>
			<div ref="addProductButtonContainer">
				<Button
					type="button"
					variant="outline"
					class="min-h-11 w-full"
					:disabled="pending"
					@click="startNewProduct"
				>
					Додати страву, якої немає у списку
				</Button>
			</div>
			<p v-if="selectedProduct" class="text-sm text-muted-foreground">
				<template v-if="selectedProduct.chars.nutritionKnown === false">
					Харчову цінність поки не зазначено.
				</template>
				<template v-else>
					Довідкове значення:
					{{ formatNumber(selectedProduct.chars.calories) }} ккал за
					{{ selectedProduct.quantity }} {{ unitLabel(selectedProduct) }} ·
					орієнтовне значення
				</template>
			</p>
			<Button
				v-if="selectedProduct"
				type="button"
				variant="outline"
				class="min-h-11 w-full"
				:disabled="pending"
				@click="emit('editProduct', selectedProduct)"
			>
				Довідка та редагування продукту
			</Button>
			<label class="block space-y-1 text-sm font-medium">
				<span
					>Кількість,
					{{ selectedProduct ? unitLabel(selectedProduct) : 'г' }}</span
				>
				<Input v-model="quantity" type="number" min="0.1" step="any" required />
			</label>
			<div v-if="selectedProductPortions.length" class="space-y-2">
				<p class="text-sm font-medium">Швидкий вибір порції · приблизно</p>
				<div
					class="flex flex-wrap gap-2"
					role="group"
					aria-label="Приблизний розмір порції"
				>
					<button
						v-for="portion in selectedProductPortions"
						:key="portion"
						type="button"
						class="min-h-11 rounded-full border border-border px-3 py-2 text-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						:aria-pressed="Number(quantity) === portion"
						@click="quantity = portion"
					>
						{{ formatNumber(portion) }}
						{{ selectedProduct ? unitLabel(selectedProduct) : '' }}
					</button>
				</div>
				<p
					v-if="selectedProduct && selectedProduct.chars.unit !== 'piece'"
					class="text-xs text-muted-foreground"
				>
					Варіанти розраховано від довідкової кількості
					{{ formatNumber(selectedProduct.quantity) }}
					{{ unitLabel(selectedProduct) }}. Кількість можна змінити вручну.
				</p>
				<p v-else class="text-xs text-muted-foreground">
					Оберіть приблизну кількість або введіть її вручну.
				</p>
			</div>
			<p v-if="preview" class="text-sm">
				До щоденника буде записано приблизно
				<strong>{{ formatNumber(preview.calories) }} ккал</strong> і
				{{ formatNumber(preview.proteins) }} г білка.
			</p>
			<Button
				type="submit"
				class="min-h-11 w-full"
				:disabled="pending || !selectedProduct"
			>
				{{ pending ? 'Зберігаю...' : 'Записати їжу' }}
			</Button>
		</form>

		<form v-else class="space-y-3" @submit.prevent="submitDrink">
			<label class="block space-y-1 text-sm font-medium">
				<span>Тип напою</span>
				<select
					v-model="drinkKind"
					class="h-10 min-h-11 w-full rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					@change="resetDrinkType"
				>
					<option value="water">Вода</option>
					<option value="coffee">Кава</option>
					<option value="tea">Чай</option>
					<option value="milk">Молоко</option>
					<option value="other">Інший напій</option>
				</select>
			</label>
			<template v-if="drinkKind !== 'water'">
				<label class="block space-y-1 text-sm font-medium">
					<span>Вид напою</span>
					<select
						v-model="drinkTypeId"
						class="h-10 min-h-11 w-full rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						<option value="">Додати новий вид</option>
						<option
							v-for="type in drinkTypesForKind"
							:key="type.id"
							:value="type.id"
						>
							{{ type.name }}
						</option>
					</select>
				</label>
				<label v-if="!drinkTypeId" class="block space-y-1 text-sm font-medium">
					<span>Назва виду</span>
					<Input
						v-model="drinkTypeName"
						type="text"
						maxlength="120"
						placeholder="Наприклад, зелений чай або молоко"
						required
					/>
				</label>
				<fieldset class="space-y-3 rounded-xl border border-border p-3">
					<legend class="px-1 text-sm font-semibold">Особиста помітка</legend>
					<label
						class="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium"
					>
						<input
							v-model="irritantMarked"
							type="checkbox"
							class="size-4 accent-primary"
						/>
						Позначити можливим подразником
					</label>
					<p class="text-sm text-muted-foreground">
						Помітка стосується цього виду напою. Вона не є медичним висновком.
					</p>
					<template v-if="irritantMarked">
						<label class="block space-y-1 text-sm font-medium">
							<span>Інгредієнт або компонент</span>
							<Input
								v-model="irritantIngredient"
								type="text"
								:maxlength="IRRITANT_INGREDIENT_MAX_LENGTH"
								required
							/>
						</label>
						<label class="block space-y-1 text-sm font-medium">
							<span>Чому позначено</span>
							<textarea
								v-model="irritantReason"
								class="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
								:maxlength="IRRITANT_REASON_MAX_LENGTH"
								rows="3"
								required
							/>
						</label>
					</template>
				</fieldset>
			</template>
			<label class="block space-y-1 text-sm font-medium">
				<span>Об’єм</span>
				<select
					v-model="volumePreset"
					class="h-10 min-h-11 w-full rounded-md border border-input bg-background px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					@change="applyVolumePreset"
				>
					<option value="300">Склянка — 300 мл</option>
					<option value="500">Пляшка — 500 мл</option>
					<option value="1000">Пляшка — 1 л</option>
					<option value="1500">Пляшка — 1,5 л</option>
					<option value="2000">Пляшка — 2 л</option>
					<option value="custom">Власний об’єм</option>
				</select>
			</label>
			<label
				v-if="volumePreset === 'custom'"
				class="block space-y-1 text-sm font-medium"
			>
				<span>Об’єм, мл</span>
				<Input v-model="volumeMl" type="number" min="1" step="1" required />
			</label>
			<p class="text-sm text-muted-foreground">
				До цілі зараховується лише вода. Чай, кава та інші напої залишаться у
				щоденнику, але не збільшать лічильник води.
			</p>
			<p v-if="drinkError" role="alert" class="text-sm text-destructive">
				{{ drinkError }}
			</p>
			<Button type="submit" class="min-h-11 w-full" :disabled="pending">
				{{
					pending
						? 'Зберігаю...'
						: `Записати ${drinkKind === 'water' ? drinkLabel : selectedDrinkType?.name || drinkTypeName || drinkLabel}`
				}}
			</Button>
		</form>
	</section>
</template>
