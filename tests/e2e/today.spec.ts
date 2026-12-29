import { expect, test } from '@playwright/test';
import { PHONE, seedDeck, skipPlacement, waitForScripts } from './helpers';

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
	await page.getByTestId('today-shelf-tune').filter({ hasText: 'Blue Bossa' }).click();

	await expect(page.getByTestId('tune-chart')).toBeVisible();
	await expect(page.getByTestId('today-ink-count')).toContainText('bars in ink');
	const play = page.getByTestId('today-play');
	await expect(play).toHaveText(/Play bars \d+ to \d+/);
	await expect(page.getByTestId('today-homework')).toHaveAttribute('href', '/homework');

	// Blue Bossa's preset id hashes to the brown palette entry (worked out by hand in
	// today.test.ts), which differs from the root default (blue), so a Today that stops
	// setting its tune colour, or an ink fill, fails.
	const { fill, tune } = await play.evaluate((el) => {
		const probe = document.createElement('span');
		probe.style.backgroundColor = 'var(--color-tune-brown)';
		el.parentElement!.appendChild(probe);
		const tune = getComputedStyle(probe).backgroundColor;
		probe.remove();
		return { fill: getComputedStyle(el).backgroundColor, tune };
	});
	expect(fill, 'the Play button is filled with the tune colour').toBe(tune);

	const box = await play.boundingBox();
	expect(box!.height, 'Play button height').toBeGreaterThanOrEqual(44);
	const tabBar = await page.getByTestId('bottom-tab-bar').boundingBox();
	expect(box!.y + box!.height, 'Play button clears the tab bar').toBeLessThanOrEqual(tabBar!.y);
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

test('the sheet closes on navigation and gives focus back to the chord that opened it', async ({
	page
}) => {
	await skipPlacement(page);
	await page.goto('/tunes');
	await page.goto('/');
	await page.getByTestId('today-shelf-tune').first().click();
	const chord = page.getByTestId('chart-chord').first();
	await chord.click();
	await expect(page.getByTestId('lookup-sheet')).toBeVisible();

	// A tap on the sheet's own padding or heading is not a backdrop tap.
	const sheet = await page.getByTestId('lookup-sheet').boundingBox();
	await page.mouse.click(sheet!.x + 4, sheet!.y + sheet!.height - 4);
	await expect(page.getByTestId('lookup-sheet')).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(page.getByTestId('chart-chord').first()).toBeFocused();

	// A back gesture is client-side navigation (the sheet lives in the layout), so it must close it.
	await page.getByRole('link', { name: 'Tunes' }).last().click();
	await expect(page).toHaveURL(/\/tunes$/);
	await page.getByTestId('find-chord').fill('Dm7');
	await page.keyboard.press('Enter');
	await expect(page.getByTestId('lookup-sheet')).toBeVisible();
	await page.evaluate(() => history.back());
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByTestId('lookup-sheet')).toHaveCount(0);
});

test('the header field opens Lookup and the settings button reaches settings', async ({ page }) => {
	await skipPlacement(page);
	await page.goto('/tunes');
	await waitForScripts(page);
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

// Chords of Blue Bossa; seedDeck writes mature cards with masteryDayCount 3, above the ink threshold.
const BLUE_BOSSA_CHORDS = ['Cm7', 'Fm7', 'Dm7b5', 'G7', 'Ebm7', 'Ab7', 'Dbmaj7'];

test('a tune with every bar in ink offers the whole tune and the next tune', async ({ page }) => {
	await skipPlacement(page);
	await page.goto('/');
	await page.getByTestId('today-shelf-tune').filter({ hasText: 'Blue Bossa' }).click();
	await expect(page.getByTestId('today-title')).toBeVisible();
	await seedDeck(
		page,
		BLUE_BOSSA_CHORDS.map((symbol) => ({ factId: `chord-formula:${symbol}`, mode: 'see-play' as const }))
	);
	await page.reload();

	await expect(page.getByTestId('today-ink-count')).toContainText('16 of 16');
	await expect(page.getByTestId('today-complete')).toBeVisible();
	await expect(page.getByTestId('today-whole')).toBeVisible();
	await expect(page.getByTestId('today-play')).toHaveCount(0);
	await expect(page.getByTestId('today-next')).toBeVisible();
});

test('a tune put on the stand from Tunes is the one Today shows', async ({ page }) => {
	await skipPlacement(page);
	await page.goto('/');
	await page.getByTestId('today-shelf-tune').filter({ hasText: 'Blue Bossa' }).click();
	await expect(page.getByTestId('today-title')).toHaveText('Blue Bossa');

	await page.goto('/tunes');
	await waitForScripts(page);
	await page.getByTestId('preset-card').filter({ hasText: 'Autumn Leaves' }).first().click();
	const rows = page.getByTestId('song-row');
	await expect(rows).toHaveCount(2);
	await expect(rows.first().getByTestId('song-ink-count')).toContainText('bars in ink');
	const autumn = rows.filter({ hasText: 'Autumn Leaves' });
	await autumn.getByTestId('song-stand').click();
	await expect(autumn.getByTestId('song-stand')).toHaveAttribute('aria-pressed', 'true');

	await page.getByRole('link', { name: 'Today' }).first().click();
	await expect(page.getByTestId('today-title')).toContainText('Autumn Leaves');
});

test('deleting the tune on the stand leaves Today on the first active tune', async ({ page }) => {
	await skipPlacement(page);
	await page.goto('/');
	await page.getByTestId('today-shelf-tune').filter({ hasText: 'Blue Bossa' }).click();
	await expect(page.getByTestId('today-title')).toBeVisible();

	await page.goto('/tunes');
	await waitForScripts(page);
	await page.getByTestId('preset-card').filter({ hasText: 'Autumn Leaves' }).first().click();
	const autumn = page.getByTestId('song-row').filter({ hasText: 'Autumn Leaves' });
	await autumn.getByTestId('song-stand').click();
	await autumn.getByTestId('song-open').click();
	await page.getByTestId('delete-song').click();
	await page.getByTestId('confirm-delete').click();
	await expect(page.getByTestId('song-row')).toHaveCount(1);

	await page.getByRole('link', { name: 'Today' }).first().click();
	await expect(page.getByTestId('today-title')).toHaveText('Blue Bossa');
});

// Intent (a bug this fixes): Enter in the header search before the page's
// scripts have run submitted the form natively, reloading the page and losing
// what was typed.
test('an early Enter in the header search keeps what was typed', async ({ page }) => {
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/_app/immutable/**/*.js', async (route) => {
		await held;
		await route.continue();
	});
	await page.goto('/', { waitUntil: 'commit' });
	const search = page.getByTestId('find-chord');
	await search.fill('Cm7');
	await search.press('Enter');
	release();
	await expect(page.getByTestId('find-submit')).toBeEnabled();
	await expect(search).toHaveValue('Cm7');
	await search.press('Enter');
	await expect(page.getByTestId('lookup-panel')).toBeVisible();
});
