<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { getWorkoutProfileSettings, saveWorkoutProfileSettings } from '~/src/entities/workout/api/workoutProfileApi'
import { Button } from '~/src/shared/ui/button'
import { Input } from '~/src/shared/ui/input'

const props = defineProps<{ userId: string }>()
const supabase = useSupabaseClient()
const loading = shallowRef(true)
const loadFailed = shallowRef(false)
const pending = shallowRef(false)
const bodyWeightKg = shallowRef('')
const error = shallowRef('')
const notice = shallowRef('')

const parsedBodyWeight = computed(() => {
	if (!bodyWeightKg.value.trim()) return null
	const value = Number(bodyWeightKg.value)
	return Number.isFinite(value) && value >= 20 && value <= 400 ? value : undefined
})
const canSave = computed(() => !pending.value && parsedBodyWeight.value !== undefined)

onMounted(() => {
	void load()
})

async function load() {
	loading.value = true
	loadFailed.value = false
	error.value = ''
	try {
		const result = await getWorkoutProfileSettings(supabase, props.userId)
		if (!result.ok) {
			loadFailed.value = true
			error.value =
				result.reason === 'invalid-data'
					? 'У профілі збережена некоректна маса тіла. Вкажіть значення від 20 до 400 кг.'
					: 'Не вдалося завантажити масу тіла. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		bodyWeightKg.value = result.data.bodyWeightKg === null ? '' : String(result.data.bodyWeightKg)
	} catch (cause) {
		console.error('Не вдалося завантажити масу тіла з профілю.', cause)
		loadFailed.value = true
		error.value = 'Не вдалося завантажити масу тіла. Перевірте з’єднання та спробуйте ще раз.'
	} finally {
		loading.value = false
	}
}

async function save() {
	if (!canSave.value) {
		error.value = 'Вкажіть масу тіла від 20 до 400 кг або очистьте поле, щоб прибрати значення.'
		return
	}

	pending.value = true
	error.value = ''
	notice.value = ''
	try {
		const result = await saveWorkoutProfileSettings(supabase, props.userId, {
			bodyWeightKg: parsedBodyWeight.value ?? null,
		})
		if (!result.ok) {
			error.value =
				result.reason === 'invalid-input'
					? 'Вкажіть масу тіла від 20 до 400 кг.'
					: 'Не вдалося зберегти масу тіла. Перевірте з’єднання та спробуйте ще раз.'
			return
		}
		bodyWeightKg.value = result.data.bodyWeightKg === null ? '' : String(result.data.bodyWeightKg)
		notice.value = result.data.bodyWeightKg === null ? 'Масу тіла прибрано з профілю.' : 'Масу тіла збережено.'
	} catch (cause) {
		console.error('Не вдалося зберегти масу тіла в профілі.', cause)
		error.value = 'Не вдалося зберегти масу тіла. Перевірте з’єднання та спробуйте ще раз.'
	} finally {
		pending.value = false
	}
}

function updateBodyWeight(event: Event) {
	const target = event.target
	if (target instanceof HTMLInputElement) bodyWeightKg.value = target.value
}
</script>

<template>
	<section class="mt-5 border-t border-border/70 pt-5">
		<h2 class="text-lg font-bold">Маса тіла для тренувань</h2>
		<p class="mt-1 text-sm leading-6 text-muted-foreground">
			Необов’язкове значення підставлятиметься для приблизної оцінки витрат енергії. Воно не змінює вагу снаряда у
			підходах.
		</p>
		<form v-if="!loading && !loadFailed" class="mt-4 space-y-3" @submit.prevent="save">
			<label class="block max-w-xs space-y-1.5 text-sm font-medium">
				<span>Маса тіла, кг</span>
				<Input
					:model-value="bodyWeightKg"
					type="number"
					min="20"
					max="400"
					step="0.1"
					:disabled="pending"
					placeholder="Не вказано"
					aria-label="Маса тіла для оцінки тренувань, кілограми"
					@input="updateBodyWeight"
				/>
			</label>
			<p v-if="parsedBodyWeight === undefined" class="text-sm text-destructive">
				Вкажіть значення від 20 до 400 кг або очистьте поле.
			</p>
			<p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
			<p v-if="notice" role="status" class="text-sm text-primary">{{ notice }}</p>
			<Button type="submit" class="min-h-11 rounded-xl" :disabled="!canSave">
				{{ pending ? 'Зберігаю…' : 'Зберегти масу тіла' }}
			</Button>
		</form>
		<div v-else-if="loading" class="mt-4 flex flex-wrap items-center gap-3">
			<p role="status" class="text-sm text-muted-foreground">Завантажую масу тіла…</p>
		</div>
		<div v-else class="mt-4 flex flex-wrap items-center gap-3">
			<p role="alert" class="text-sm text-destructive">{{ error }}</p>
			<Button type="button" variant="outline" class="min-h-11 rounded-xl" @click="load">
				Спробувати ще раз
			</Button>
		</div>
	</section>
</template>
