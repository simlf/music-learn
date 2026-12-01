import { expect, test, type Page } from '@playwright/test';
import { DESKTOP, PHONE, SCREENSHOT_DIR } from './helpers';

/** The two phone sizes the review asked for, and a landscape phone on a music desk. */
const PHONE_360 = { width: 360, height: 800 };
const PHONE_390 = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };

/**
 * Homework (/homework) in real Chromium against the production build:
 * PDF page + exercise entry; note reading as a drill that fits the phone screen
 * ("page at a glance": the whole exercise on screen, nothing scrolls, answer by
 * note name or MIDI); and the rhythm drill: the written rhythm is on screen
 * before and during the run, but nothing says where the pulse is in it unless
 * correction mode is turned on.
 *
 * An opened exercise REPLACES the picker and hides the app header and tab bar,
 * so a test that opens a second exercise first goes Back to the list.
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
	// An open exercise hides the picker: go back to the list first.
	const back = page.getByTestId('homework-back');
	// After a reload the open exercise is restored on hydration; wait for
	// either the drill or the picker so isVisible() does not race it.
	await expect(back.or(page.getByTestId(`kind-${kind}`))).toBeVisible();
	if (await back.isVisible()) await back.click();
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
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('p.7 · No.2');
		// Exercise 2 is two printed lines of 14 quarter notes: all 28 notes are on screen.
		await expect(page.getByTestId('reading-note-0')).toBeVisible();
		await expect(page.getByTestId('reading-note-27')).toBeVisible();

		await openExercise(page, 'rhythm', '13', '67');
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('p.13 · No.67');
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

	test('an opened exercise takes the screen: the picker is out of the way, the app header and tab bar step aside, Back returns', async ({ page }) => {
		await page.setViewportSize(PHONE_390);
		await page.goto('/homework');
		await expect(page.getByTestId('bottom-tab-bar')).toBeVisible();
		await expect(page.getByTestId('masthead')).toBeVisible();
		await page.getByTestId('pick-7-1').click();
		await expect(page.getByTestId('homework-exercise-view')).toBeVisible();
		await expect(page.getByTestId('homework-form')).toHaveCount(0);
		await expect(page.getByTestId('bottom-tab-bar')).toHaveCount(0);
		await expect(page.getByTestId('masthead')).toHaveCount(0);
		await page.getByTestId('homework-back').click();
		await expect(page.getByTestId('homework-form')).toBeVisible();
		await expect(page.getByTestId('bottom-tab-bar')).toBeVisible();
		await expect(page.getByTestId('masthead')).toBeVisible();
	});

	test('the shortcuts open an exercise and the URL carries it, so a reload returns to it', async ({ page }) => {
		await page.goto('/homework');
		await page.getByTestId('kind-rhythm').click();
		await page.getByTestId('pick-12-65').click();
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('p.12 · No.65');
		await expect(page).toHaveURL(/book=rhythm&page=12&ex=65/);

		await page.reload();
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('p.12 · No.65');
		await expect(page.getByTestId('rhythm-drill')).toBeVisible();
	});

	test('Practice links to it', async ({ page }) => {
		await page.goto('/practice');
		await page.getByTestId('practice-homework-link').click();
		await expect(page).toHaveURL(/\/homework/);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Homework');
	});
});

/** Every note of the current page is inside the viewport and above the answer dock. */
async function expectPageOnScreen(page: Page, viewport: { width: number; height: number }) {
	const dock = (await page.getByTestId('reading-dock').boundingBox())!;
	const notes = page.locator('[data-testid^="reading-note-"]');
	const count = await notes.count();
	expect(count).toBeGreaterThan(0);
	for (let i = 0; i < count; i++) {
		const box = (await notes.nth(i).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
		expect(box.y).toBeGreaterThanOrEqual(0);
		expect(box.y + box.height).toBeLessThanOrEqual(dock.y + 1);
	}
}

async function noScroll(page: Page): Promise<{ x: number; y: number }> {
	return page.evaluate(() => ({
		x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		y: document.documentElement.scrollHeight - document.documentElement.clientHeight
	}));
}

test.describe('note reading', () => {
	test.use({ viewport: DESKTOP });

	test('is a drill you answer with the note names: the right letter greys the note, the wrong one is kept and shows the right letter', async ({ page }) => {
		await page.goto('/homework');
		await openExercise(page, 'reading', '7', '1');
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-note', 'G4');
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-state', 'current');
		await page.getByTestId('reading-key-G').click();
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-state', 'ok');
		await expect(page.getByTestId('reading-note-1')).toHaveAttribute('data-state', 'current');
		// note 1 is C5: answering D is wrong, is recorded, shows the RIGHT letter and moves on.
		await page.getByTestId('reading-key-D').click();
		await expect(page.getByTestId('reading-note-1')).toHaveAttribute('data-state', 'bad');
		await expect(page.getByTestId('reading-label-1')).toHaveText('C');
		await expect(page.getByTestId('reading-note-2')).toHaveAttribute('data-state', 'current');
		// a physical keyboard works too.
		await page.keyboard.press('c'); // note 2 is C4
		await expect(page.getByTestId('reading-note-2')).toHaveAttribute('data-state', 'ok');
		await expect(page.getByTestId('reading-progress')).toHaveAttribute('data-percent', '10'); // 3 of 29
	});

	test('reading a whole exercise ends on a score, and Again starts over', async ({ page }) => {
		await page.goto('/homework');
		await openExercise(page, 'reading', '20', '1');
		const count = await page.locator('[data-testid^="reading-note-"]').count();
		expect(count).toBeGreaterThan(20);
		for (let i = 0; i < count; i++) {
			const letter = (await page.getByTestId(`reading-note-${i}`).getAttribute('data-note'))![0];
			await page.getByTestId(`reading-key-${letter}`).click();
		}
		await expect(page.getByTestId('reading-score')).toHaveText(`${count} of ${count} read right`);
		await page.getByTestId('reading-again').click();
		await expect(page.getByTestId('reading-done')).toHaveCount(0);
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-state', 'current');
	});

	test('steps through the book with next and previous', async ({ page }) => {
		await page.goto('/homework');
		await openExercise(page, 'reading', '7', '1');
		await page.getByTestId('homework-next').click();
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('p.7 · No.2');
		await page.getByTestId('homework-prev').click();
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('p.7 · No.1');
		await expect(page.getByTestId('homework-prev')).toHaveCount(0);
	});

	test('the hybrid exercises 7 and 8 are grand staves read across both hands', async ({ page }) => {
		await page.goto('/homework');
		await openExercise(page, 'reading', '34', '7');
		await expect(page.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'grand');
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-note', 'A3');
		await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-staff', 'bass');
		await expect(page.getByTestId('reading-note-1')).toHaveAttribute('data-staff', 'treble');
		await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-grand-staff-desktop.png` });

		await openExercise(page, 'reading', '34', '8');
		await expect(page.getByTestId('homework-exercise-title')).toHaveText('p.34 · No.8');
		await expect(page.getByTestId('reading-note-0')).toBeVisible();
	});
});

for (const [name, viewport] of [
	['360 wide', PHONE_360],
	['390 wide', PHONE_390]
] as const) {
	test.describe(`note reading on a phone, ${name}`, () => {
		test.use({ viewport });

		for (const [kind, pageNo, ex] of [
			['treble', '7', '1'],
			['treble, dense with ledger lines', '8', '4'],
			['bass', '20', '1'],
			['grand staff', '34', '7']
		] as const) {
			test(`${kind} (p.${pageNo} No.${ex}): the staff is on screen the moment it opens, and nothing scrolls`, async ({ page }) => {
				await page.goto('/homework');
				await openExercise(page, 'reading', pageNo, ex);
				await expect(page.getByTestId('reading-note-0')).toBeInViewport();
				await expectPageOnScreen(page, viewport);
				const overflow = await noScroll(page);
				expect(overflow.x).toBeLessThanOrEqual(0);
				expect(overflow.y).toBeLessThanOrEqual(0);
				// the answer keys are on screen at the same time, each a comfortable tap target
				const keys = page.getByTestId('reading-answers').locator('button');
				await expect(keys).toHaveCount(7);
				for (let i = 0; i < 7; i++) {
					const box = (await keys.nth(i).boundingBox())!;
					expect(box.width).toBeGreaterThanOrEqual(43);
					expect(box.height).toBeGreaterThanOrEqual(44);
					expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
				}
				await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-reading-${pageNo}-${ex}-${viewport.width}.png` });
			});
		}

		test('shows a staff space of about print size (at least 9.5 px) and the exercise, whole, on one page for treble and bass', async ({ page }) => {
			await page.goto('/homework');
			await openExercise(page, 'reading', '7', '1');
			const staff = page.getByTestId('reading-staff');
			expect(Number(await staff.getAttribute('data-sp'))).toBeGreaterThanOrEqual(11);
			await expect(staff).toHaveAttribute('data-pages', '1');
			await expect(page.getByTestId('reading-pager')).toHaveCount(0);
		});

		test('the grand staff pages by printed line, and the page follows the cursor', async ({ page }) => {
			await page.goto('/homework');
			await openExercise(page, 'reading', '34', '7');
			await expect(page.getByTestId('reading-staff')).toHaveAttribute('data-pages', '3');
			await expect(page.getByTestId('reading-page-label')).toHaveText('Page 1 of 3');
			await page.getByTestId('reading-page-next').click();
			await expect(page.getByTestId('reading-page-label')).toHaveText('Page 2 of 3');
			await expectPageOnScreen(page, viewport);
			// answering moves the cursor, which brings its page back
			await page.keyboard.press('a');
			await expect(page.getByTestId('reading-page-label')).toHaveText('Page 1 of 3');
		});

		test('a wrong answer is kept and its right letter is printed under the note, on a phone', async ({ page }) => {
			await page.goto('/homework');
			await openExercise(page, 'reading', '34', '7');
			// notes of the first group: A3 C5 B3 D5; the second answer (G) is wrong.
			for (const l of ['a', 'g', 'b', 'd', 'c', 'e', 'a', 'c']) await page.keyboard.press(l);
			await expect(page.getByTestId('reading-note-1')).toHaveAttribute('data-state', 'bad');
			await expect(page.getByTestId('reading-label-1')).toHaveText('C');
			await expect(page.getByTestId('reading-note-0')).toHaveAttribute('data-state', 'ok');
			await expect(page.getByTestId('reading-label-0')).toHaveText('A');
			await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-reading-answered-${viewport.width}.png` });
		});

		test('draws the bass clef on the F line and the treble clef on the G line', async ({ page }) => {
			await page.goto('/homework');
			await openExercise(page, 'reading', '20', '1');
			const staffYs = await page.getByTestId('reading-system-0.0').evaluate((svg) =>
				Array.from(svg.querySelectorAll(':scope > line'))
					.filter((l) => l.getAttribute('x1') === '0.05' && l.getAttribute('y1') === l.getAttribute('y2'))
					.map((l) => l.getBoundingClientRect().top + l.getBoundingClientRect().height / 2)
			);
			expect(staffYs).toHaveLength(5); // top line first
			// The bass clef's two dots sit either side of the 4th line from the bottom (F3), the 2nd from the top.
			const f = staffYs[1];
			const clef = (await page.getByTestId('reading-system-0.0').getByTestId('reading-clef-bass').boundingBox())!;
			expect(clef.y).toBeLessThan(f);
			expect(clef.y + clef.height).toBeGreaterThan(f);
			const space = staffYs[1] - staffYs[0];
			expect(clef.y).toBeGreaterThanOrEqual(staffYs[0] - space * 0.3);
			expect(clef.y + clef.height).toBeLessThanOrEqual(staffYs[4] + space * 0.3);

			await openExercise(page, 'reading', '7', '1');
			const trebleYs = await page.getByTestId('reading-system-0.0').evaluate((svg) =>
				Array.from(svg.querySelectorAll(':scope > line'))
					.filter((l) => l.getAttribute('x1') === '0.05' && l.getAttribute('y1') === l.getAttribute('y2'))
					.map((l) => l.getBoundingClientRect().top + l.getBoundingClientRect().height / 2)
			);
			const treble = (await page.getByTestId('reading-system-0.0').getByTestId('reading-clef-treble').boundingBox())!;
			const g = trebleYs[3]; // 2nd line from the bottom
			expect(treble.y).toBeLessThan(g);
			expect(treble.y + treble.height).toBeGreaterThan(g);
		});
	});
}

test.describe('note reading on a landscape phone (844x390)', () => {
	test.use({ viewport: LANDSCAPE });

	for (const [pageNo, ex] of [
		['7', '1'],
		['20', '1'],
		['34', '7']
	] as const) {
		test(`p.${pageNo} No.${ex}: one printed line is one system, and nothing scrolls`, async ({ page }) => {
			await page.goto('/homework');
			await openExercise(page, 'reading', pageNo, ex);
			await expect(page.getByTestId('reading-note-0')).toBeInViewport();
			await expect(page.getByTestId('reading-system-0.0')).toBeVisible();
			await expect(page.getByTestId('reading-system-0.1')).toHaveCount(0);
			await expectPageOnScreen(page, LANDSCAPE);
			const overflow = await noScroll(page);
			expect(overflow.x).toBeLessThanOrEqual(0);
			expect(overflow.y).toBeLessThanOrEqual(0);
			await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-reading-${pageNo}-${ex}-landscape.png` });
		});
	}
});

test.describe('rhythm: on a phone', () => {
	for (const [name, viewport] of [
		['360 wide', PHONE_360],
		['390 wide', PHONE_390]
	] as const) {
		test.describe(name, () => {
			test.use({ viewport });

			test('the written rhythm is on screen the moment an exercise opens, with the picker and the app chrome out of the way', async ({ page }) => {
				await page.goto('/homework');
				await openExercise(page, 'rhythm', '13', '67');
				const notation = page.getByTestId('rhythm-notation');
				await expect(notation).toBeInViewport({ ratio: 1 });
				const box = (await notation.boundingBox())!;
				expect(box.x).toBeGreaterThanOrEqual(0);
				expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
				expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
				// the notation sits right under the compact header, not under a form
				const header = (await page.getByTestId('homework-drill-header').boundingBox())!;
				expect(box.y - (header.y + header.height)).toBeLessThan(40);
				await expect(page.getByTestId('rhythm-start')).toBeInViewport();
				await expect(page.getByTestId('homework-form')).toHaveCount(0);
				await expect(page.getByTestId('bottom-tab-bar')).toHaveCount(0);
				const overflow = await noScroll(page);
				expect(overflow.x).toBeLessThanOrEqual(0);
				// Notes are big enough to read: a quarter-note head is at least 7px wide.
				const head = (await page.getByTestId('rhythm-note-0').locator('path').first().boundingBox())!;
				expect(head.width).toBeGreaterThanOrEqual(7);
				await page.screenshot({ path: `${SCREENSHOT_DIR}/homework-rhythm-${viewport.width}.png` });
			});

			test('keeps the rules: no pulse marker on the notation, correction off', async ({ page }) => {
				await page.goto('/homework');
				await openExercise(page, 'rhythm', '12', '64');
				await expect(page.getByTestId('rhythm-playhead')).toHaveCount(0);
				await expect(page.getByTestId('rhythm-reveal-off')).toHaveAttribute('aria-pressed', 'true');
				await expect(page.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'false');
			});
		});
	}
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
