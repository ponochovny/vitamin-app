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
	BottleWine,
	Coffee,
	CupSoda,
	GlassWater,
	Leaf,
	Milk,
	Plus,
	Wine,
} from '@lucide/vue'
import {
	filterProducts,
	getApproximatePortionQuantities,
	parseOptionalNutrition,
} from './diary'
import {
	isDrinkDraftUnchanged,
	normalizeDrinkTypeName,
	type DrinkKind,
	type SelectableDrinkKind,
	type DrinkDraftSnapshot,
	type RecentDrinkPreset,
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
import ActivityQuickLog from './ActivityQuickLog.vue'

type ActivityKind = 'walk' | 'run' | 'strength' | 'yoga' | 'other'
type ActivityLevel = 1 | 2 | 3 | 4 | 5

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
	recentDrinks: RecentDrinkPreset[]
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
	activity: [entry: {
		kind: ActivityKind
		level: ActivityLevel
		durationMinutes: number | null
		entryDate: string
	}]
}>()

const mode = shallowRef<'food' | 'drink' | 'activity'>('food')
const creatingProduct = shallowRef(false)
const productId = shallowRef('')
const productSearch = shallowRef('')
const quantity = shallowRef<number | ''>('')
const manualQuantity = shallowRef(false)
const manualNewProductQuantity = shallowRef(false)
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
const initialDrinkKind =
	props.recentDrinks.find(
		(preset): preset is RecentDrinkPreset & { kind: SelectableDrinkKind } =>
			preset.kind !== 'other',
	)?.kind ?? 'water'
const drinkKind = shallowRef<SelectableDrinkKind>(initialDrinkKind)
const drinkFlow = shallowRef<'recent' | 'custom'>(
	props.recentDrinks.length ? 'recent' : 'custom',
)
const selectedRecentDrinkKey = shallowRef<string | null>(null)
const drinkSelectionInitialized = shallowRef(false)
const drinkTypeId = shallowRef('')
const drinkTypeName = shallowRef('')
const creatingDrinkType = shallowRef(false)
const irritantMarked = shallowRef(false)
const irritantIngredient = shallowRef('')
const irritantReason = shallowRef('')
const drinkDraftRevision = shallowRef(0)
const drinkError = shallowRef('')
const volumeMl = shallowRef<number | ''>(300)
const drinkKindOptions = [
	{ value: 'water', label: 'Вода', icon: GlassWater },
	{ value: 'coffee', label: 'Кава', icon: Coffee },
	{ value: 'tea', label: 'Чай', icon: Leaf },
	{ value: 'milk', label: 'Молоко', icon: Milk },
	{ value: 'alcohol', label: 'Алкоголь', icon: Wine },
] as const
const drinkVolumePresets = [
	{ value: 300, label: 'Склянка', icon: GlassWater },
	{ value: 500, label: 'Пляшка', icon: BottleWine },
	{ value: 1500, label: 'Пляшка', icon: BottleWine },
	{ value: 2000, label: 'Пляшка', icon: BottleWine },
] as const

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
const quantityIsCustom = computed(() =>
	Number(quantity.value) > 0
	&& !selectedProductPortions.value.includes(Number(quantity.value)),
)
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
const newProductQuantityIsCustom = computed(() =>
	Number(newProductQuantity.value) > 0
	&& !newProductPortions.value.includes(Number(newProductQuantity.value)),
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
			alcohol: 'алкоголь',
			other: 'напій',
		})[drinkKind.value],
)
const drinkTypesForKind = computed(() =>
	props.drinkTypes.filter((type) => type.kind === drinkKind.value),
)
const canCreateDrinkType = computed(
	() =>
		drinkKind.value === 'coffee'
		|| drinkKind.value === 'tea'
		|| drinkKind.value === 'alcohol',
)
const drinkTypeOptions = computed(() => {
	if (drinkTypesForKind.value.length) return drinkTypesForKind.value
	if (drinkKind.value === 'alcohol') return []
	return [{
		id: '',
		kind: drinkKind.value,
		name: defaultDrinkTypeName(drinkKind.value),
		irritant_ingredient: null,
		irritant_reason: null,
	}]
})
const drinkTypeCreationHint = computed(() => {
	if (!canCreateDrinkType.value || drinkTypesForKind.value.length) return ''
	if (drinkKind.value === 'coffee') {
		return 'Додайте вид кави, наприклад еспресо чи лате.'
	}
	if (drinkKind.value === 'tea') {
		return 'Додайте вид чаю, наприклад зелений чи чорний чай.'
	}
	return 'Додайте вид алкоголю, наприклад вино чи пиво.'
})
const drinkTypeNameLabel = computed(() => {
	if (drinkKind.value === 'coffee') return 'Назва виду кави'
	if (drinkKind.value === 'tea') return 'Назва виду чаю'
	return 'Назва виду алкоголю'
})
const drinkTypeNamePlaceholder = computed(() => {
	if (drinkKind.value === 'coffee') return 'Наприклад, еспресо чи лате'
	if (drinkKind.value === 'tea') return 'Наприклад, зелений чи чорний чай'
	return 'Наприклад, пиво чи вино'
})
const selectedDrinkType = computed(() =>
	props.drinkTypes.find(
		(type) => type.id === drinkTypeId.value && type.kind === drinkKind.value,
	),
)
const selectedDrinkKindOption = computed(
	() =>
		drinkKindOptions.find((option) => option.value === drinkKind.value) ??
		drinkKindOptions[0],
)
const recentDrinkCards = computed(() =>
	props.recentDrinks.map((preset) => {
		const type =
			props.drinkTypes.find(
				(item) => item.id === preset.drinkTypeId && item.kind === preset.kind,
			) ??
			props.drinkTypes.find(
				(item) =>
					item.kind === preset.kind &&
					preset.name &&
					normalizeDrinkTypeName(item.name).nameKey ===
						normalizeDrinkTypeName(preset.name).nameKey,
			)
		const kindOption = drinkKindOptions.find(
			(option) => option.value === preset.kind,
		)
		return {
			...preset,
			key: `${preset.kind}:${preset.drinkTypeId ?? preset.name ?? ''}:${preset.volumeMl}`,
			title:
				preset.kind === 'water'
					? kindOption?.label ?? 'Вода'
					: type?.name ?? preset.name ?? defaultDrinkTypeName(preset.kind),
			icon: kindOption?.icon ?? CupSoda,
		}
	}),
)
const selectedRecentDrink = computed(() =>
	recentDrinkCards.value.find(
		(preset) => preset.key === selectedRecentDrinkKey.value,
	),
)
const canSubmitDrink = computed(() => {
	const selectedVolume = Number(volumeMl.value)
	return Number.isFinite(selectedVolume)
		&& selectedVolume > 0
		&& (
			drinkKind.value === 'water'
			|| Boolean((selectedDrinkType.value?.name ?? drinkTypeName.value).trim())
		)
})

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
			manualQuantity.value = !getApproximatePortionQuantities(
				firstProduct.quantity,
				firstProduct.chars.unit ?? 'g',
			).includes(firstProduct.quantity)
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
	if (!newProductPortions.value.includes(Number(newProductQuantity.value))) {
		manualNewProductQuantity.value = true
	}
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
		manualQuantity.value = false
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
	const selectedQuantity = recentQuantity ?? product.quantity
	quantity.value = selectedQuantity
	manualQuantity.value = !getApproximatePortionQuantities(
		product.quantity,
		product.chars.unit ?? 'g',
	).includes(selectedQuantity)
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
	manualNewProductQuantity.value = false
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

function selectMode(nextMode: 'food' | 'drink' | 'activity') {
	mode.value = nextMode
	if (nextMode !== 'drink') return
	if (props.recentDrinks.length) {
		drinkFlow.value = 'recent'
		return
	}
	openCustomDrinkFlow()
}

function openCustomDrinkFlow() {
	drinkFlow.value = 'custom'
	if (drinkSelectionInitialized.value) return
	selectDrinkKind(drinkKind.value)
	drinkSelectionInitialized.value = true
}

function selectVolumePreset(volume: number) {
	volumeMl.value = volume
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

function defaultDrinkTypeName(kind: DrinkKind) {
	return {
		water: '',
		coffee: 'Кава',
		tea: 'Чай',
		milk: 'Молоко',
		alcohol: '',
		other: 'Інший напій',
	}[kind]
}

function getDefaultDrinkType(kind: DrinkKind) {
	const recentPreset = props.recentDrinks.find((preset) => preset.kind === kind)
	return (
		props.drinkTypes.find(
			(item) => item.id === recentPreset?.drinkTypeId && item.kind === kind,
		) ??
		props.drinkTypes.find(
			(item) =>
				item.kind === kind &&
				recentPreset?.name &&
				normalizeDrinkTypeName(item.name).nameKey ===
					normalizeDrinkTypeName(recentPreset.name).nameKey,
		) ??
		props.drinkTypes.find((item) => item.kind === kind)
	)
}

function selectDrinkKind(kind: SelectableDrinkKind) {
	drinkKind.value = kind
	creatingDrinkType.value = false
	drinkError.value = ''
	const type = getDefaultDrinkType(kind)
	drinkTypeId.value = type?.id ?? ''
	drinkTypeName.value = type?.name ?? defaultDrinkTypeName(kind)
	irritantMarked.value = false
	irritantIngredient.value = ''
	irritantReason.value = ''
}

function selectDrinkType(type: Pick<DrinkTypeProfile, 'id' | 'name'>) {
	drinkTypeId.value = type.id
	drinkTypeName.value = type.name
	creatingDrinkType.value = false
	drinkError.value = ''
	if (!type.id) {
		irritantMarked.value = false
		irritantIngredient.value = ''
		irritantReason.value = ''
	}
}

function startNewDrinkType() {
	if (!canCreateDrinkType.value) return
	drinkTypeId.value = ''
	drinkTypeName.value = ''
	creatingDrinkType.value = true
	irritantMarked.value = false
	irritantIngredient.value = ''
	irritantReason.value = ''
	drinkError.value = ''
}

function cancelNewDrinkType() {
	const type = getDefaultDrinkType(drinkKind.value)
	creatingDrinkType.value = false
	drinkTypeId.value = type?.id ?? ''
	drinkTypeName.value = type?.name ?? defaultDrinkTypeName(drinkKind.value)
	irritantMarked.value = false
	irritantIngredient.value = ''
	irritantReason.value = ''
	drinkError.value = ''
}

function submitRecentDrink(preset: RecentDrinkPreset) {
	const type =
		props.drinkTypes.find(
			(item) => item.id === preset.drinkTypeId && item.kind === preset.kind,
		) ??
		props.drinkTypes.find(
			(item) =>
				item.kind === preset.kind &&
				preset.name &&
				normalizeDrinkTypeName(item.name).nameKey ===
					normalizeDrinkTypeName(preset.name).nameKey,
		)
	const name =
		preset.kind === 'water'
			? null
			: type?.name ?? preset.name ?? defaultDrinkTypeName(preset.kind)
	const irritant =
		type?.irritant_ingredient && type.irritant_reason
			? {
					ingredient: type.irritant_ingredient,
					reason: type.irritant_reason,
				}
			: null

	drinkError.value = ''
	emit('drink', {
		kind: preset.kind,
		volumeMl: preset.volumeMl,
		drinkTypeId: type?.id ?? null,
		name,
		irritant: preset.kind === 'water' ? null : irritant,
	})
}

function selectRecentDrink(preset: RecentDrinkPreset) {
	selectedRecentDrinkKey.value =
		`${preset.kind}:${preset.drinkTypeId ?? preset.name ?? ''}:${preset.volumeMl}`
}

function submitSelectedRecentDrink() {
	const preset = selectedRecentDrink.value
	if (preset) submitRecentDrink(preset)
}

function formatDrinkVolume(volumeMl: number) {
	return volumeMl >= 1000
		? `${formatNumber(volumeMl / 1000)} л`
		: `${formatNumber(volumeMl)} мл`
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
	<section class="min-w-0 space-y-4" aria-label="Швидкий запис">
		<div class="grid grid-cols-3 gap-2">
			<button
				type="button"
				class="rounded-lg border p-3 text-left font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				:class="mode === 'food' ? 'border-primary bg-muted' : ''"
				:aria-pressed="mode === 'food'"
				@click="selectMode('food')"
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
				@click="selectMode('drink')"
			>
				Напій
				<span class="mt-1 block text-xs font-normal text-muted-foreground"
					>Вода, кава, чай та інші напої</span
				>
			</button>
			<button
				type="button"
				class="rounded-lg border p-3 text-left font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				:class="mode === 'activity' ? 'border-primary bg-muted' : ''"
				:aria-pressed="mode === 'activity'"
				@click="selectMode('activity')"
			>
				Активність
				<span class="mt-1 block text-xs font-normal text-muted-foreground"
					>Тип і навантаження</span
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
				<div class="grid grid-cols-1 gap-3">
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
				</div>
				<div class="space-y-2 rounded-xl bg-muted/50 p-3">
					<div class="flex items-center justify-between gap-3">
						<div v-if="!manualNewProductQuantity">
							<p class="text-sm font-semibold">Кількість</p>
							<p class="text-xs text-muted-foreground">
								{{ newProductUnitLabel }}
							</p>
						</div>
						<button
							type="button"
							class="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-primary hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							@click="manualNewProductQuantity = !manualNewProductQuantity"
						>
							{{
								manualNewProductQuantity
									? 'Повернутися до порцій'
									: 'Ввести вручну'
							}}
						</button>
					</div>
					<label
						v-if="manualNewProductQuantity"
						class="block space-y-1.5 text-sm font-medium"
					>
						<span>Кількість, {{ newProductUnitLabel }}</span>
						<Input
							v-model="newProductQuantity"
							type="number"
							min="0.1"
							step="any"
							required
							class="min-h-11"
						/>
					</label>
					<template v-else>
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
								:class="
									Number(newProductQuantity) === portion
										? 'border-primary bg-primary/10 text-primary'
										: ''
								"
								:aria-pressed="Number(newProductQuantity) === portion"
								@click="newProductQuantity = portion"
							>
								{{ formatNumber(portion) }} {{ newProductUnitLabel }}
							</button>
						</div>
						<p
							v-if="newProductQuantityIsCustom"
							class="text-xs text-muted-foreground"
						>
							Власне значення ·
							{{ formatNumber(Number(newProductQuantity)) }}
							{{ newProductUnitLabel }}
						</p>
						<p v-else class="text-xs text-muted-foreground">
							Варіанти від довідкових
							{{ newProductReferenceQuantity }} {{ newProductUnitLabel }}.
						</p>
					</template>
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
			<div class="space-y-2 rounded-xl bg-muted/50 p-3">
				<div class="flex items-center justify-between gap-3">
					<div v-if="!manualQuantity && selectedProductPortions.length">
						<p class="text-sm font-semibold">Кількість</p>
						<p class="text-xs text-muted-foreground">
							{{ selectedProduct ? unitLabel(selectedProduct) : 'г' }}
						</p>
					</div>
					<button
						v-if="selectedProductPortions.length"
						type="button"
						class="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-primary hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						@click="manualQuantity = !manualQuantity"
					>
						{{ manualQuantity ? 'Повернутися до порцій' : 'Ввести вручну' }}
					</button>
				</div>
				<label
					v-if="manualQuantity || !selectedProductPortions.length"
					class="block space-y-1.5 text-sm font-medium"
				>
					<span
						>Кількість,
						{{ selectedProduct ? unitLabel(selectedProduct) : 'г' }}</span
					>
					<Input
						v-model="quantity"
						type="number"
						min="0.1"
						step="any"
						required
						class="min-h-11"
					/>
				</label>
				<template v-else>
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
							:class="
								Number(quantity) === portion
									? 'border-primary bg-primary/10 text-primary'
									: ''
							"
							:aria-pressed="Number(quantity) === portion"
							@click="quantity = portion"
						>
							{{ formatNumber(portion) }}
							{{ selectedProduct ? unitLabel(selectedProduct) : '' }}
						</button>
					</div>
					<p
						v-if="quantityIsCustom && selectedProduct"
						class="text-xs text-muted-foreground"
					>
						Власне значення · {{ formatNumber(Number(quantity)) }}
						{{ unitLabel(selectedProduct) }}
					</p>
					<p v-else class="text-xs text-muted-foreground">
						Порції приблизні.
					</p>
				</template>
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

		<form v-else-if="mode === 'drink'" class="space-y-5" @submit.prevent="submitDrink">
			<template v-if="drinkFlow === 'recent' && recentDrinkCards.length">
				<div class="space-y-3">
					<div class="flex items-center justify-between gap-3">
						<div>
							<h3 class="text-sm font-bold">Недавні напої</h3>
							<p class="mt-0.5 text-xs text-muted-foreground">
								Оберіть напій, потім натисніть кнопку запису
							</p>
						</div>
						<button
							type="button"
							class="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							@click="openCustomDrinkFlow"
						>
							Обрати напій
						</button>
					</div>
					<div
						class="-mx-1 flex max-w-full snap-x snap-mandatory touch-pan-x gap-2 overflow-x-auto overscroll-x-contain px-1 pb-2"
						role="group"
						aria-label="Нещодавно записані напої"
					>
						<button
							v-for="preset in recentDrinkCards"
							:key="preset.key"
							type="button"
							class="flex min-h-24 w-32 shrink-0 snap-start flex-col items-start justify-between rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60"
							:class="
								selectedRecentDrinkKey === preset.key
									? 'border-primary/50 bg-primary/10 text-primary'
									: 'border-border bg-card hover:border-primary/50 hover:bg-muted'
							"
							:aria-label="`Обрати ${preset.title}, ${formatDrinkVolume(preset.volumeMl)}`"
							:aria-pressed="selectedRecentDrinkKey === preset.key"
							:disabled="pending"
							@click="selectRecentDrink(preset)"
						>
							<component
								:is="preset.icon"
								:size="19"
								:stroke-width="1.8"
								class="text-primary"
								aria-hidden="true"
							/>
							<span class="mt-2 block w-full truncate text-sm font-semibold">
								{{ preset.title }}
							</span>
							<span class="mt-0.5 text-xs text-muted-foreground">
								{{ formatDrinkVolume(preset.volumeMl) }}
							</span>
						</button>
					</div>
					<p v-if="requestError" role="alert" class="text-sm text-destructive">
						{{ requestError }}
					</p>
					<Button
						type="button"
						class="min-h-12 w-full"
						:disabled="pending || !selectedRecentDrink"
						@click="submitSelectedRecentDrink"
					>
						{{
							pending
								? 'Зберігаємо…'
								: selectedRecentDrink
									? `Записати ${selectedRecentDrink.title} · ${formatDrinkVolume(selectedRecentDrink.volumeMl)}`
									: 'Оберіть напій'
						}}
					</Button>
				</div>
			</template>

			<template v-else>
				<div class="flex items-center justify-between gap-3">
					<div>
						<h3 class="text-sm font-bold">Що п’єте?</h3>
						<p class="mt-0.5 text-xs text-muted-foreground">
							Оберіть напій і його об’єм
						</p>
					</div>
					<button
						v-if="recentDrinkCards.length"
						type="button"
						class="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						@click="drinkFlow = 'recent'"
					>
						Недавні
					</button>
				</div>

				<div class="space-y-2">
					<p class="text-sm font-semibold">Напій</p>
					<div
						class="-mx-1 flex max-w-full snap-x snap-mandatory touch-pan-x gap-2 overflow-x-auto overscroll-x-contain px-1 pb-2"
						role="group"
						aria-label="Тип напою"
					>
						<button
							v-for="option in drinkKindOptions"
							:key="option.value"
							type="button"
							class="flex min-h-20 w-20 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-2xl border px-2 text-center text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:class="
								drinkKind === option.value
									? 'border-primary/50 bg-primary/10 text-primary'
									: 'border-border bg-card hover:border-primary/40 hover:bg-muted'
							"
							:aria-pressed="drinkKind === option.value"
							@click="selectDrinkKind(option.value)"
						>
							<component
								:is="option.icon"
								:size="20"
								:stroke-width="1.8"
								aria-hidden="true"
							/>
							{{ option.label }}
						</button>
					</div>
				</div>

				<template v-if="drinkKind !== 'water'">
					<div
						v-if="drinkKind !== 'milk'"
						class="space-y-2"
					>
						<p class="text-sm font-semibold">
							{{ drinkKind === 'alcohol' ? 'Вид алкоголю' : 'Вид напою' }}
						</p>
						<div
							class="-mx-1 flex max-w-full snap-x snap-mandatory touch-pan-x gap-2 overflow-x-auto overscroll-x-contain px-1 pb-2"
							role="group"
							:aria-label="drinkKind === 'alcohol' ? 'Види алкоголю' : 'Збережені види напою'"
						>
							<button
								v-for="type in drinkTypeOptions"
								:key="type.id || `default-${type.kind}`"
								type="button"
								class="flex min-h-16 w-32 shrink-0 snap-start items-center gap-2 rounded-2xl border px-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
								:class="
									!creatingDrinkType &&
									(type.id ? drinkTypeId === type.id : !drinkTypeId)
										? 'border-primary/50 bg-primary/10 text-primary'
										: 'border-border bg-card hover:border-primary/40 hover:bg-muted'
								"
								:aria-pressed="
									!creatingDrinkType &&
									(type.id ? drinkTypeId === type.id : !drinkTypeId)
								"
								@click="selectDrinkType(type)"
							>
								<component
									:is="selectedDrinkKindOption.icon"
									:size="18"
									:stroke-width="1.8"
									class="shrink-0"
									aria-hidden="true"
								/>
								<span class="truncate">{{ type.name }}</span>
							</button>
							<button
								v-if="canCreateDrinkType"
								type="button"
								class="flex min-h-16 w-32 shrink-0 snap-start items-center gap-2 rounded-2xl border border-dashed px-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
								:class="
									creatingDrinkType
										? 'border-primary/50 bg-primary/10 text-primary'
										: 'border-border text-muted-foreground hover:border-primary/40 hover:bg-muted hover:text-primary'
								"
								:aria-pressed="creatingDrinkType"
								@click="startNewDrinkType"
							>
								<Plus :size="18" class="shrink-0" aria-hidden="true" />
								<span>Новий вид</span>
							</button>
						</div>
						<p
							v-if="drinkTypeCreationHint && !creatingDrinkType"
							class="text-xs text-muted-foreground"
						>
							{{ drinkTypeCreationHint }}
						</p>
						<label
							v-if="creatingDrinkType"
							class="block space-y-1.5 text-sm font-medium"
						>
							<span>
								{{ drinkTypeNameLabel }}
							</span>
							<div class="flex gap-2">
								<Input
									v-model="drinkTypeName"
									type="text"
									maxlength="120"
									:placeholder="drinkTypeNamePlaceholder"
									required
									class="min-h-11"
								/>
								<button
									type="button"
									class="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
									@click="cancelNewDrinkType"
								>
									Скасувати
								</button>
							</div>
						</label>
					</div>

					<details class="group rounded-xl bg-muted/60 px-3 py-2">
						<summary class="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium marker:hidden">
							<span>Особиста помітка</span>
							<span
								v-if="irritantMarked"
								class="text-xs font-semibold text-primary"
							>
								Є позначка
							</span>
							<span
								v-else
								class="text-xs text-muted-foreground group-open:hidden"
							>
								Необов’язково
							</span>
						</summary>
						<div class="space-y-3 pb-2 pt-1">
							<label
								class="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium"
							>
								<input
									v-model="irritantMarked"
									type="checkbox"
									class="size-4 accent-primary"
								>
								Позначити можливим подразником
							</label>
							<p class="text-sm text-muted-foreground">
								Це особисте спостереження, не медичний висновок.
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
						</div>
					</details>
				</template>

				<div class="space-y-2">
					<div class="flex items-baseline justify-between gap-3">
						<p class="text-sm font-semibold">Скільки випили?</p>
						<span class="text-xs text-muted-foreground">Оберіть об’єм</span>
					</div>
					<div
						class="-mx-1 flex max-w-full snap-x snap-mandatory touch-pan-x gap-2 overflow-x-auto overscroll-x-contain px-1 pb-2"
						role="group"
						aria-label="Об’єм напою"
					>
						<button
							v-for="preset in drinkVolumePresets"
							:key="preset.value"
							type="button"
							class="flex min-h-20 w-24 shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:class="
								Number(volumeMl) === preset.value
									? 'border-primary/50 bg-primary/10 text-primary'
									: 'border-border bg-card hover:border-primary/40 hover:bg-muted'
							"
							:aria-pressed="Number(volumeMl) === preset.value"
							@click="selectVolumePreset(preset.value)"
						>
							<component
								:is="preset.icon"
								:size="20"
								:stroke-width="1.8"
								aria-hidden="true"
							/>
							<span class="text-sm font-bold">
								{{ formatDrinkVolume(preset.value) }}
							</span>
							<span class="text-[11px] text-muted-foreground">
								{{ preset.label }}
							</span>
						</button>
					</div>
					<label class="block space-y-1.5 text-sm font-medium">
						<span>Або введіть об’єм вручну, мл</span>
						<Input
							v-model="volumeMl"
							type="number"
							min="1"
							step="1"
							required
							class="min-h-11"
						/>
					</label>
					<p class="text-xs leading-5 text-muted-foreground">
						До цілі води зараховується лише чиста вода.
					</p>
				</div>

				<p v-if="drinkError" role="alert" class="text-sm text-destructive">
					{{ drinkError }}
				</p>
				<p v-if="requestError" role="alert" class="text-sm text-destructive">
					{{ requestError }}
				</p>
				<Button
					type="submit"
					class="min-h-12 w-full"
					:disabled="pending || !canSubmitDrink"
				>
					{{
						pending
							? 'Зберігаємо…'
							: canCreateDrinkType && creatingDrinkType && !drinkTypeName.trim()
								? 'Вкажіть назву виду'
								: drinkKind === 'alcohol' && !drinkTypeName.trim()
									? 'Оберіть вид алкоголю'
								: `Записати ${drinkKind === 'water' ? drinkLabel : selectedDrinkType?.name || drinkTypeName || drinkLabel}`
					}}
				</Button>
			</template>
		</form>
		<ActivityQuickLog
			v-else
			:pending="pending"
			@save="emit('activity', $event)"
		/>
	</section>
</template>
