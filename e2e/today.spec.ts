import { expect, test } from '@playwright/test';
import { open } from './helpers.ts';

test('shows what needs water as photo tiles, filtered by room', async ({ page }) => {
	await open(page, '/');
	await expect(page.getByText('5 plants need water')).toBeVisible();
	await expect(page.getByText('2d late')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
	// Coming up is a row per day; open one to see its plants.
	await expect(page.getByRole('link', { name: /Cactus/ })).toBeHidden();
	const day = page.locator('summary', { hasText: '1 plant' });
	await expect(day).toContainText(/[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}/);
	await day.click();
	await expect(page.getByRole('link', { name: /Cactus/ })).toBeVisible();

	await page.getByRole('button', { name: 'Kitchen', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Watered Basil' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Watered Fern' })).toBeHidden();
	await page.getByRole('button', { name: 'All', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Watered Fern' })).toBeVisible();
});

test('tapping a tile waters it, and tapping again undoes it', async ({ page }) => {
	await open(page, '/');
	await page.getByRole('button', { name: 'Watered Fern' }).click();
	await expect(page.getByRole('status')).toContainText('Watered Fern');
	await expect(page.getByText('4 plants need water')).toBeVisible();

	await page.getByRole('button', { name: 'Undo watering Fern' }).click();
	await expect(page.getByRole('button', { name: 'Watered Fern' })).toBeVisible();
	await expect(page.getByText('5 plants need water')).toBeVisible();
});

test('a tile shows it’s watered on the tap, and goes back if the server says no', async ({
	page
}) => {
	await open(page, '/');
	let answer = () => {};
	await page.route(
		(url) => url.search === '?/water',
		async (route) => {
			await new Promise<void>((r) => (answer = r));
			await route.fulfill({
				contentType: 'application/json',
				body: JSON.stringify({
					type: 'failure',
					status: 404,
					data: '[{"error":1},"That plant has gone"]'
				})
			});
		}
	);
	await page.getByRole('button', { name: 'Watered Fern' }).click();
	// Before the server answers.
	await expect(page.getByRole('button', { name: 'Undo watering Fern' })).toBeVisible();
	answer();
	await expect(page.getByRole('button', { name: 'Watered Fern' })).toBeVisible();
	await expect(page.getByRole('alert')).toHaveText('That plant has gone');
});

test('still damp puts it off for a few days, and Undo puts it back', async ({ page }) => {
	await open(page, '/');
	await page.getByRole('button', { name: 'Basil is still damp' }).click();
	await expect(page.getByRole('status')).toContainText('Basil: looking again soon');
	await expect(page.getByRole('button', { name: 'Undo Basil still damp' })).toBeVisible();
	await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
	await expect(page.getByRole('button', { name: 'Basil is still damp' })).toBeVisible();
});

test('the same kind in the same room is one tile, watered together', async ({ page }) => {
	await open(page, '/');
	await page.getByRole('button', { name: 'Watered Spider plant ×2' }).click();
	await expect(page.getByRole('status')).toContainText('Watered Spider plant ×2');
	await expect(page.getByText('3 plants need water')).toBeVisible();
	await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
	await expect(page.getByText('5 plants need water')).toBeVisible();

	// ×2 splits it, to say one is still damp.
	await page.getByRole('button', { name: 'Show the 2 separately' }).click();
	await page.getByRole('button', { name: 'Spider plant (small) is still damp' }).click();
	await expect(page.getByRole('button', { name: 'Watered Spider plant (big)' })).toBeVisible();
	await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
	await expect(page.getByText('5 plants need water')).toBeVisible();
});
