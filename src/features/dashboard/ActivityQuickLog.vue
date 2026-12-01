<script setup lang="ts">
import { shallowRef, computed } from 'vue'
import { Activity, Dumbbell, Footprints, PersonStanding, Sparkles } from '@lucide/vue'
import { Input } from '~/src/shared/ui/input'
import { Button } from '~/src/shared/ui/button'
import { getLocalDate } from '~/src/shared/date'

type ActivityKind = 'walk' | 'run' | 'strength' | 'yoga' | 'other'
type ActivityLevel = 1 | 2 | 3 | 4 | 5

interface ActivitySubmission {
	kind: ActivityKind
	level: ActivityLevel
	durationMinutes: number | null
	entryDate: string
}

const props = defineProps<{ pending: boolean }>()
const emit = defineEmits<{ save: [entry: ActivitySubmission] }>()

const kind = shallowRef<ActivityKind>('walk')
const level = shallowRef<ActivityLevel>(3)
const durationMinutes = shallowRef<number | ''>('')
const entryDate = shallowRef(getLocalDate())

const kinds = [
	{ value: 'walk' as const, label: 'Ходьба', icon: Footprints },
	{ value: 'run' as const, label: 'Біг', icon: Activity },
	{ value: 'strength' as const, label: 'Сила', icon: Dumbbell },
	{ value: 'yoga' as const, label: 'Йога', icon: PersonStanding },
	{ value: 'other' as const, label: 'Інше', icon: Sparkles },
]
const levels = [
	{ value: 1 as const, label: 'Дуже легке' },
	{ value: 2 as const, label: 'Легке' },
	{ value: 3 as const, label: 'Помірне' },
	{ value: 4 as const, label: 'Високе' },
	{ value: 5 as const, label: 'Дуже високе' },
]
const selectedKindLabel = computed(() =>
	kinds.find((option) => option.value === kind.value)?.label ?? 'Активність',
)
const durationValid = computed(() =>
	durationMinutes.value === '' ||
	(Number(durationMinutes.value) >= 1 && Number(durationMinutes.value) <= 600),
)

function submit() {
	if (!entryDate.value || !durationValid.value) return
	emit('save', {
		kind: kind.value,
		level: level.value,
		durationMinutes:
			durationMinutes.value === '' ? null : Number(durationMinutes.value),
		entryDate: entryDate.value,
	})
}
</script>

<template>
	<form class="space-y-5" @submit.prevent="submit">
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
			<button
				v-for="option in kinds"
				:key="option.value"
				type="button"
				class="flex min-h-20 min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border px-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				:class="kind === option.value ? 'border-primary bg-primary/8 text-primary' : 'border-border bg-white'"
				:aria-pressed="kind === option.value"
				@click="kind = option.value"
			>
				<component :is="option.icon" :size="22" :stroke-width="1.8" aria-hidden="true" />
				<span>{{ option.label }}</span>
			</button>
		</div>

		<fieldset class="space-y-2">
			<legend class="text-sm font-semibold">Навантаження</legend>
			<div class="grid grid-cols-5 gap-1.5">
				<button
					v-for="option in levels"
					:key="option.value"
					type="button"
					class="flex min-h-16 min-w-0 flex-col items-center justify-center rounded-xl border px-1 text-center text-[10px] font-semibold leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					:class="level === option.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white'"
					:aria-pressed="level === option.value"
					@click="level = option.value"
				>
					<span class="text-base">{{ option.value }}</span>
					<span class="mt-1">{{ option.label }}</span>
				</button>
			</div>
		</fieldset>

		<div class="grid gap-3 sm:grid-cols-2">
			<label class="block space-y-1.5 text-sm font-semibold">
				<span>Тривалість, хвилини</span>
				<Input
					v-model="durationMinutes"
					type="number"
					min="1"
					max="600"
					placeholder="Необов’язково"
				/>
			</label>
			<label class="block space-y-1.5 text-sm font-semibold">
				<span>Дата</span>
				<Input v-model="entryDate" type="date" :max="getLocalDate()" required />
			</label>
		</div>
		<p v-if="!durationValid" class="text-sm text-destructive">
			Вкажіть тривалість від 1 до 600 хвилин.
		</p>
		<Button type="submit" class="min-h-12 w-full" :disabled="props.pending || !entryDate || !durationValid">
			{{ props.pending ? 'Зберігаю…' : `Записати: ${selectedKindLabel}` }}
		</Button>
	</form>
</template>
