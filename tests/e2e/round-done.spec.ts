import { expect, test } from '@playwright/test';
import { DESKTOP, PHONE, PHRASE_KEYS, exhaustIntroBudget, playRoundToEnd, seedDeck, skipPlacement } from './helpers';

/**
 * A real round from Today to its end card: the phrase chords are seeded one day
 * short of ink, Cm7 is answered right and Fm7 wrong, then shown the answer. The end card must draw the chart with Cm7's bars newly inked
 * and Fm7's bars still in pencil, in the tune's colour.
 *
 * The round also queues synthetic progression questions, which write no grade.
 * Their answers are read from the drill itself: the name step by trying each
 * choice, the play step by the ghost keys the hint ladder reveals, the bridge by
 * trying note pairs.
 */

for (const [name, viewport] of [
	['phone', PHONE],
	['laptop', DESKTOP]
] as const) {
	test(`${name}: the round-done card inks the right answer's bars and keeps the wrong answer's bars in pencil`, async ({ page }, testInfo) => {
		test.setTimeout(240_000);
		await page.setViewportSize(viewport);
		// The band pass inks the chart bar by bar; this test reads the chart as the round left it.
		await page.emulateMedia({ reducedMotion: 'reduce' });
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

		const chart = page.getByTestId('practice-end-chart');
		await expect(chart).toBeVisible();
		// Blue Bossa's Cm7 bars (0, 1, 6, 7, 14, 15) turned ink in this round; the Fm7 bars (2, 3) did not.
		for (const index of [0, 1, 6, 7, 14, 15]) {
			const bar = chart.locator(`[data-testid="chart-bar"][data-bar="${index}"]`);
			await expect(bar, `bar ${index} is newly inked`).toHaveAttribute('data-ink', 'ink');
			await expect(bar).toHaveAttribute('data-new', '');
		}
		for (const index of [2, 3]) {
			await expect(
				chart.locator(`[data-testid="chart-bar"][data-bar="${index}"]`),
				`bar ${index} answered wrong stays pencil`
			).toHaveAttribute('data-ink', 'pencil');
		}

		await page.screenshot({ path: testInfo.outputPath(`round-done-${name}.png`), fullPage: true });
		await page.getByTestId('practice-end-done').click();
		await expect(page).toHaveURL(/\/$/);
	});
}
