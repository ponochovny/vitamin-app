import { expect, test } from '@playwright/test'

type DelayedPlanSaveWindow = Window & {
	__planSaveStarted?: boolean
	__releasePlanSave?: () => void
}

type DelayedExerciseSaveWindow = Window & {
	__exerciseSaveStarted?: boolean
	__releaseExerciseSave?: () => void
}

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
	await expect(page.getByRole('heading', { name: 'Маса тіла для тренувань' })).toBeVisible()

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
		await expect(page.getByRole('article', { name: 'Завершені тренування за сьогодні' })).toHaveCount(0)
		await expect
			.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
			.toBe(true)

		const addRecordButton = page.getByRole('button', { name: 'Додати запис' })
		await expect(addRecordButton).toBeVisible()
		const addRecordBox = await addRecordButton.boundingBox()
		expect(addRecordBox?.height ?? 0).toBeGreaterThanOrEqual(44)
		const workoutLink = page.getByRole('link', { name: 'Відкрити тренування' })
		await expect(workoutLink).toBeVisible()
		const workoutLinkBox = await workoutLink.boundingBox()
		expect(workoutLinkBox?.height ?? 0).toBeGreaterThanOrEqual(44)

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
	await dialog.getByRole('button', { name: 'Ходьба', exact: true }).click()
	await dialog.getByRole('spinbutton', { name: 'Кількість кроків' }).fill('1000')
	await expect(dialog.getByRole('button', { name: 'Записати: Ходьба' })).toBeEnabled()
	await dialog.getByRole('button', { name: 'Йога', exact: true }).click()
	await dialog.getByText('Додати вправи та час — за бажанням').click()
	await expect(dialog.getByRole('textbox', { name: 'Назва вправи 1' })).toHaveValue('Привітання сонцю')
	await expect(saveButton).toBeDisabled()

	await dialog.getByRole('spinbutton', { name: 'Тривалість вправи 1, хвилини' }).fill('15')
	await expect(saveButton).toBeEnabled()
	await expect(
		dialog.getByText('Заповніть назву та тривалість від 1 до 600 хвилин або видаліть порожній рядок.'),
	).not.toBeVisible()
	await saveButton.click()

	await expect(page.getByText('Йога додано до щоденника.')).toBeVisible()
})

test('exercise catalog searches standard exercises and saves custom ones', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 700 })
	await page.goto('/exercises')
	await expect(page.getByRole('heading', { name: 'Каталог вправ' })).toBeVisible()
	await expect(page.getByText('Планка', { exact: true })).toBeVisible()
	const hasHorizontalOverflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
	)
	expect(hasHorizontalOverflow).toBe(false)

	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/exercises')
	const search = page.getByRole('searchbox', { name: 'Пошук вправ' })
	await search.fill('планка')
	await expect(page.getByText('Планка', { exact: true })).toBeVisible()
	await expect(page.getByText('Присідання зі штангою', { exact: true })).not.toBeVisible()

	await search.fill('')
	await page.getByRole('button', { name: 'Спина', exact: true }).click()
	await expect(page.getByText('Тяга верхнього блока', { exact: true })).toBeVisible()
	await expect(page.getByText('Присідання зі штангою', { exact: true })).not.toBeVisible()
	await page.getByRole('button', { name: 'Усі вправи', exact: true }).click()

	await page.getByRole('button', { name: 'Додати свою вправу', exact: true }).click()
	const name = page.getByRole('textbox', { name: 'Назва вправи' })
	const saveButton = page.getByRole('button', { name: 'Зберегти вправу' })
	await name.fill('Планка')
	await expect(page.getByText('Така вправа вже є у каталозі. Спробуйте іншу назву.')).toBeVisible()
	await expect(saveButton).toBeDisabled()

	await name.fill('Тяга гумової стрічки')
	await page.getByLabel('Група').selectOption('back')
	await expect(saveButton).toBeEnabled()
	await saveButton.click()
	await expect(page.getByRole('status').getByText('Вправу додано до вашого каталогу.')).toBeVisible()
	await expect(page.getByText('Тяга гумової стрічки', { exact: true })).toBeVisible()
	await expect(page.getByText('Моя', { exact: true })).toBeVisible()

	await page.getByRole('button', { name: 'Додати свою вправу', exact: true }).click()
	await page.getByRole('textbox', { name: 'Назва вправи' }).fill('Тестова вправа для перевірки')
	await page.getByRole('button', { name: 'Зберегти вправу' }).click()

	await page.getByRole('link', { name: 'Сьогодні' }).click()
	await page.getByRole('link', { name: 'Відкрити тренування' }).click()
	await page.getByRole('navigation', { name: 'Розділи тренувань' }).getByRole('link', { name: 'Вправи' }).click()
	await expect(page.getByText('Тяга гумової стрічки', { exact: true })).toBeVisible()
	await expect(page.getByText('Тестова вправа для перевірки', { exact: true })).toBeVisible()
})

test('exercise creation form cannot be closed while its save is pending', async ({ page }) => {
	await page.goto('/exercises')
	await expect(page.getByRole('heading', { name: 'Каталог вправ' })).toBeVisible()
	await page.getByRole('button', { name: 'Додати свою вправу', exact: true }).click()
	const name = page.getByRole('textbox', { name: 'Назва вправи' })
	await name.fill('Вправа під час збереження')
	await page.evaluate(() => {
		const testWindow = window as DelayedExerciseSaveWindow
		const originalFetch = window.fetch.bind(window)
		window.fetch = async (input, init) => {
			const requestUrl = input instanceof Request ? input.url : String(input)
			const method = init?.method ?? (input instanceof Request ? input.method : 'GET')
			if (requestUrl.includes('/rest/v1/user_exercises') && method === 'POST') {
				const response = await originalFetch(input, init)
				testWindow.__exerciseSaveStarted = true
				await new Promise<void>((resolve) => {
					testWindow.__releaseExerciseSave = resolve
				})
				return response
			}
			return originalFetch(input, init)
		}
	})
	await page.getByRole('button', { name: 'Зберегти вправу' }).click()
	await page.waitForFunction(() => (window as DelayedExerciseSaveWindow).__exerciseSaveStarted === true)

	await page.getByRole('button', { name: 'Закрити форму', exact: true }).click()
	await expect(name).toHaveValue('Вправа під час збереження')
	await page.getByRole('button', { name: 'Закрити форму вправи' }).click()
	await expect(name).toHaveValue('Вправа під час збереження')
	await page.evaluate(() => (window as DelayedExerciseSaveWindow).__releaseExerciseSave?.())

	await expect(page.getByRole('status').getByText('Вправу додано до вашого каталогу.')).toBeVisible()
	await expect(name).not.toBeVisible()
})

test('workout plans preserve exercise order and optional targets', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 })
	await page.goto('/workouts')
	await expect(page.getByRole('heading', { name: 'Плани тренувань' })).toBeVisible()
	await expect(page.getByText('Збережені плани з’являться тут.')).toBeVisible()

	const hasInitialOverflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
	)
	expect(hasInitialOverflow).toBe(false)

	await page.getByRole('button', { name: 'Створити план' }).first().click()
	await expect(page.getByRole('heading', { name: 'Новий план тренування' })).toBeVisible()
	const hasEditorOverflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
	)
	expect(hasEditorOverflow).toBe(false)

	await page.setViewportSize({ width: 390, height: 844 })
	await page.getByRole('textbox', { name: 'Назва плану' }).fill('Тренування А')
	const search = page.getByRole('searchbox', { name: 'Пошук вправ для плану' })
	await search.fill('Планка')
	await page.getByRole('button', { name: 'Додати Планка' }).click()
	await search.fill('Присідання зі штангою')
	await page.getByRole('button', { name: 'Додати Присідання зі штангою' }).click()
	await page.getByRole('button', { name: 'Перемістити Присідання зі штангою вище' }).click()
	await page.getByRole('spinbutton', { name: 'Підходи для Присідання зі штангою' }).fill('3')
	await page.getByRole('spinbutton', { name: 'Повторення для Присідання зі штангою' }).fill('8')
	await page.getByRole('spinbutton', { name: 'Вага для Присідання зі штангою, кг' }).fill('37.5')
	await page.getByRole('button', { name: 'Зберегти план' }).click()

	await expect(page.getByRole('status').getByText('План тренування збережено.')).toBeVisible()
	const savedExercises = page.getByRole('list', { name: 'Вправи у плані «Тренування А»' }).getByRole('listitem')
	await expect(savedExercises).toHaveCount(2)
	await expect(savedExercises.nth(0)).toContainText('Присідання зі штангою')
	await expect(savedExercises.nth(0)).toContainText('37.5 кг')
	await expect(savedExercises.nth(1)).toContainText('Планка')

	await expect(page.getByRole('heading', { name: 'Тренування А' })).toBeVisible()
	await page.getByRole('button', { name: 'Редагувати план Тренування А' }).click()
	await expect(page.getByRole('spinbutton', { name: 'Підходи для Присідання зі штангою' })).toHaveValue('3')
	await page.getByRole('textbox', { name: 'Назва плану' }).fill('Тренування А оновлене')
	await page.getByRole('button', { name: 'Зберегти зміни' }).click()
	await expect(page.getByRole('status').getByText('План оновлено.')).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Тренування А оновлене' })).toBeVisible()

	await page.getByRole('button', { name: 'Створити план' }).first().click()
	await page.getByRole('textbox', { name: 'Назва плану' }).fill('Тренування Б')
	const secondPlanSearch = page.getByRole('searchbox', { name: 'Пошук вправ для плану' })
	await secondPlanSearch.fill('Планка')
	await page.getByRole('button', { name: 'Додати Планка' }).click()
	await page.getByRole('button', { name: 'Зберегти план' }).click()
	await expect(page.getByRole('status').getByText('План тренування збережено.')).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Тренування Б' })).toBeVisible()

	await page.getByRole('button', { name: 'Редагувати план Тренування А оновлене' }).click()
	await page.getByRole('textbox', { name: 'Назва плану' }).fill('Тренування А перевірене')
	await page.getByRole('button', { name: 'Зберегти зміни' }).click()
	await expect(page.getByRole('status').getByText('План оновлено.')).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Тренування А перевірене' })).toBeVisible()
	await expect(page.getByRole('heading', { name: 'Тренування Б' })).toBeVisible()
})

test('workout graph shows empty dates and supports browsing previous weeks', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 760 })
	await page.goto('/training')

	const calendar = page.getByRole('region', { name: 'Календар тренувань' })
	await expect(calendar.getByText('За цей день тренувань немає.')).toBeVisible()
	await expect(calendar.getByRole('button', { name: 'Наступний тиждень' })).toBeDisabled()
	await calendar.getByRole('button', { name: 'Попередній тиждень' }).click()
	await expect(calendar.getByText('За цей день тренувань немає.')).toBeVisible()
	await calendar.getByRole('button', { name: 'Наступний тиждень' }).click()
	await expect(calendar.getByRole('button', { name: 'Наступний тиждень' })).toBeDisabled()
	await expect
		.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth))
		.toBe(true)
})

test('a stale workout-plan save does not show its error in a reopened editor', async ({ page }) => {
	await page.goto('/workouts')
	await page.getByRole('button', { name: 'Створити план' }).first().click()
	await page.getByRole('textbox', { name: 'Назва плану' }).fill('План для перевірки')
	await page.getByRole('searchbox', { name: 'Пошук вправ для плану' }).fill('Планка')
	await page.getByRole('button', { name: 'Додати Планка' }).click()
	await page.getByRole('button', { name: 'Зберегти план' }).click()
	await expect(page.getByRole('status').getByText('План тренування збережено.')).toBeVisible()

	await page.getByRole('button', { name: 'Редагувати план План для перевірки' }).click()
	await page.getByRole('textbox', { name: 'Назва плану' }).fill('Змінений план')
	await page.evaluate(() => {
		const testWindow = window as DelayedPlanSaveWindow
		const originalFetch = window.fetch.bind(window)
		window.fetch = async (input, init) => {
			const requestUrl = input instanceof Request ? input.url : String(input)
			const method = init?.method ?? (input instanceof Request ? input.method : 'GET')
			if (requestUrl.includes('/rest/v1/workout_templates') && method === 'PATCH') {
				testWindow.__planSaveStarted = true
				await new Promise<void>((resolve) => {
					testWindow.__releasePlanSave = resolve
				})
				return new Response(JSON.stringify({ message: 'Mock plan save failure.' }), {
					status: 500,
					headers: { 'content-type': 'application/json' },
				})
			}
			return originalFetch(input, init)
		}
	})
	await page.getByRole('button', { name: 'Зберегти зміни' }).click()
	await page.waitForFunction(() => (window as DelayedPlanSaveWindow).__planSaveStarted === true)

	await page.getByRole('button', { name: 'Закрити редактор плану' }).click()
	await page.getByRole('button', { name: 'Редагувати план План для перевірки' }).click()
	await expect(page.getByRole('textbox', { name: 'Назва плану' })).toHaveValue('План для перевірки')
	await page.evaluate(() => (window as DelayedPlanSaveWindow).__releasePlanSave?.())

	await expect(page.getByRole('heading', { name: 'Редагування плану' })).toBeVisible()
	await expect(page.getByRole('alert')).toHaveCount(0)
})

test('workout sessions resume through a dark runner and save each set before advancing', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/account')
	const profileWeight = page.getByRole('spinbutton', { name: 'Маса тіла для оцінки тренувань, кілограми' })
	await profileWeight.fill('80')
	await expect(profileWeight).toHaveValue('80')
	await page.getByRole('button', { name: 'Зберегти масу тіла' }).click()
	await expect(page.getByRole('status').getByText('Масу тіла збережено.')).toBeVisible()

	await page.getByRole('link', { name: 'Сьогодні' }).click()
	await page.getByRole('link', { name: 'Відкрити тренування' }).click()
	await page.getByRole('navigation', { name: 'Розділи тренувань' }).getByRole('link', { name: 'Плани' }).click()
	await page.getByRole('button', { name: 'Створити план' }).first().click()
	await page.getByRole('textbox', { name: 'Назва плану' }).fill('Сесія для перевірки')

	const search = page.getByRole('searchbox', { name: 'Пошук вправ для плану' })
	await search.fill('Планка')
	await page.getByRole('button', { name: 'Додати Планка' }).click()
	await page.getByRole('spinbutton', { name: 'Підходи для Планка' }).fill('2')
	await page.getByRole('spinbutton', { name: 'Повторення для Планка' }).fill('8')
	await search.fill('Присідання зі штангою')
	await page.getByRole('button', { name: 'Додати Присідання зі штангою' }).click()
	await search.fill('Віджимання')
	await page.getByRole('button', { name: 'Додати Віджимання' }).click()
	await page.getByRole('button', { name: 'Зберегти план' }).click()
	await expect(page.getByRole('status').getByText('План тренування збережено.')).toBeVisible()

	await page.getByRole('navigation', { name: 'Розділи тренувань' }).getByRole('link', { name: 'Тренування' }).click()
	await expect(page.getByRole('heading', { name: 'Почати за планом' })).toBeVisible()
	const sessionRouteEntrance = page.evaluate(
		() =>
			new Promise<boolean>((resolve) => {
				const timeout = window.setTimeout(() => resolve(false), 1500)
				const onTransition = (event: Event) => {
					const target = event.target
					if (target instanceof HTMLElement && target.classList.contains('route-enter-active')) {
						window.clearTimeout(timeout)
						document.removeEventListener('transitionrun', onTransition, true)
						resolve(true)
					}
				}
				document.addEventListener('transitionrun', onTransition, true)
			}),
	)
	await page.getByRole('button', { name: 'Почати', exact: true }).click()
	await expect(page).toHaveURL(/\/training\/[0-9a-f-]+$/)
	await expect(page.getByRole('heading', { name: 'Планка', level: 1 })).toBeVisible()
	expect(await sessionRouteEntrance).toBe(true)

	await page.setViewportSize({ width: 320, height: 760 })
	const hasHorizontalOverflow = await page.evaluate(
		() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
	)
	expect(hasHorizontalOverflow).toBe(false)
	await page.getByRole('button', { name: 'Показати чергу вправ' }).click()
	const queue = page.getByRole('list', { name: 'Порядок вправ' })
	const pushUps = queue.getByRole('listitem').filter({ hasText: 'Віджимання' })
	const squats = queue.getByRole('listitem').filter({ hasText: 'Присідання зі штангою' })
	await pushUps.locator('[draggable="true"]').dragTo(squats, {
		targetPosition: { x: 32, y: 8 },
	})
	await expect(queue.getByRole('listitem').nth(1)).toContainText('Віджимання')
	await pushUps.getByRole('button', { name: 'Перемістити Віджимання нижче' }).click()
	await expect(queue.getByRole('listitem').nth(2)).toContainText('Віджимання')
	await pushUps.getByRole('button', { name: 'Перемістити Віджимання вище' }).click()
	await expect(queue.getByRole('listitem').nth(1)).toContainText('Віджимання')

	const reps = page.getByRole('spinbutton', { name: 'Фактичні повторення' })
	const formActions = page.locator('form').getByRole('button')
	await expect(formActions.nth(0)).toHaveAccessibleName('Зберегти підхід')
	await expect(formActions.nth(1)).toHaveAccessibleName('Пропустити вправу')
	await expect(formActions.nth(2)).toHaveAccessibleName('Завершити вправу')
	await expect(reps).toHaveValue('8')
	await expect(page.getByRole('spinbutton', { name: 'Тривалість вправи, хвилини' })).toHaveCount(0)
	await reps.fill('10')
	await page.getByRole('button', { name: 'Зберегти підхід' }).click()
	const savedSets = page.getByRole('region', { name: 'Збережені підходи' }).getByRole('listitem')
	await expect(savedSets).toHaveCount(1)
	await expect(page.getByRole('button', { name: 'Завершити вправу' })).toBeEnabled()

	await savedSets.getByRole('button', { name: 'Редагувати підхід 1' }).click()
	await reps.fill('11')
	await page.getByRole('button', { name: 'Зберегти зміни' }).click()
	await expect(page.getByRole('button', { name: 'Зберегти підхід' })).toBeEnabled()
	await reps.fill('12')
	await page.getByRole('button', { name: 'Зберегти підхід' }).click()
	await expect(savedSets).toHaveCount(2)
	await expect(savedSets.nth(1)).toContainText('Підхід 2')

	await page.getByRole('button', { name: 'Завершити вправу' }).click()
	await expect(page.getByRole('heading', { name: 'Віджимання', level: 1 })).toBeVisible()

	await page.getByRole('button', { name: 'Пропустити вправу' }).click()
	await expect(page.getByRole('heading', { name: 'Присідання зі штангою', level: 1 })).toBeVisible()
	await queue.getByRole('button', { name: 'Обрати Віджимання, пропущено' }).click()
	await expect(page.getByRole('heading', { name: 'Віджимання', level: 1 })).toBeVisible()
	await expect(page.getByText('Пропущено · можна відновити')).toBeVisible()
	await expect(page.getByRole('spinbutton', { name: 'Фактичні повторення' })).toHaveCount(0)
	await page.getByRole('button', { name: 'Відновити вправу' }).click()
	await expect(queue.getByRole('button', { name: 'Обрати Віджимання', exact: true })).toBeVisible()
	await page.getByRole('spinbutton', { name: 'Фактичні повторення' }).fill('6')
	await page.getByRole('button', { name: 'Зберегти підхід' }).click()
	await expect(page.getByRole('button', { name: 'Завершити вправу' })).toBeEnabled()
	await page.getByRole('button', { name: 'Завершити вправу' }).click()
	await expect(queue.getByRole('button', { name: 'Обрати Віджимання, виконано' })).toBeVisible()
	await queue.getByRole('button', { name: 'Обрати Віджимання, виконано' }).click()
	await expect(savedSets).toHaveCount(1)
	await page.getByRole('button', { name: 'Редагувати підхід 1' }).click()
	await page.getByRole('spinbutton', { name: 'Фактичні повторення' }).fill('7')
	await page.getByRole('button', { name: 'Зберегти зміни' }).click()
	await expect(page.getByText('7 повт.')).toBeVisible()
	await expect(page.getByRole('button', { name: 'Редагувати підхід 1' })).toHaveText('Змінити')
	await page.getByRole('button', { name: 'Додати підхід' }).click()
	await page.getByRole('spinbutton', { name: 'Фактичні повторення' }).fill('8')
	await page.getByRole('button', { name: 'Зберегти підхід' }).click()
	await expect(savedSets).toHaveCount(2)
	await expect(savedSets.nth(1)).toContainText('Підхід 2')

	await queue.getByRole('button', { name: 'Обрати Присідання зі штангою' }).click()
	await page.getByRole('spinbutton', { name: 'Фактичні повторення' }).fill('8')
	await page.getByRole('spinbutton', { name: 'Фактична вага, кг' }).fill('30')
	await page.getByRole('button', { name: 'Зберегти підхід' }).click()
	await expect(savedSets).toHaveCount(1)
	await page.getByRole('button', { name: 'Завершити вправу' }).click()
	const duration = page.getByRole('spinbutton', { name: 'Загальна тривалість тренування, хвилини' })
	const bodyWeight = page.getByRole('spinbutton', { name: 'Маса тіла для оцінки тренування, кілограми' })
	await duration.fill('30')
	await expect(bodyWeight).toHaveValue('80')
	await expect(page.getByText('≈ 210 ккал', { exact: true })).toBeVisible()
	await page.getByRole('button', { name: 'Завершити тренування' }).click()

	await expect(page.getByRole('heading', { name: 'Гарна робота' })).toBeVisible()
	await expect(page.getByText('Записано підходів')).toBeVisible()
	await expect(page.getByText('Пропущено вправ')).toBeVisible()
	await expect(page.getByText('≈ 210 ккал', { exact: true })).toBeVisible()
	await expect(page.getByText('≈ 49 ккал', { exact: true })).toHaveCount(0)

	await page.locator('header').getByRole('link', { name: 'До тренувань' }).click()
	const calendar = page.getByRole('region', { name: 'Календар тренувань' })
	const completedWorkoutDay = calendar.getByRole('button', { name: /1 завершене тренування/ })
	await expect(completedWorkoutDay).toHaveAttribute('aria-pressed', 'true')
	await expect(calendar.getByText('Сесія для перевірки')).toBeVisible()
	await expect(calendar.getByText('≈ 210 ккал', { exact: true })).toBeVisible()
	await calendar.getByRole('link', { name: 'Відкрити тренування «Сесія для перевірки»' }).click()
	await expect(page.getByRole('heading', { name: 'Гарна робота' })).toBeVisible()
	await expect(page.getByText('Віджимання', { exact: true })).toBeVisible()
	const savedSquatSet = page.getByRole('list', { name: 'Підходи: Присідання зі штангою' }).getByRole('listitem')
	await expect(savedSquatSet).toContainText('8 повт.')
	await expect(savedSquatSet).toContainText('30 кг')
	await page.locator('header').getByRole('link', { name: 'До тренувань' }).click()
	await calendar.getByRole('button', { name: 'Попередній тиждень' }).click()
	await expect(calendar.getByText('За цей день тренувань немає.')).toBeVisible()
	await calendar.getByRole('button', { name: 'Наступний тиждень' }).click()
	await expect(calendar.getByText('Сесія для перевірки')).toBeVisible()

	const workoutProgress = page.getByRole('region', { name: 'Прогрес за вправами' })
	await expect(workoutProgress.getByRole('button', { name: /Обрати вправу Віджимання/ })).toBeVisible()
	await workoutProgress.getByRole('button', { name: '30 днів' }).click()
	await expect(workoutProgress.getByRole('button', { name: '30 днів' })).toHaveAttribute('aria-pressed', 'true')
	await workoutProgress.getByRole('button', { name: '90 днів' }).click()
	await workoutProgress.getByRole('button', { name: /Обрати вправу Віджимання/ }).click()
	await expect(workoutProgress.getByText('Максимум повторень за підхід')).toBeVisible()
	await workoutProgress.getByRole('button', { name: /Обрати вправу Присідання зі штангою/ }).click()
	await expect(workoutProgress.getByText('Найбільша вага за день')).toBeVisible()
	await page.setViewportSize({ width: 320, height: 760 })
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
	const squatProgressLink = workoutProgress.getByRole('link', { name: /30 кг/ }).first()
	await expect(squatProgressLink).toBeVisible()
	await squatProgressLink.click()
	await expect(page.getByRole('heading', { name: 'Гарна робота' })).toBeVisible()
	await expect(page.getByRole('list', { name: 'Підходи: Присідання зі штангою' }).getByRole('listitem')).toContainText('30 кг')
	await page.locator('header').getByRole('link', { name: 'До тренувань' }).click()

	await page.getByRole('link', { name: 'Сьогодні' }).click()
	const workoutTile = page.getByRole('article', { name: 'Завершені тренування за сьогодні' })
	await expect(workoutTile).toContainText('1 тренування завершено')
	await expect(workoutTile).toContainText('≈ 210 ккал')

	await page.getByRole('link', { name: 'Журнал' }).click()
	await page.getByRole('button', { name: /Сьогодні/ }).click()
	const historyWorkoutTile = page.getByRole('region', { name: 'Підсумок силових тренувань' })
	await expect(historyWorkoutTile).toContainText('Сесія для перевірки')
	await expect(historyWorkoutTile).toContainText('≈ 210 ккал')
})

test('unfinished workouts can be permanently deleted with their saved sets', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 })
	await page.goto('/workouts')
	await page.getByRole('button', { name: 'Створити план' }).first().click()
	await page.getByRole('textbox', { name: 'Назва плану' }).fill('План для видалення')
	const search = page.getByRole('searchbox', { name: 'Пошук вправ для плану' })
	await search.fill('Планка')
	await page.getByRole('button', { name: 'Додати Планка' }).click()
	await page.getByRole('button', { name: 'Зберегти план' }).click()
	await expect(page.getByRole('status').getByText('План тренування збережено.')).toBeVisible()

	await page
		.getByRole('navigation', { name: 'Розділи тренувань' })
		.getByRole('link', { name: 'Тренування' })
		.click()
	await page.getByRole('button', { name: 'Почати', exact: true }).click()
	await expect(page).toHaveURL(/\/training\/[0-9a-f-]+$/)
	await page.getByRole('spinbutton', { name: 'Фактичні повторення' }).fill('10')
	await page.getByRole('button', { name: 'Зберегти підхід' }).click()
	await expect(page.getByRole('region', { name: 'Збережені підходи' }).getByRole('listitem')).toHaveCount(1)
	await page.getByRole('link', { name: 'До тренувань' }).click()

	const sessionCard = page
		.getByRole('region', { name: 'Незавершені тренування' })
		.getByRole('listitem')
		.filter({ hasText: 'План для видалення' })
	await expect(sessionCard).toBeVisible()

	await page.setViewportSize({ width: 390, height: 844 })
	expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

	const cancelConfirmation = page.waitForEvent('dialog').then(async (dialog) => {
		const message = dialog.message()
		await dialog.dismiss()
		return message
	})
	await sessionCard.getByRole('button', { name: 'Видалити' }).click()
	expect(await cancelConfirmation).toContain('Усі збережені підходи буде видалено')
	await expect(sessionCard).toBeVisible()

	const deleteConfirmation = page.waitForEvent('dialog').then(async (dialog) => {
		const message = dialog.message()
		await dialog.accept()
		return message
	})
	await sessionCard.getByRole('button', { name: 'Видалити' }).click()
	expect(await deleteConfirmation).toContain('Усі збережені підходи буде видалено')

	await expect(page.getByText('Незавершених тренувань немає.')).toBeVisible()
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
