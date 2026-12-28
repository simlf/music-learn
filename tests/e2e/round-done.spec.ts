import { expect, test, type Page } from '@playwright/test';
import { DESKTOP, PHONE, exhaustIntroBudget, seedDeck, skipPlacement } from './helpers';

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

const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const PHRASE_KEYS: Record<string, string[]> = {
	Cm7: ['C', 'D♯', 'G', 'A♯'],
	Fm7: ['F', 'G♯', 'C', 'D♯']
};

const keyLocator = (page: Page, note: string) =>
	page.locator(`[aria-label="${note} key"]:visible, [aria-label="${note} key, selected"]:visible`).first();

async function clearKeys(page: Page) {
	for (const key of await page.locator('[aria-label$="key, selected"]:visible').all()) await key.click();
}

async function playNotes(page: Page, notes: string[]) {
	await clearKeys(page);
	for (const note of notes) await keyLocator(page, note).click();
}

/** Answers whatever the round shows until its end card appears. */
async function playRoundToEnd(page: Page): Promise<void> {
	const check = page.getByRole('button', { name: /^check$/i });
	let lastSignature = '';
	let repeats = 0;
	for (let step = 0; step < 150; step += 1) {
		if (await page.getByTestId('session-end-card').isVisible()) return;
		await page.waitForTimeout(250);

		const signature = await page.locator('main').innerText();
		repeats = signature === lastSignature ? repeats + 1 : 0;
		lastSignature = signature;
		expect(repeats, `the round is stuck on: ${signature.replace(/\s+/g, ' ').slice(0, 160)}`).toBeLessThan(40);

		const next = page.locator('main button:visible', { hasText: /^(next|continue|got it)/i });
		const bridgeChips = page.locator('[data-testid="bridge-chip-choices"] button:visible');
		const nameChoices = page.locator('[data-testid="name-choices"] button:visible');

		if (await next.count()) {
			await next.first().click();
		} else if (await bridgeChips.count()) {
			await bridgeChips.nth(repeats % (await bridgeChips.count())).click();
		} else if (await nameChoices.count()) {
			await nameChoices.nth(repeats % (await nameChoices.count())).click();
		} else if (await check.isVisible()) {
			if (await page.getByTestId('practice-chord-drill').count()) {
				const symbol = ((await page.getByTestId('chord-glyph-text').first().textContent()) ?? '').trim();
				// A hint never changes the grade, so Fm7 is answered wrong and shown the answer.
				await playNotes(page, symbol === 'Fm7' ? ['C'] : (PHRASE_KEYS[symbol] ?? []));
			} else if (await page.getByTestId('bridge-instruction').count()) {
				const pairs: string[][] = [];
				for (let a = 0; a < 12; a += 1) for (let b = a + 1; b < 12; b += 1) pairs.push([SHARP[a], SHARP[b]]);
				await playNotes(page, pairs[repeats % pairs.length]);
			} else {
				const ghosts = page.locator('[data-ghost]:visible:not([data-ghost="false"]):not([data-ghost=""])');
				for (let rung = 0; rung < 4 && (await ghosts.count()) === 0; rung += 1) {
					const cta = page.locator('[data-testid="progression-hint-cta"] button').first();
					if (!(await cta.isVisible())) break;
					await cta.click();
				}
				await clearKeys(page);
				for (const ghost of await ghosts.all()) await ghost.click();
			}
			await check.click();
		}
	}
	throw new Error('the round did not reach its end card');
}

for (const [name, viewport] of [
	['phone', PHONE],
	['laptop', DESKTOP]
] as const) {
	test(`${name}: the round-done card inks the right answer's bars and keeps the wrong answer's bars in pencil`, async ({ page }, testInfo) => {
		test.setTimeout(240_000);
		await page.setViewportSize(viewport);
		await skipPlacement(page);
		// This journey presses Check and Next; Flow's own journey is the component tests.
		await page.addInitScript(() => window.localStorage.setItem('music-learn:pace', 'step'));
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
