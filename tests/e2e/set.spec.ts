import { expect, test, type Page } from '@playwright/test';
import { PHONE, seedDeck, skipPlacement } from './helpers';

/**
 * The set and the tempo marks (approved plan MUL-24, part band-and-sit-in):
 * three tunes fully in ink fill the three slots, a whole chorus with every
 * chord in time earns that tempo mark, and with three tunes the band plays them
 * straight through.
 *
 * Three small custom tunes are saved straight into the app's own storage and
 * every chord of them is seeded as known, so each tune is fully in ink without
 * playing three rounds. Sound is off, so every pass runs on the silent clock.
 */

const SONGS = [
	{ id: 'tune-one', name: 'Tune One', chords: ['Cm7', 'Cm7', 'Fm7', 'Fm7'] },
	{ id: 'tune-two', name: 'Tune Two', chords: ['Dm7', 'G7', 'Dm7', 'G7'] },
	{ id: 'tune-three', name: 'Tune Three', chords: ['Am7', 'D7', 'Am7', 'D7'] }
];

const KEYS: Record<string, string[]> = {
	Cm7: ['C', 'D♯', 'G', 'A♯'],
	Fm7: ['F', 'G♯', 'C', 'D♯']
};

async function playKeys(page: Page, notes: string[]): Promise<void> {
	for (const note of notes) {
		await page
			.locator(`[aria-label="${note} key"]:visible, [aria-label="${note} key, selected"]:visible`)
			.first()
			.click();
	}
}

test('three finished tunes fill the set, a whole chorus in time earns a mark, and the band plays the set', async ({ page }, testInfo) => {
	test.setTimeout(150_000);
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.setViewportSize(PHONE);
	await skipPlacement(page);
	await page.addInitScript((songs) => {
		localStorage.setItem('music-learn:sound', 'false');
		localStorage.setItem(
			'music-learn:songs',
			JSON.stringify(
				songs.map((song) => ({
					id: song.id,
					name: song.name,
					chordSymbols: song.chords,
					createdAt: '2026-12-20T10:00:00.000Z',
					source: 'custom',
					active: true
				}))
			)
		);
	}, SONGS);
	await page.goto('/');
	await seedDeck(
		page,
		['Cm7', 'Fm7', 'Dm7', 'G7', 'Am7', 'D7'].map((symbol) => ({
			factId: `chord-formula:${symbol}`,
			mode: 'see-play' as const
		}))
	);

	// Tunes: the set fills in the order the tunes joined, with no mark earned yet.
	await page.goto('/tunes');
	const slots = page.getByTestId('set-slot');
	await expect(slots).toHaveCount(3);
	await expect(slots.nth(2)).toHaveAttribute('data-filled', 'true');
	await expect(slots.nth(0)).toContainText('Tune One');
	await expect(page.locator('[data-testid="song-mark"][data-earned="true"]')).toHaveCount(0);
	await expect(page.getByTestId('set-play')).toBeVisible();
	await page.screenshot({ path: testInfo.outputPath('tunes-set.png'), fullPage: true });

	// A whole chorus, every chord in time, at Up: the Up mark.
	await page.goto('/sit-in?song=tune-one&from=0&to=4');
	await page.getByTestId('sit-in-tempo-up').click();
	await page.getByTestId('sit-in-start').click();
	for (const symbol of ['Cm7', 'Fm7']) {
		await expect(page.getByTestId('sit-in-chord')).toHaveAttribute('data-symbol', symbol, {
			timeout: 15_000
		});
		await playKeys(page, KEYS[symbol]);
		await expect(page.getByTestId('sit-in-state')).toHaveText('In time.');
	}
	await expect(page.getByTestId('sit-in-score')).toHaveText('2 of 2 chords in time', {
		timeout: 20_000
	});
	await expect(page.getByTestId('sit-in-mark-earned')).toHaveText('In the pocket. Tune One has its Up mark.');
	await page.screenshot({ path: testInfo.outputPath('sit-in-mark.png'), fullPage: true });

	await page.goto('/tunes');
	const row = page.getByTestId('song-row').filter({ hasText: 'Tune One' });
	await expect(row.locator('[data-mark="up"]')).toHaveAttribute('data-earned', 'true');
	await expect(row.locator('[data-mark="ballad"]')).toHaveAttribute('data-earned', 'false');
	await expect(
		page.getByTestId('song-row').filter({ hasText: 'Tune Two' }).locator('[data-earned="true"]')
	).toHaveCount(0);

	// With three tunes in the set the band plays them straight through.
	await page.getByTestId('set-play').click();
	await page.getByTestId('set-start').click();
	for (const name of ['Tune One', 'Tune Two', 'Tune Three']) {
		await expect(page.getByTestId('set-now')).toHaveText(name, { timeout: 40_000 });
	}
	await expect(page.getByTestId('set-start')).toHaveText('Play the set again', { timeout: 40_000 });
	expect(errors).toEqual([]);
});

test('a tune with a bar still in pencil does not join the set and earns no mark', async ({ page }) => {
	test.setTimeout(90_000);
	await page.setViewportSize(PHONE);
	await skipPlacement(page);
	await page.addInitScript(() => {
		localStorage.setItem('music-learn:sound', 'false');
		localStorage.setItem(
			'music-learn:songs',
			JSON.stringify([
				{
					id: 'half',
					name: 'Half Done',
					chordSymbols: ['Cm7', 'Cm7', 'Fm7', 'Fm7'],
					createdAt: '2026-12-20T10:00:00.000Z',
					source: 'custom',
					active: true
				}
			])
		);
	});
	await page.goto('/');
	await seedDeck(page, [{ factId: 'chord-formula:Cm7', mode: 'see-play' }]);

	// Today offers to sit in on the tune so far: bar 1 to the last bar in ink.
	await page.goto('/');
	await expect(page.getByTestId('today-sit-in')).toHaveAttribute('href', /from=0&to=2$/);

	await page.goto('/tunes');
	await expect(page.locator('[data-testid="set-slot"][data-filled="true"]')).toHaveCount(0);
	await expect(page.getByTestId('set-play')).toHaveCount(0);

	// Every chord in ink is in time, but the tune is not fully in ink: no mark.
	await page.goto('/sit-in?song=half&from=0&to=4');
	await page.getByTestId('sit-in-tempo-up').click();
	await page.getByTestId('sit-in-start').click();
	await expect(page.getByTestId('sit-in-chord')).toHaveAttribute('data-symbol', 'Cm7', {
		timeout: 15_000
	});
	await playKeys(page, KEYS.Cm7);
	await expect(page.getByTestId('sit-in-score')).toHaveText('1 of 1 chords in time', {
		timeout: 20_000
	});
	await expect(page.getByTestId('sit-in-mark-earned')).toHaveCount(0);
	await expect(page.getByTestId('sit-in-mark-hint')).toBeVisible();
});
