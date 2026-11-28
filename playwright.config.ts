import { defineConfig, devices } from '@playwright/test'

const port = 3100

export default defineConfig({
	testDir: './e2e',
	testMatch: '**/*.spec.ts',
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'line' : 'list',
	use: {
		baseURL: `http://127.0.0.1:${port}`,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] },
		},
	],
	webServer: {
		command: process.env.CI
			? `npm run build && npm run preview -- --host 127.0.0.1 --port ${port}`
			: `npm run dev -- --host 127.0.0.1 --port ${port}`,
		url: `http://127.0.0.1:${port}/preview`,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
		env: {
			NUXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
			NUXT_PUBLIC_SUPABASE_KEY: 'playwright-public-test-key',
		},
	},
})
