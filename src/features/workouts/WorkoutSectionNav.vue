<script setup lang="ts">
const route = useRoute()
const sections = [
	{ to: '/training', label: 'Тренування' },
	{ to: '/workouts', label: 'Плани' },
	{ to: '/exercises', label: 'Вправи' },
]
</script>

<template>
	<nav
		class="mt-5 flex min-h-12 max-w-full gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-white/80 p-1"
		aria-label="Розділи тренувань"
	>
		<NuxtLink
			v-for="section in sections"
			:key="section.to"
			:to="section.to"
			class="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
			:class="
				route.path === section.to ||
				(section.to === '/training' && route.path.startsWith('/training/'))
					? 'bg-primary text-primary-foreground'
					: 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
			"
			:aria-current="
				route.path === section.to ||
				(section.to === '/training' && route.path.startsWith('/training/'))
					? 'page'
					: undefined
			"
		>
			{{ section.label }}
		</NuxtLink>
	</nav>
</template>
