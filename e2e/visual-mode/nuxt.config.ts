import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
	plugins: [fileURLToPath(new URL('./plugins/visual-auth.ts', import.meta.url))],
})
