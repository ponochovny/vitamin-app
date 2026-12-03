import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
	buildDir: '.nuxt-visual',
	plugins: [fileURLToPath(new URL('./plugins/visual-auth.ts', import.meta.url))],
})
