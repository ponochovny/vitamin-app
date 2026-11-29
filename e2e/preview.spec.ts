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
