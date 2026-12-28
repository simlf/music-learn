import { expect, test, type Page } from '@playwright/test';
import { PHONE, exhaustIntroBudget, seedDeck, skipPlacement } from './helpers';
import { PHRASE_KEYS, playRoundToEnd } from './helpers';

/**
 * The game layer's journey (approved plan MUL-24, part band-and-sit-in): play a
 * round to the band, watch the chart go into ink as the band reaches each bar,
 * then sit in on the phrase and read the result.
 *
 * Blue Bossa's phrase is Cm7 and Fm7. Both are seeded one day short of ink; the
 * round answers Cm7 right and Fm7 wrong, so Cm7's bars go into ink and the band
 * lays out on Fm7. The sit-in then asks only Cm7 (the one chord in ink).
 *
 * Sound is on for the round-end pass, so the real engine (Tone, the Transport,
 * the sampled piano) runs in the browser; the test hears nothing and asserts
 * only that it raised no page error and that the cues and the ink came in order.
 * The sit-in follows by a client-side link, so it runs on the same engine
 * with sound still on; the silent clock has its own journey below, which
 * turns sound off before the page loads (audio.ts reads the flag once).
 */

const CM7_KEYS = ['C', 'D♯', 'G', 'A♯'];

async function playKeys(page: Page, notes: string[]): Promise<void> {
	for (const note of notes) {
		await page
			.locator(`[aria-label="${note} key"]:visible, [aria-label="${note} key, selected"]:visible`)
			.first()
			.click();
	}
}

async function playRoundToBand(page: Page): Promise<void> {
	await page.setViewportSize(PHONE);
	await skipPlacement(page);
	await exhaustIntroBudget(page);
	await page.goto('/');
	await page.getByTestId('today-shelf-tune').filter({ hasText: 'Blue Bossa' }).click();
	await seedDeck(
		page,
		Object.keys(PHRASE_KEYS).map((symbol) => ({
			factId: `chord-formula:${symbol}`,
			mode: 'see-play' as const,
			masteryDayCount: 1
		}))
	);
	await page.reload();
	await page.getByTestId('today-play').click();
	await playRoundToEnd(page);
}

test('plays a round to the band and sits in on the phrase', async ({ page }, testInfo) => {
	test.setTimeout(150_000);
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));

	await playRoundToBand(page);

	// The band counts in, and the chart starts as it stood.
	const chart = page.getByTestId('practice-end-chart');
	await expect(page.getByTestId('practice-end-band')).toContainText(/The band counts in/);
	await expect(chart.locator('[data-bar="0"]')).toHaveAttribute('data-ink', 'pencil');
	await expect(page.getByTestId('practice-end-count')).toHaveText('0 of 16 bars in ink');
	await expect(page.getByTestId('practice-end-done')).toBeVisible();

	// Bar 1 goes into ink as the band reaches it; bars 3 and 4 (Fm7) are laid out on and stay pencil.
	await expect(chart.locator('[data-bar="0"]')).toHaveAttribute('data-ink', 'ink', { timeout: 15_000 });
	await expect(page.getByTestId('practice-end-count')).toHaveText(/^[1-6] of 16 bars in ink$/);
	await page.screenshot({ path: testInfo.outputPath('band-playing.png'), fullPage: true });

	// The pass ends and the chart tells what went into ink: Cm7's six bars.
	await expect(page.getByTestId('practice-end-chart-line')).toBeVisible({ timeout: 30_000 });
	await expect(page.getByTestId('practice-end-count')).toHaveText('6 of 16 bars in ink');
	await expect(chart.locator('[data-bar="2"]')).toHaveAttribute('data-ink', 'pencil');
	await page.screenshot({ path: testInfo.outputPath('band-done.png'), fullPage: true });

	// Sit in on the phrase, at Up.
	await page.getByTestId('practice-end-sit-in').click();
	await expect(page.getByTestId('sit-in-range')).toHaveText('Bars 1 to 4');
	await page.getByTestId('sit-in-tempo-up').click();
	await page.getByTestId('sit-in-start').click();
	await expect(page.getByTestId('sit-in-count')).toBeVisible();
	await expect(page.getByTestId('sit-in-chord')).toHaveAttribute('data-symbol', 'Cm7', {
		timeout: 10_000
	});
	await playKeys(page, CM7_KEYS);
	await expect(page.getByTestId('sit-in-state')).toHaveText('In time.');
	await page.screenshot({ path: testInfo.outputPath('sit-in-playing.png'), fullPage: true });
	await expect(page.getByTestId('sit-in-score')).toHaveText('1 of 1 chords in time', {
		timeout: 20_000
	});
	// A phrase is not a whole chorus: no mark, and nothing scolds.
	await expect(page.getByTestId('sit-in-mark-earned')).toHaveCount(0);
	await page.screenshot({ path: testInfo.outputPath('sit-in-result.png'), fullPage: true });

	// A second pass with no key pressed reads 0 of 1 and loses nothing.
	await page.getByTestId('sit-in-again').click();
	await page.getByTestId('sit-in-tempo-up').click();
	await page.getByTestId('sit-in-start').click();
	await expect(page.getByTestId('sit-in-score')).toHaveText('0 of 1 chords in time', {
		timeout: 20_000
	});

	await page.getByTestId('sit-in-finish').click();
	await expect(page).toHaveURL(/\/$/);
	expect(errors).toEqual([]);
});

test('with sound off the bars still go into ink in time, and Done stops the pass', async ({
	page
}) => {
	test.setTimeout(150_000);
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	// audio.ts reads the sound flag once, so it is set before any page loads.
	await page.addInitScript(() => localStorage.setItem('music-learn:sound', 'false'));

	await playRoundToBand(page);
	const chart = page.getByTestId('practice-end-chart');
	await expect(page.getByTestId('practice-end-band')).toContainText(/The band counts in/);
	await expect(chart.locator('[data-bar="0"]')).toHaveAttribute('data-ink', 'pencil');
	await expect(chart.locator('[data-bar="0"]')).toHaveAttribute('data-ink', 'ink', { timeout: 15_000 });

	// Done mid-pass leaves for Today and the band does not carry on over it.
	await expect(page.getByTestId('practice-end-chart-line')).toHaveCount(0);
	await page.getByTestId('practice-end-done').click();
	await expect(page).toHaveURL(/\/$/);
	await page.waitForTimeout(500);
	expect(errors).toEqual([]);
});
