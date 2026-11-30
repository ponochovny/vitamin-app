import { expect, test } from '@playwright/test'

test('authenticated user opens the dashboard directly and can still access preview', async ({ page }) => {
	await page.goto('/')
	await expect(
		page.getByRole('heading', { name: 'Мета на сьогодні' }),
	).toBeVisible()

	await page.goto('/preview')
	await expect(
		page.getByRole('heading', { name: 'Помічай, що підтримує тебе щодня.' }),
	).toBeVisible()
})

test('visual mode displays authenticated pages with fixture data', async ({ page }) => {
	await page.goto('/account')

	await expect(page.getByRole('heading', { name: 'Акаунт' })).toBeVisible()
	await expect(page.getByText('visual-agent@example.test')).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Моменти настрою' })).toBeVisible()

	await page.getByRole('link', { name: 'Журнал' }).click()
	await expect(page.getByRole('heading', { name: 'Журнал' })).toBeVisible()
	await page.getByRole('button', { name: /1 запис/ }).click()
	await expect(page.getByText('Вівсянка з яблуком')).toBeVisible()

	await page.getByRole('link', { name: 'Сьогодні' }).click()
	await expect(page.getByRole('button', { name: 'Додати запис' })).toBeVisible()
})
