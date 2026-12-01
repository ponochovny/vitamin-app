import { expect, test } from '@playwright/test'

test('authenticated user opens the dashboard directly and can still access preview', async ({ page }) => {
	await page.goto('/')
	await expect(page.getByRole('heading', { name: 'Мета на сьогодні' })).toBeVisible()

	await page.goto('/preview')
	await expect(page.getByRole('heading', { name: 'Помічай, що підтримує тебе щодня.' })).toBeVisible()
})

test('visual mode displays authenticated pages with fixture data', async ({ page }) => {
	await page.goto('/account')

	await expect(page.getByRole('heading', { name: 'Акаунт' })).toBeVisible()
	await expect(page.getByText('visual-agent@example.test')).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Моменти настрою' })).toBeVisible()

	await page.getByRole('link', { name: 'Журнал' }).click()
	await expect(page.getByRole('heading', { name: 'Журнал' })).toBeVisible()
	await page.getByRole('button', { name: /Сьогодні/ }).click()
	await expect(page.getByText('Вівсянка з яблуком')).toBeVisible()

	await page.getByRole('link', { name: 'Сьогодні' }).click()
	await expect(page.getByRole('button', { name: 'Додати запис' })).toBeVisible()
})

test('dashboard remains readable without horizontal overflow on mobile and desktop', async ({ page }) => {
	for (const viewport of [
		{ width: 320, height: 568 },
		{ width: 390, height: 844 },
		{ width: 1280, height: 800 },
	]) {
		await page.setViewportSize(viewport)
		await page.goto('/')
		await expect(page.getByRole('heading', { name: 'Мета на сьогодні' })).toBeVisible()
		await expect
			.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
			.toBe(true)

		const addRecordButton = page.getByRole('button', { name: 'Додати запис' })
		await expect(addRecordButton).toBeVisible()
		const addRecordBox = await addRecordButton.boundingBox()
		expect(addRecordBox?.height ?? 0).toBeGreaterThanOrEqual(44)

		if (viewport.width < 640) {
			await addRecordButton.click()
			const dialog = page.getByRole('dialog')
			await expect(dialog).toBeVisible()
			await expect.poll(() => dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
			await page.keyboard.press('Escape')
		}
	}
})

test('food quantity switches between approximate portions and manual entry', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/')
	await expect(page.getByRole('heading', { name: 'Мета на сьогодні' })).toBeVisible()
	await page.getByRole('button', { name: 'Додати запис' }).click()

	const dialog = page.getByRole('dialog')
	await dialog.getByRole('button', { name: 'Вівсянка з яблуком · 50 г' }).click()
	await expect(dialog.getByRole('group', { name: 'Приблизний розмір порції' })).toBeVisible()
	const quantityInput = dialog.getByRole('spinbutton', { name: 'Кількість, г' })
	await expect(quantityInput).not.toBeVisible()

	await dialog.getByRole('button', { name: 'Ввести вручну' }).click()
	await expect(quantityInput).toHaveValue('50')
	await quantityInput.fill('75')
	await dialog.getByRole('button', { name: 'Повернутися до порцій' }).click()
	await expect(quantityInput).not.toBeVisible()
	await expect(dialog.getByText('Власне значення · 75 г')).toBeVisible()

	await dialog.getByRole('button', { name: '100 г', exact: true }).click()
	await expect(dialog.getByText('Власне значення · 75 г')).not.toBeVisible()
})

test('quick activity logging saves type load duration and date', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/')
	await expect(page.getByRole('heading', { name: 'Мета на сьогодні' })).toBeVisible()
	await page.getByRole('button', { name: 'Додати запис' }).click()

	const dialog = page.getByRole('dialog')
	await dialog.getByRole('button', { name: 'Активність', exact: false }).click()
	await dialog.getByRole('button', { name: 'Сила', exact: true }).click()
	await dialog.getByRole('button', { name: /4 Високе/ }).click()
	await dialog.getByRole('spinbutton', { name: 'Тривалість, хвилини' }).fill('45')

	await dialog.getByRole('button', { name: 'Записати: Сила' }).click()
	await expect(page.getByText('Силове тренування додано до щоденника.')).toBeVisible()
})

test('walking activity captures either steps or distance without requiring duration', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/')
	await expect(page.getByRole('heading', { name: 'Мета на сьогодні' })).toBeVisible()

	await page.getByRole('button', { name: 'Додати запис' }).click()
	const dialog = page.getByRole('dialog')
	await dialog.getByRole('button', { name: 'Активність', exact: false }).click()
	await expect(dialog.getByRole('group', { name: 'Спосіб вимірювання ходьби' })).toBeVisible()
	await dialog.getByRole('spinbutton', { name: 'Кількість кроків' }).fill('6200')
	await expect(dialog.getByRole('button', { name: 'Записати: Ходьба' })).toBeEnabled()
	await dialog.getByRole('button', { name: 'Записати: Ходьба' }).click()
	await expect(page.getByText('Ходьба додано до щоденника.')).toBeVisible()

	await page.getByRole('button', { name: 'Додати запис' }).click()
	const distanceDialog = page.getByRole('dialog')
	await distanceDialog.getByRole('button', { name: 'Активність', exact: false }).click()
	await distanceDialog.getByRole('button', { name: 'Відстань' }).click()
	await distanceDialog.getByRole('spinbutton', { name: 'Відстань, км' }).fill('3.5')
	await expect(distanceDialog.getByRole('button', { name: 'Записати: Ходьба' })).toBeEnabled()
	await distanceDialog.getByRole('spinbutton', { name: 'Тривалість, хвилини' }).fill('40')
	await distanceDialog.getByRole('button', { name: 'Записати: Ходьба' }).click()
	await expect(page.getByText('Ходьба додано до щоденника.')).toBeVisible()
})

test('yoga activity optionally records exercises with their own duration', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/')
	await expect(page.getByRole('heading', { name: 'Мета на сьогодні' })).toBeVisible()
	await page.getByRole('button', { name: 'Додати запис' }).click()

	const dialog = page.getByRole('dialog')
	await dialog.getByRole('button', { name: 'Активність', exact: false }).click()
	await dialog.getByRole('button', { name: 'Йога', exact: true }).click()
	await dialog.getByRole('button', { name: /3 Помірне/ }).click()
	const saveButton = dialog.getByRole('button', { name: 'Записати: Йога' })
	await expect(saveButton).toBeDisabled()
	await expect(
		dialog.getByText('Вкажіть загальну тривалість або додайте хоча б одну вправу з часом.'),
	).toBeVisible()
	await dialog.getByText('Додати вправи та час — за бажанням').click()
	await dialog.getByRole('button', { name: '+ Додати вправу' }).click()

	await dialog.getByRole('textbox', { name: 'Назва вправи 1' }).fill('Привітання сонцю')
	await expect(saveButton).toBeDisabled()
	await expect(
		dialog.getByText('Заповніть назву та тривалість від 1 до 600 хвилин або видаліть порожній рядок.'),
	).toBeVisible()
	await dialog.getByRole('spinbutton', { name: 'Тривалість вправи 1, хвилини' }).fill('15')
	await expect(saveButton).toBeEnabled()
	await expect(
		dialog.getByText('Заповніть назву та тривалість від 1 до 600 хвилин або видаліть порожній рядок.'),
	).not.toBeVisible()
	await saveButton.click()

	await expect(page.getByText('Йога додано до щоденника.')).toBeVisible()
})

test('quick drink logging requires confirmation and supports custom drink types', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/')
	await expect(page.getByRole('heading', { name: 'Мета на сьогодні' })).toBeVisible()
	await page.getByRole('button', { name: 'Додати запис' }).click()
	await page.getByRole('button', { name: /^Напій/ }).click()

	const dialog = page.getByRole('dialog')
	const recentDrinks = page.getByRole('group', { name: 'Нещодавно записані напої' })
	await expect(dialog).toHaveCSS('overflow-x', 'hidden')
	await expect.poll(() => dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
	await expect(recentDrinks).toHaveCSS('overflow-x', 'auto')
	await expect(recentDrinks).toHaveCSS('overscroll-behavior-x', 'contain')
	await expect.poll(() => recentDrinks.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
	const latte = recentDrinks.getByRole('button', { name: 'Обрати Лате, 300 мл' })
	await expect(latte).toBeVisible()
	await latte.click()
	await expect(latte).toHaveAttribute('aria-pressed', 'true')
	await expect(page.getByRole('button', { name: 'Записати Лате · 300 мл' })).toBeEnabled()
	await expect(page.getByText('Лате додано до щоденника.')).not.toBeVisible()
	await page.getByRole('button', { name: 'Записати Лате · 300 мл' }).click()
	await expect(page.getByText('Лате додано до щоденника.')).toBeVisible()

	await page.keyboard.press('Escape')
	await page.getByRole('button', { name: 'Додати запис' }).click()
	await page.getByRole('button', { name: /^Напій/ }).click()
	await page.getByRole('button', { name: 'Обрати напій' }).click()
	await expect(page.getByRole('button', { name: 'Інше', exact: true })).toHaveCount(0)
	await page.getByRole('button', { name: 'Кава', exact: true }).click()
	await dialog.getByRole('button', { name: 'Новий вид' }).click()
	await dialog.getByRole('textbox', { name: 'Назва виду кави' }).fill('Капучино')
	await expect(dialog.getByRole('button', { name: 'Записати Капучино' })).toBeEnabled()
	await dialog.getByRole('button', { name: 'Скасувати', exact: true }).click()

	await dialog.getByRole('button', { name: 'Чай', exact: true }).click()
	await dialog.getByText('Особиста помітка').click()
	await dialog.getByRole('checkbox', { name: 'Позначити можливим подразником' }).check()
	const irritantIngredient = dialog.getByRole('textbox', { name: 'Інгредієнт або компонент' })
	const irritantReason = dialog.getByRole('textbox', { name: 'Чому позначено' })
	await irritantIngredient.fill('Кофеїн')
	await irritantReason.fill('Особисте спостереження')
	await dialog.getByRole('button', { name: 'Чай', exact: true }).click()
	await expect(irritantIngredient).toHaveValue('Кофеїн')
	await expect(irritantReason).toHaveValue('Особисте спостереження')

	await dialog.getByRole('button', { name: 'Новий вид' }).click()
	await dialog.getByRole('textbox', { name: 'Назва виду чаю' }).fill('Зелений чай')
	await expect(dialog.getByRole('button', { name: 'Записати Зелений чай' })).toBeEnabled()
	await dialog.getByRole('button', { name: 'Скасувати', exact: true }).click()

	await page.getByRole('button', { name: 'Алкоголь', exact: true }).click()
	await page.getByRole('button', { name: 'Новий вид' }).click()
	await page.getByRole('textbox', { name: 'Назва виду алкоголю' }).fill('Пиво')
	await expect(page.getByRole('button', { name: 'Записати Пиво' })).toBeVisible()
	await page.getByRole('button', { name: /500 мл/ }).click()
	await expect(page.getByRole('spinbutton', { name: 'Або введіть об’єм вручну, мл' })).toHaveValue('500')
})
