<script setup lang="ts">
import { computed } from 'vue'
import { formatLocalHour } from '~/src/shared/date'
import { formatNumber, formatVolume } from '~/src/shared/numbers'
import type { DrinkTypeProfile } from './drinkType'
import type { DiaryRecord } from './diaryRecord'

const props = defineProps<{
	records: readonly DiaryRecord[]
}>()

const emit = defineEmits<{
	addRecord: []
	openFoodInfo: [record: DiaryRecord]
	openDrinkIrritantInfo: [drink: DrinkTypeProfile]
}>()

const recordsCountLabel = computed(() => {
	const count = props.records.length
	if (count === 1) return 'запис'
	if (count > 1 && count < 5) return 'записи'
	return 'записів'
})
</script>

<template>
	<section
		class="overflow-hidden rounded-3xl border border-border/80 bg-card"
		aria-labelledby="records-heading"
	>
		<div
			class="flex items-center justify-between border-b border-border/70 px-5 py-4 sm:px-6"
		>
			<div>
				<h2 id="records-heading" class="text-lg font-bold">
					Що вже зроблено
				</h2>
				<p class="mt-0.5 text-sm text-muted-foreground">
					{{ props.records.length }} {{ recordsCountLabel }}
				</p>
			</div>
			<button
				type="button"
				class="h-11 min-h-11 rounded-full border border-border px-4 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
				@click="emit('addRecord')"
			>
				Додати
			</button>
		</div>
		<p
			v-if="!props.records.length"
			class="px-5 py-8 text-center text-sm text-muted-foreground sm:px-6"
		>
			Ще нічого не записано. Додайте їжу, напій або активність, коли буде зручно.
		</p>
		<ul v-else class="divide-y divide-border/70">
			<li
				v-for="record in props.records"
				:key="record.id"
				class="px-5 py-4 sm:px-6"
			>
				<button
					v-if="record.kind === 'food' && record.product"
					type="button"
					class="flex w-full cursor-pointer items-center gap-3 rounded-lg text-left outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
					:aria-label="
						record.product.irritant_ingredient
							? `У продукті ${record.title} позначено можливий подразник ${record.product.irritant_ingredient}. Відкрити пояснення.`
							: `Довідка про продукт ${record.title}`
					"
					@click="emit('openFoodInfo', record)"
				>
					<span
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.9rem] bg-[#EDF1DC] text-lg font-bold text-[#5D6B35] select-none"
						aria-hidden="true"
						>Ї</span
					>
					<span class="min-w-0 flex-1">
						<span class="block truncate font-semibold">{{
							record.title
						}}</span>
						<span
							v-if="record.product.irritant_ingredient"
							class="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-950"
						>
							<span aria-hidden="true">!</span>
							Можливий подразник:
							{{ record.product.irritant_ingredient }}
						</span>
						<span
							class="mt-0.5 block truncate text-sm text-muted-foreground"
							>{{ record.detail }}</span
						>
					</span>
					<span class="shrink-0 text-right">
						<time
							:datetime="record.createdAt"
							class="block text-xs text-muted-foreground"
							>{{ formatLocalHour(record.createdAt) }}</time
						>
						<span class="mt-1 block text-sm font-bold">
							{{
								record.nutritionKnown
									? `${formatNumber(record.calories)} ккал`
									: 'Состав не указан'
							}}
						</span>
					</span>
				</button>
				<div v-else-if="record.kind === 'drink'" class="flex items-center gap-3">
					<span
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.9rem] bg-[#E5F2F4] text-lg font-bold text-[#2F6F7A] select-none"
						aria-hidden="true"
						>Н</span
					>
					<div class="min-w-0 flex-1">
						<p class="truncate font-semibold">{{ record.title }}</p>
						<span
							v-if="record.drinkType?.irritant_ingredient"
							class="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-950"
						>
							<span aria-hidden="true">!</span>
							Можливий подразник:
							{{ record.drinkType.irritant_ingredient }}
						</span>
						<p class="mt-0.5 truncate text-sm text-muted-foreground">
							{{ record.detail }}
						</p>
					</div>
					<button
						v-if="record.drinkType?.irritant_ingredient"
						type="button"
						class="min-h-11 shrink-0 rounded-sm px-2 text-xs font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						:aria-label="`Пояснення помітки про подразник у напої ${record.title}: ${record.drinkType.irritant_ingredient}`"
						@click="emit('openDrinkIrritantInfo', record.drinkType)"
					>
						Пояснення
					</button>
					<div class="shrink-0 text-right">
						<time
							:datetime="record.createdAt"
							class="block text-xs text-muted-foreground"
							>{{ formatLocalHour(record.createdAt) }}</time
						>
						<p class="mt-1 text-sm font-bold">
							{{ formatVolume(record.volumeMl) }} мл
						</p>
					</div>
				</div>
				<div v-else class="flex items-center gap-3">
					<span
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.9rem] bg-[#EEEAFB] text-lg font-bold text-[#535B91] select-none"
						aria-hidden="true"
						>А</span
					>
					<div class="min-w-0 flex-1">
						<p class="truncate font-semibold">{{ record.title }}</p>
						<p class="mt-0.5 truncate text-sm text-muted-foreground">
							{{ record.detail }}
						</p>
					</div>
					<time
						:datetime="record.createdAt"
						class="shrink-0 text-xs text-muted-foreground"
						>{{ formatLocalHour(record.createdAt) }}</time
					>
				</div>
			</li>
		</ul>
	</section>
</template>
