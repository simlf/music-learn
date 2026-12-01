import { expect, test, type Page } from '@playwright/test';
import { DESKTOP, PHONE, SCREENSHOT_DIR } from './helpers';

/**
 * Homework (/homework) in real Chromium against the production build:
 * PDF page + exercise entry, note reading as a plain page to read, and the
 * rhythm drill: the written rhythm is on screen before and during the run, but
 * nothing says where the pulse is in it unless correction mode is turned on.
 *
 * TIMING IS DETERMINISTIC: the metronome tests install Playwright's fake
 * clock before the app loads, so `performance.now()` and `setTimeout` (what
 * the metronome grid runs on) only move when the test calls `clock.runFor`.
 */

const PREFS_KEY = 'music-learn:homework-prefs';

async function presetPrefs(page: Page, bpm: number, countInBars: number): Promise<void> {
	await page.addInitScript(
		([key, value]) => {
			// Only seed once, so a reload test can see what the app itself saved.
			if (!localStorage.getItem(key)) localStorage.setItem(key, value);
		},
		[PREFS_KEY, JSON.stringify({ bpm, countInBars })]
	);
}

async function openExercise(page: Page, kind: 'reading' | 'rhythm', pageNo: string, ex: string) {
	await page.getByTestId(`kind-${kind}`).click();
	await page.getByTestId('homework-page').fill(pageNo);
	await page.getByTestId('homework-exercise').fill(ex);
	await page.getByTestId('homework-exercise').press('Enter');
}

test.describe('page and exercise entry', () => {
	test.use({ viewport: DESKTOP });

	test('typing a PDF page and an exercise number opens that exercise', async ({ page }) => {
		await page.goto('/homework');
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Homework');

		await openExercise(page, 'reading', '7', '2');
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('PDF page 7, exercise 2');
		// Exercise 2 is two lines of 14 quarter notes.
		await expect(page.getByTestId('reading-line-0')).toBeVisible();
		await expect(page.getByTestId('reading-line-1')).toBeVisible();

		await openExercise(page, 'rhythm', '13', '67');
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('PDF page 13, exercise 67');
		await expect(page.getByTestId('rhythm-drill')).toBeVisible();
		await expect(page.getByTestId('reading-staff')).toHaveCount(0);
	});

	test('a page or exercise that is not in the app says what is', async ({ page }) => {
		await page.goto('/homework');
		await openExercise(page, 'reading', '99', '1');
		await expect(page.getByTestId('homework-error')).toContainText('Pages available: 7, 8, 20, 34');
		await openExercise(page, 'reading', '34', '1');
		await expect(page.getByTestId('homework-error')).toContainText('available on that page: 7, 8');
		await openExercise(page, 'reading', 'x', '');
		await expect(page.getByTestId('homework-error')).toContainText('whole numbers');
		await expect(page.getByTestId('homework-exercise-view')).toHaveCount(0);
	});

	test('the shortcuts open an exercise and the URL carries it, so a reload returns to it', async ({ page }) => {
		await page.goto('/homework');
		await page.getByTestId('kind-rhythm').click();
		await page.getByTestId('pick-12-65').click();
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('PDF page 12, exercise 65');
		await expect(page).toHaveURL(/book=rhythm&page=12&ex=65/);

		await page.reload();
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('PDF page 12, exercise 65');
		await expect(page.getByTestId('rhythm-drill')).toBeVisible();
	});

	test('Practice links to it', async ({ page }) => {
		await page.goto('/practice');
		await page.getByTestId('practice-homework-link').click();
		await expect(page).toHaveURL(/\/homework/);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Homework');
	});
});

test.describe('note reading', () => {
	test.use({ viewport: DESKTOP });

	test('is a plain page to read: no answer buttons, no progress, no score', async ({ page }) => {
		await page.goto('/homework');
		await openExercise(page, 'reading', '7', '1');
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-note', 'G4');
		await expect(page.getByTestId('reading-answers')).toHaveCount(0);
		await expect(page.getByTestId('reading-progress')).toHaveCount(0);
		await page.keyboard.press('g');
		await expect(page.getByTestId('reading-summary')).toHaveCount(0);
		await expect(page.getByTestId('homework-last')).toHaveCount(0);
	});

	test('the hybrid exercises 7 and 8 are grand staves read across both hands', async ({ page }) => {
		await page.goto('/homework');
		await openExercise(page, 'reading', '34', '7');
		await expect(page.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'grand');
		await expect(page.getByTestId('reading-line-2')).toBeVisible();
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-note', 'A3');
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-staff', 'bass');
		await expect(page.getByTestId('reading-note-1')).toHaveAttribute('data-staff', 'treble');
		await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-grand-staff-desktop.png`, fullPage: true });

		await openExercise(page, 'reading', '34', '8');
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('PDF page 34, exercise 8');
		await expect(page.getByTestId('reading-line-2')).toBeVisible();
	});

	test('draws the bass clef on the F line and the treble clef on the G line, on a phone', async ({ page }) => {
		await page.setViewportSize(PHONE);
		await page.goto('/homework');
		await openExercise(page, 'reading', '20', '1');
		const line = page.getByTestId('reading-line-0');
		const staffYs = await line.evaluate((svg) =>
			Array.from(svg.querySelectorAll('line'))
				.filter((l) => l.getAttribute('x1') === '4' && l.getAttribute('x2') !== '4')
				.map((l) => l.getBoundingClientRect().top + l.getBoundingClientRect().height / 2)
		);
		expect(staffYs).toHaveLength(5);
		// The bass clef's two dots sit either side of the 4th line (F3), so the line is inside the clef's
		// top half and the F3 notehead on it is centred between them.
		const f = staffYs[3];
		const clef = (await line.getByTestId('reading-clef-bass').boundingBox())!;
		expect(clef.y).toBeLessThan(f);
		expect(clef.y + clef.height).toBeGreaterThan(f);
		// The clef starts at the staff's top line and does not hang above or below the staff by more than a space.
		const space = staffYs[0] - staffYs[1];
		expect(clef.y).toBeGreaterThanOrEqual(staffYs[4] - space * 0.3);
		expect(clef.y + clef.height).toBeLessThanOrEqual(staffYs[0] + space * 0.3);
		await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-bass-clef-phone.png`, fullPage: false });

		await openExercise(page, 'reading', '7', '1');
		const treble = (await page.getByTestId('reading-line-0').getByTestId('reading-clef-treble').boundingBox())!;
		const trebleYs = await page.getByTestId('reading-line-0').evaluate((svg) =>
			Array.from(svg.querySelectorAll('line'))
				.filter((l) => l.getAttribute('x1') === '4' && l.getAttribute('x2') !== '4')
				.map((l) => l.getBoundingClientRect().top + l.getBoundingClientRect().height / 2)
		);
		const g = trebleYs[1];
		expect(treble.y).toBeLessThan(g);
		expect(treble.y + treble.height).toBeGreaterThan(g);
	});

	test('fits a phone: no sideways page scroll', async ({ page }) => {
		await page.setViewportSize(PHONE);
		await page.goto('/homework');
		await openExercise(page, 'reading', '34', '8');
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
		await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-reading-phone.png`, fullPage: true });
	});
});

test.describe('rhythm: on a phone', () => {
	test.use({ viewport: PHONE });

	test('wraps into systems that fit the screen: no sideways scroll, notation inside the viewport', async ({ page }) => {
		await page.goto('/homework');
		await openExercise(page, 'rhythm', '13', '67');
		const notation = page.getByTestId('rhythm-notation');
		await expect(notation).toBeVisible();
		const box = (await notation.boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
		// Notes are big enough to read: a quarter-note head is at least 7px wide.
		const head = (await page.getByTestId('rhythm-note-0').locator('path').first().boundingBox())!;
		expect(head.width).toBeGreaterThanOrEqual(7);
		await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-rhythm-phone.png`, fullPage: true });
	});
});

test.describe('rhythm: the metronome', () => {
	test.use({ viewport: DESKTOP });

	test.beforeEach(async ({ page }) => {
		await presetPrefs(page, 120, 1); // 500 ms per beat, one-bar count-in
		await page.clock.install({ time: 0 });
	});

	/** Freezes the page clock after load so the beat only moves when the test says. */
	async function freeze(page: Page): Promise<void> {
		await page.clock.pauseAt(600_000);
	}

	test('engraves the rhythm before Start and keeps it, with no position marker, while it runs', async ({ page }) => {
		await page.goto('/homework');
		await freeze(page);
		await openExercise(page, 'rhythm', '12', '66');
		const notation = page.getByTestId('rhythm-notation');
		await expect(notation).toBeVisible();
		// 5 bars of 4/4: 42 notes and rests in all, a time signature and a final barline drawn.
		await expect(notation.locator('[data-testid^="rhythm-note-"]')).toHaveCount(42);
		await expect(page.getByTestId('rhythm-timesig')).toHaveCount(2);
		await expect(page.getByTestId('rhythm-tap')).toHaveCount(0);
		await expect(page.getByTestId('rhythm-instruction')).toContainText('4/4');
		await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-rhythm-idle.png`, fullPage: true });

		await page.getByTestId('rhythm-start').click();
		await page.clock.runFor(3000); // count-in over, bars running
		await expect(page.getByTestId('rhythm-notation')).toBeVisible();
		await expect(page.getByTestId('rhythm-playhead')).toHaveCount(0);
		await expect(notation.locator('[data-lit]')).toHaveCount(0);
		await expect(page.getByTestId('rhythm-result')).toHaveCount(0);
		await expect(page.getByTestId('rhythm-tap')).toHaveCount(0);
		await page.clock.runFor(500);
		await expect(page.getByTestId('rhythm-playhead')).toHaveCount(0);
		await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-rhythm-running.png`, fullPage: true });
	});

	test('correction mode is off by default, shows the pulse on the rhythm when on, and resets for a new exercise', async ({ page }) => {
		await page.goto('/homework');
		await freeze(page);
		await openExercise(page, 'rhythm', '12', '64'); // 3/4, 'e e e e e s s' then 'q q q'
		await expect(page.getByTestId('rhythm-reveal-off')).toHaveAttribute('aria-pressed', 'true');
		await page.getByTestId('rhythm-start').click();
		await page.clock.runFor(1500); // past the one-bar count-in: beat 0 of the exercise sounds now
		await expect(page.getByTestId('rhythm-playhead')).toHaveCount(0);

		await page.getByTestId('rhythm-reveal-on').click();
		const playhead = page.getByTestId('rhythm-playhead');
		await expect(playhead).toHaveCount(1);
		await expect(page.getByTestId('rhythm-notation').locator('[data-lit="true"]').first()).toBeVisible();
		const x0 = Number(await playhead.getAttribute('x'));
		await page.clock.runFor(500);
		await expect(playhead).toHaveCount(1);
		expect(Number(await playhead.getAttribute('x'))).toBeGreaterThan(x0);
		await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-rhythm-correction.png`, fullPage: true });

		await page.getByTestId('rhythm-reveal-off').click();
		await expect(page.getByTestId('rhythm-playhead')).toHaveCount(0);

		// On again, then another exercise: it starts hidden.
		await page.getByTestId('rhythm-reveal-on').click();
		await openExercise(page, 'rhythm', '12', '65');
		await expect(page.getByTestId('rhythm-reveal-off')).toHaveAttribute('aria-pressed', 'true');
		await expect(page.getByTestId('rhythm-playhead')).toHaveCount(0);
		await expect(page.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'false');
	});

	test('counts in, clicks on until stopped, changes tempo live', async ({ page }) => {
		await page.goto('/homework');
		await freeze(page);
		await openExercise(page, 'rhythm', '12', '64'); // 3/4
		await page.getByTestId('rhythm-start').click();

		await expect(page.getByTestId('rhythm-countin')).toHaveText('3');
		await expect(page.getByTestId('beat-dot-0')).toHaveAttribute('data-active', 'true');
		await page.clock.runFor(500);
		await expect(page.getByTestId('beat-dot-1')).toHaveAttribute('data-active', 'true');
		await expect(page.getByTestId('beat-dot-0')).toHaveAttribute('data-active', 'false');
		await page.clock.runFor(1000);
		await expect(page.getByTestId('rhythm-countin')).toHaveCount(0);

		// Live tempo change from the preset row, no restart.
		await page.getByTestId('metronome-presets').getByRole('button', { name: '60' }).click();
		await expect(page.getByTestId('metronome-bpm')).toContainText('60');
		await page.clock.runFor(120_000);
		await expect(page.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'true');

		await page.getByTestId('rhythm-stop').click();
		await expect(page.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'false');
		await expect(page.getByTestId('beat-dots')).toHaveCount(0);
	});

	test('tempo and count-in are controllable and remembered after a reload', async ({ page }) => {
		await page.goto('/homework');
		await freeze(page);
		await openExercise(page, 'rhythm', '12', '64');
		await expect(page.getByTestId('metronome-bpm')).toContainText('120');
		await page.getByRole('button', { name: 'Slower' }).click();
		await page.getByRole('button', { name: 'Slower' }).click();
		await expect(page.getByTestId('metronome-bpm')).toContainText('110');
		await page.getByTestId('metronome-countin').getByRole('button', { name: '2 bars' }).click();

		await page.reload();
		await openExercise(page, 'rhythm', '12', '64');
		await expect(page.getByTestId('metronome-bpm')).toContainText('110');
		await expect(
			page.getByTestId('metronome-countin').getByRole('button', { name: '2 bars' })
		).toHaveAttribute('aria-pressed', 'true');
	});
});
