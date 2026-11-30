export default defineNuxtRouteMiddleware(() => {
	if (!useSupabaseSession().value) return navigateTo('/preview')
})
