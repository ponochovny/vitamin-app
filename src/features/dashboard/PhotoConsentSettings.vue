<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'

const props = defineProps<{ userId: string }>()
const supabase = useSupabaseClient()
const consent = shallowRef(false)
const loading = shallowRef(true)
const pending = shallowRef(false)
const error = shallowRef('')
const notice = shallowRef('')

onMounted(() => {
	void load()
})

async function load() {
	loading.value = true
	error.value = ''
	const { data, error: loadError } = await supabase
		.from('profiles')
		.select('consent_photos')
		.eq('id', props.userId)
		.maybeSingle()
	if (loadError) {
		error.value = 'Не вдалося завантажити налаштування фото.'
		loading.value = false
		return
	}
	consent.value = data?.consent_photos === true
	loading.value = false
}

async function save() {
	if (pending.value) return
	const submittedConsent = consent.value
	pending.value = true
	error.value = ''
	notice.value = ''
	const { data: saved, error: saveError } = await supabase
		.from('profiles')
		.upsert({ id: props.userId, consent_photos: submittedConsent })
		.select('consent_photos')
		.single()
	pending.value = false
	if (saveError) {
		error.value = 'Не вдалося зберегти згоду на фото.'
		return
	}
	if (saved?.consent_photos !== submittedConsent) {
		error.value = 'Згоду не вдалося підтвердити після збереження.'
		return
	}
	notice.value = submittedConsent
		? 'Згоду на розпізнавання фото збережено.'
		: 'Розпізнавання фото вимкнено.'
}
</script>

<template>
	<section class="mt-5 border-t border-border/70 pt-5">
		<h2 class="text-lg font-bold">Фото для розпізнавання</h2>
		<p class="mt-1 text-sm leading-6 text-muted-foreground">
			Фото відправляється до ШІ лише для пропозиції поля форми. Ми не зберігаємо
			його в журналі або в сховищі застосунку.
		</p>
		<form v-if="!loading" class="mt-4 space-y-3" @submit.prevent="save">
			<label class="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
				<input
					v-model="consent"
					type="checkbox"
					class="mt-0.5 size-4 accent-primary"
					:disabled="pending"
				/>
				<span>Дозволити розпізнавання етикеток і страв за фото</span>
			</label>
			<p v-if="error" role="alert" class="text-sm text-destructive">{{ error }}</p>
			<p v-if="notice" role="status" class="text-sm text-green-700">{{ notice }}</p>
			<Button type="submit" :disabled="pending">
				{{ pending ? 'Зберігаю…' : 'Зберегти дозвіл на фото' }}
			</Button>
		</form>
		<p v-else class="mt-4 text-sm text-muted-foreground">Завантажуємо налаштування…</p>
	</section>
</template>
