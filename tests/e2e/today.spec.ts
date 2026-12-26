import { expect, test } from '@playwright/test';
import { PHONE, skipPlacement } from './helpers';

/**
 * Today is the web root and the installed app's start_url: a fresh install
 * reaches a playable round in two taps after the placement question, and the
 * header opens Lookup as a sheet over any page. Real viewport, real CSS.
 */

test.use({ viewport: PHONE });

test('a fresh install reaches the first question in two taps after placement', async ({ page }) => {
	await page.goto('/');
	await page.getByTestId('practice-placement-triads').click();

	// Tap 1: a tune from the shelf. Tap 2: the one primary button.
	await page.getByTestId('today-shelf-tune').first().click();
	await expect(page.getByTestId('today-title')).toBeVisible();
	await page.getByTestId('today-play').click();

	await expect(page.getByTestId('question-source-tag')).toBeVisible();
});

test('Today shows the chart and keeps one Play button in reach', async ({ page }) => {
	await skipPlacement(page);
	await page.goto('/');
	await page.getByTestId('today-shelf-tune').first().click();

	await expect(page.getByTestId('tune-chart')).toBeVisible();
	await expect(page.getByTestId('today-ink-count')).toContainText('bars in ink');
	const play = page.getByTestId('today-play');
	await expect(play).toHaveText(/Play bars \d+ to \d+/);
	await expect(page.getByTestId('today-homework')).toHaveAttribute('href', '/homework');

	const fill = await play.evaluate((el) => getComputedStyle(el).backgroundColor);
	const tune = await page.evaluate(() =>
		getComputedStyle(document.documentElement).getPropertyValue('--color-tune').trim()
	);
	expect(tune, 'the page sets a tune colour').not.toBe('');
	expect(fill).not.toBe('rgba(0, 0, 0, 0)');

	const box = await play.boundingBox();
	expect(box!.height, 'Play button height').toBeGreaterThanOrEqual(44);
	expect(box!.y + box!.height, 'Play button stays inside the viewport').toBeLessThanOrEqual(PHONE.height);
});

test('a chord in the chart opens Lookup as a sheet, and Escape closes it', async ({ page }) => {
	await skipPlacement(page);
	await page.goto('/');
	await page.getByTestId('today-shelf-tune').first().click();
	await page.getByTestId('chart-chord').first().click();

	await expect(page.getByTestId('lookup-sheet')).toBeVisible();
	await expect(page.getByTestId('chord-result')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('lookup-sheet')).toHaveCount(0);
});

test('the header field opens Lookup and the settings button reaches settings', async ({ page }) => {
	await skipPlacement(page);
	await page.goto('/tunes');
	await page.getByTestId('find-chord').fill('Dm7');
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('lookup-sheet')).toBeVisible();
	await page.keyboard.press('Escape');

	await page.getByTestId('settings-button').click();
	await expect(page).toHaveURL(/\/settings$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
});

test('old routes still land on their new home', async ({ page }) => {
	await skipPlacement(page);
	await page.goto('/songs');
	await expect(page).toHaveURL(/\/tunes$/);
	await page.goto('/progress');
	await expect(page).toHaveURL(/\/settings$/);
});
