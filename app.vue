<template>
	<div>
		<Transition name="preloader">
			<div
				v-if="preloaderVisible"
				class="fixed inset-0 z-100 flex flex-col items-center justify-center bg-[#246B4F] text-white"
				role="status"
				aria-live="polite"
			>
				<div class="relative flex size-20 items-center justify-center">
					<span
						class="absolute inset-0 rounded-full border border-white/20 border-t-secondary animate-spin"
						aria-hidden="true"
					/>
					<img src="/favicon-32x32.png" alt="" class="size-10 rounded-xl shadow-[0_8px_20px_rgba(18,52,39,0.22)]" />
				</div>
				<p class="mt-5 text-sm font-semibold tracking-wide">Перевіряємо сесію</p>
			</div>
		</Transition>

		<div
			v-show="authReady"
			class="auth-app mx-auto min-h-dvh max-w-6xl px-3 pt-3 sm:px-6 sm:pt-5"
			:class="{
				'auth-app--ready': authContentVisible,
				'auth-app--training-session': isTrainingSessionRoute,
			}"
		>
			<AppNav v-if="!isTrainingSessionRoute" />

			<NuxtPage :transition="{ name: 'route', mode: 'out-in' }" />
		</div>
		<Sonner />
	</div>
</template>

<script lang="ts" setup>
import { Sonner } from './src/shared/ui/sonner'
import AppNav from './src/widgets/AppNav.vue'

const supabase = useSupabaseClient()
const route = useRoute()
const sessionState = useSupabaseSession()
const authReady = shallowRef(false)
const authContentVisible = shallowRef(false)
const preloaderVisible = shallowRef(true)
let authFinishTimer: ReturnType<typeof setTimeout> | null = null
let authContentFrame: number | null = null

function finishAuthCheck() {
	if (authReady.value) return

	authReady.value = true

	authFinishTimer = setTimeout(() => {
		preloaderVisible.value = false
	}, 120)

	authContentFrame = requestAnimationFrame(() => {
		authContentVisible.value = true
	})
}

onMounted(async () => {
	const {
		data: { session },
	} = await supabase.auth.getSession()
	sessionState.value = session
	finishAuthCheck()
})

onUnmounted(() => {
	if (authFinishTimer) clearTimeout(authFinishTimer)
	if (authContentFrame !== null) cancelAnimationFrame(authContentFrame)
})

const config = useRuntimeConfig()
const requestUrl = useRequestURL()
const isTrainingSessionRoute = computed(() => route.path.startsWith('/training/'))
const siteUrl = computed(() => String(config.public.siteUrl || requestUrl.origin).replace(/\/+$/, ''))
const canonicalUrl = computed(() => `${siteUrl.value}${route.path === '/' ? '/' : route.path}`)
const isPrivateRoute = computed(() =>
	['/signin', '/account', '/history', '/exercises', '/workouts', '/training', '/products/add', '/auth/callback'].includes(
		route.path,
	) || isTrainingSessionRoute.value,
)
const robotsDirective = computed(() => (isPrivateRoute.value ? 'noindex, nofollow' : 'index, follow'))

useHead({
	titleTemplate: (titleChunk) =>
		titleChunk ? `${titleChunk} | Vitamin` : 'Vitamin — щоденник їжі, води та самопочуття',
	link: [
		{ rel: 'manifest', href: '/manifest.webmanifest' },
		{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
		{
			rel: 'icon',
			type: 'image/png',
			sizes: '16x16',
			href: '/favicon-16x16.png',
		},
		{
			rel: 'icon',
			type: 'image/png',
			sizes: '32x32',
			href: '/favicon-32x32.png',
		},
		{
			rel: 'apple-touch-icon',
			sizes: '180x180',
			href: '/apple-touch-icon.png',
		},
		{ rel: 'canonical', href: canonicalUrl },
	],
	meta: [
		{ name: 'theme-color', content: '#246B4F' },
		{ name: 'mobile-web-app-capable', content: 'yes' },
		{ name: 'apple-mobile-web-app-title', content: 'Vitamin' },
		{ name: 'application-name', content: 'Vitamin' },
		{ name: 'format-detection', content: 'telephone=no' },
		{ name: 'robots', content: robotsDirective },
	],
})

useSeoMeta({
	description:
		'Vitamin — щоденник їжі, води та самопочуття. Ведіть цілі, записуйте продукти та відстежуйте прогрес дня.',
	ogTitle: 'Vitamin — щоденник їжі, води та самопочуття',
	ogDescription: 'Ведіть цілі, записуйте їжу та напої й стежте за самопочуттям у щоденнику Vitamin.',
	ogType: 'website',
	ogLocale: 'uk_UA',
	ogUrl: canonicalUrl,
	ogImage: computed(() => `${siteUrl.value}/og-image.png`),
	ogImageAlt: 'Vitamin — щоденник турботи про себе',
	ogImageWidth: 1200,
	ogImageHeight: 630,
	ogImageType: 'image/png',
	twitterCard: 'summary_large_image',
	twitterTitle: 'Vitamin — щоденник їжі, води та самопочуття',
	twitterDescription: 'Щоденник їжі, цілей і самопочуття.',
	twitterImage: computed(() => `${siteUrl.value}/og-image.png`),
})

useHead({
	script: [
		{
			type: 'application/ld+json',
			textContent: computed(() => ({
				'@context': 'https://schema.org',
				'@type': 'WebApplication',
				name: 'Vitamin',
				description: 'Щоденник їжі, води, цілей і самопочуття.',
				url: siteUrl.value,
				applicationCategory: 'HealthApplication',
				operatingSystem: 'Web',
				inLanguage: 'uk',
			})),
		},
	],
})
</script>

<style scoped>
.auth-app {
	opacity: 0;
	transform: translateY(6px);
	transition:
		opacity 420ms ease,
		transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.auth-app--ready {
	opacity: 1;
	transform: translateY(0);
}

.auth-app--training-session {
	max-width: none;
	min-height: 100dvh;
	padding: 0;
	background: #14191f;
	color: #f1f5f9;
	color-scheme: dark;
}

.preloader-enter-active,
.preloader-leave-active {
	transition:
		opacity 420ms ease,
		transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.preloader-enter-from,
.preloader-leave-to {
	opacity: 0;
}

.preloader-enter-from {
	/* transform: scale(1); */
}

.preloader-leave-to {
	/* transform: scale(0.985); */
}

@media (prefers-reduced-motion: reduce) {
	.auth-app,
	.preloader-enter-active,
	.preloader-leave-active {
		transition-duration: 1ms;
	}
}

:global(.route-enter-active),
:global(.route-leave-active) {
	transition: opacity 240ms cubic-bezier(0.2, 0.7, 0.2, 1);
}

:global(.route-enter-from),
:global(.route-leave-to) {
	opacity: 0;
}

:global(.session-state-enter-active),
:global(.session-state-leave-active) {
	transition: opacity 180ms ease;
}

:global(.session-state-enter-from),
:global(.session-state-leave-to) {
	opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
	:global(.route-enter-active),
	:global(.route-leave-active),
	:global(.session-state-enter-active),
	:global(.session-state-leave-active) {
		transition-duration: 1ms;
	}
}
</style>
