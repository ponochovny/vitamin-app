import type { JwtPayload, Session, User } from '@supabase/supabase-js'
import { createVisualSupabaseFetch } from '../supabase-fixtures'

let visualFetchInstalled = false

const visualUser: User & JwtPayload = {
	id: '00000000-0000-4000-8000-000000000001',
	sub: '00000000-0000-4000-8000-000000000001',
	iss: 'http://localhost:54321/auth/v1',
	app_metadata: { provider: 'email', providers: ['email'] },
	user_metadata: {},
	aud: 'authenticated',
	exp: Math.floor(Date.now() / 1000) + 60 * 60,
	iat: Math.floor(Date.now() / 1000),
	email: 'visual-agent@example.test',
	created_at: '2026-01-01T00:00:00.000Z',
	role: 'authenticated',
	aal: 'aal1',
	session_id: '00000000-0000-4000-8000-000000000002',
}

const visualSession: Session = {
	access_token: 'visual-test-session',
	refresh_token: 'visual-test-refresh',
	token_type: 'bearer',
	expires_in: 60 * 60,
	expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
	user: visualUser,
}

export default defineNuxtPlugin({
	name: 'e2e-visual-auth',
	enforce: 'post',
	setup(nuxtApp) {
		const isVisualGuest = import.meta.server
			? useRequestHeader('cookie')
					?.split(';')
					.some((cookie) => cookie.trim() === 'vitamin-visual-guest=true')
			: useCookie('vitamin-visual-guest').value === 'true'
		if (isVisualGuest) return

		const session = useSupabaseSession()
		const user = useSupabaseUser()
		const supabase = useSupabaseClient()
		supabase.auth.getSession = async () => ({ data: { session: visualSession }, error: null })
		const applyVisualSession = () => {
			session.value = visualSession
			user.value = visualUser
		}

		applyVisualSession()

		if (!visualFetchInstalled) {
			const supabaseOrigin = new URL(useRuntimeConfig().public.supabase.url).origin
			const originalFetch = globalThis.fetch
			const fixtureFetch = createVisualSupabaseFetch()
			const visualFetch: typeof fetch = (input, init) => {
				const requestUrl = new URL(
					input instanceof Request ? input.url : String(input),
					import.meta.client ? window.location.origin : 'http://nuxt.local',
				)
				if (requestUrl.origin === supabaseOrigin) return fixtureFetch(input, init)
				return originalFetch(input, init)
			}
			globalThis.fetch = visualFetch
			visualFetchInstalled = true
		}

		if (import.meta.client) {
			nuxtApp.hook('page:start', applyVisualSession)
		}
	},
})
