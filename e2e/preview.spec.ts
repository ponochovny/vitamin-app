import { expect, test } from '@playwright/test'

test('public preview page renders the main message and sign-in link', async ({ page }) => {
	await page.goto('/preview')

	await expect(
		page.getByRole('heading', { name: 'Помічай, що підтримує тебе щодня.' }),
	).toBeVisible()
	await expect(
		page.getByRole('link', { name: 'Увійти або створити акаунт' }),
	).toHaveAttribute('href', '/signin')
})

test('guest opening the root page is redirected to preview', async ({ context, page }) => {
	await context.addCookies([
		{
			name: 'vitamin-visual-guest',
			value: 'true',
			url: 'http://127.0.0.1:3101',
		},
	])
	await page.goto('/')

	await expect(page).toHaveURL(/\/preview$/)
	await expect(
		page.getByRole('heading', { name: 'Помічай, що підтримує тебе щодня.' }),
	).toBeVisible()
})
