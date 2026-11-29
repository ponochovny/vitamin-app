<script setup lang="ts">
import { formatNumber } from '~/src/shared/numbers'
import type { FoodSuggestion, FoodSuggestionProduct } from './diary'
import { foodUnitLabel } from './diary'

const props = defineProps<{
	suggestions: readonly FoodSuggestion[]
	nutritionUnknown: boolean
	selectedProductId: string | null
}>()

const emit = defineEmits<{
	toggle: [productId: string]
	openProductInfo: [product: FoodSuggestionProduct]
}>()
</script>

<template>
	<section
		aria-labelledby="food-suggestions-heading"
		class="space-y-3"
	>
		<div>
			<h2 id="food-suggestions-heading" class="text-lg font-bold">
				Що підходить до цілей, що залишилися
			</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				Зліва — найбільш відповідні продукти. Натисни на назву, щоб побачити приріст за вказану кількість.
			</p>
		</div>
		<p
			v-if="props.nutritionUnknown"
			role="status"
			class="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground"
		>
			Є записи без даних харчової цінності — підказки приховано, щоб не спотворювати залишок.
		</p>
		<ul
			v-else-if="props.suggestions.length"
			tabindex="0"
			aria-label="Рекомендовані продукти у горизонтальному списку"
			class="m-0 flex snap-x snap-mandatory list-none gap-3 overflow-x-auto p-0 pb-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		>
			<li
				v-for="suggestion in props.suggestions"
				:key="suggestion.product.id"
				class="w-64 shrink-0 snap-start sm:w-72"
			>
				<article
					class="h-full rounded-2xl border bg-card p-4"
					:class="
						props.selectedProductId === suggestion.product.id
							? 'border-primary ring-2 ring-primary/20'
							: 'border-border'
					"
				>
					<h3 class="truncate font-bold">
						<button
							type="button"
							class="min-h-11 rounded-sm text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:aria-pressed="
								props.selectedProductId === suggestion.product.id
							"
							@click="emit('toggle', suggestion.product.id)"
						>
							{{ suggestion.product.name }}
						</button>
					</h3>
					<div
						v-if="suggestion.product.irritant_ingredient"
						class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
					>
						<span class="font-semibold text-amber-900">
							Можливий подразник:
							{{ suggestion.product.irritant_ingredient }}
						</span>
						<button
							type="button"
							class="min-h-11 rounded-sm font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							:aria-label="`Пояснення помітки про подразник у продукті ${suggestion.product.name}: ${suggestion.product.irritant_ingredient}`"
							@click="emit('openProductInfo', suggestion.product)"
						>
							Деталі
						</button>
					</div>
					<p class="mt-1 text-xs text-muted-foreground">
						За {{ formatNumber(suggestion.product.quantity) }}
						{{ foodUnitLabel(suggestion.product.chars.unit) }}
					</p>
					<p
						v-if="props.selectedProductId === suggestion.product.id"
						class="mt-1 text-xs font-semibold text-primary"
					>
						Показано на шкалах
					</p>
					<dl class="mt-3 grid grid-cols-2 gap-2">
						<div class="rounded-xl bg-muted p-2.5">
							<dt class="text-xs text-muted-foreground">Калорії</dt>
							<dd class="mt-1 font-semibold">
								{{ formatNumber(suggestion.product.chars.calories) }} ккал
							</dd>
						</div>
						<div class="rounded-xl bg-muted p-2.5">
							<dt class="text-xs text-muted-foreground">Білки</dt>
							<dd class="mt-1 font-semibold">
								{{ formatNumber(suggestion.product.chars.proteins) }} г
							</dd>
						</div>
						<div class="rounded-xl bg-muted p-2.5">
							<dt class="text-xs text-muted-foreground">Жири</dt>
							<dd class="mt-1 font-semibold">
								{{ formatNumber(suggestion.product.chars.fats) }} г
							</dd>
						</div>
						<div class="rounded-xl bg-muted p-2.5">
							<dt class="text-xs text-muted-foreground">Вуглеводи</dt>
							<dd class="mt-1 font-semibold">
								{{ formatNumber(suggestion.product.chars.carbs) }} г
							</dd>
						</div>
					</dl>
					<ul
						class="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0"
						aria-label="Відповідає цілям"
					>
						<li v-for="match in suggestion.matches" :key="match.key">
							<span
								class="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground"
							>
								{{ match.label }}
							</span>
						</li>
					</ul>
				</article>
			</li>
		</ul>
		<p
			v-else
			role="status"
			class="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground"
		>
			У списку поки немає продуктів із відомими значеннями БЖУ для цілей, що залишилися.
		</p>
	</section>
</template>
