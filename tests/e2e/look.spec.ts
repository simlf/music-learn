import { expect, test, type Page } from '@playwright/test';
import {
	DESKTOP,
	PHONE,
	RNG_IDENTITY,
	RNG_ZERO,
	SCREENSHOT_DIR,
	exhaustIntroBudget,
	openLookup,
	openPracticeFamily,
	pinRandom,
	playRoundToEnd,
	seedDeck,
	seedStreak,
	skipPlacement,
	type Family,
	PHRASE_KEYS,
	type SeedCard
} from './helpers';

/**
 * Intent (the redesign's finishing pass): no screen uses Courier New,
 * Georgia display type or a hard shadow, the 2px boxes and capital labels are
 * gone, and text contrast meets WCAG AA. Every screen is opened in the built
 * app and its rendered styles are read, so a rule that survives in any one
 * component fails here. The walk runs at a phone's size and at a desktop's,
 * since each shows parts the other hides.
 */

test.describe.configure({ timeout: 90_000 });

/** Reads every visible element of the page and names what breaks the look. */
async function faults(page: Page): Promise<string[]> {
	await page.evaluate(() => document.fonts.ready);
	return page.evaluate(() => {
		type Rgba = [number, number, number, number];
		const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
		const parse = (value: string): Rgba => {
			canvas.clearRect(0, 0, 1, 1);
			canvas.fillStyle = value;
			canvas.fillRect(0, 0, 1, 1);
			const d = canvas.getImageData(0, 0, 1, 1).data;
			return [d[0], d[1], d[2], d[3] / 255];
		};
		const over = (top: Rgba, under: Rgba): Rgba => [
			top[0] * top[3] + under[0] * (1 - top[3]),
			top[1] * top[3] + under[1] * (1 - top[3]),
			top[2] * top[3] + under[2] * (1 - top[3]),
			1
		];
		const luminance = (c: Rgba): number => {
			const lin = (raw: number) => {
				const s = raw / 255;
				return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
			};
			return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
		};
		const ratio = (a: Rgba, b: Rgba): number => {
			const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
			return (hi + 0.05) / (lo + 0.05);
		};
		const background = (element: Element): Rgba => {
			const layers: Rgba[] = [];
			for (let node: Element | null = element; node; node = node.parentElement) {
				const colour = parse(getComputedStyle(node).backgroundColor);
				if (colour[3] > 0) layers.push(colour);
				if (colour[3] === 1) break;
			}
			return layers.reduceRight<Rgba>((under, top) => over(top, under), [255, 255, 255, 1]);
		};

		const found = new Set<string>();
		for (const element of document.body.querySelectorAll<HTMLElement | SVGElement>('*')) {
			const style = getComputedStyle(element);
			const box = element.getBoundingClientRect();
			// Visually hidden text (screen-reader only) is clipped to nothing on purpose.
			if (box.width <= 1 || box.height <= 1 || style.visibility === 'hidden') continue;
			if (style.clipPath !== 'none') continue;
			let opacity = 1;
			for (let node: Element | null = element; node; node = node.parentElement) {
				opacity *= Number(getComputedStyle(node).opacity);
			}
			if (opacity === 0) continue;

			const text = [...element.childNodes]
				.filter((node) => node.nodeType === Node.TEXT_NODE)
				.map((node) => node.textContent ?? '')
				.join('')
				.trim();
			const name = `<${element.tagName.toLowerCase()} class="${element.getAttribute('class') ?? ''}"> ${text.slice(0, 40)}`;

			if (style.boxShadow !== 'none') found.add(`shadow ${style.boxShadow} on ${name}`);
			// Barlines are music notation and keep their weight.
			if (!element.closest('[data-barline]')) {
				for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) {
					const width = parseFloat(style[`border${side}Width`]);
					// A 4px top rule is the tune colour marking today's bars or a filled set slot.
					if (width >= 2 && style[`border${side}Style`] !== 'none' && !(side === 'Top' && width === 4)) {
						found.add(`${width}px ${side.toLowerCase()} border on ${name}`);
					}
				}
			}
			const inSvgText = element instanceof SVGElement && element.tagName.toLowerCase() === 'text';
			if (!text && !(element instanceof HTMLInputElement)) continue;

			const family = style.fontFamily.split(',')[0].replaceAll('"', '').trim();
			if (/^(courier|georgia)/i.test(family) || /courier/i.test(style.fontFamily)) {
				found.add(`font ${style.fontFamily} on ${name}`);
			}
			const display = family === 'League Gothic';
			if (style.textTransform === 'uppercase' && !display) found.add(`uppercase style on ${name}`);
			// Words typed in capitals. MIDI, BPM, PDF, the EN and FR switch and the
			// song forms AABA and ABAC are names.
			const words = text.replace(/\b(MIDI|BPM|PDF|EN|FR|AABA|ABAC)\b/g, '');
			if (/(^|[^\p{L}])\p{Lu}{3,}($|[^\p{L}])/u.test(words) && !/\b(I{1,3}|IV|VI{0,2})\b/.test(words)) {
				found.add(`capitals in ${name}`);
			}

			// WCAG 1.4.3 exempts inactive controls.
			if (element.closest('[disabled], [aria-disabled="true"]')) continue;
			// An empty field shows its hint, which has a colour of its own.
			const hint = element instanceof HTMLInputElement && element.value === '' && element.placeholder !== '';
			const colour = parse(
				hint ? getComputedStyle(element, '::placeholder').color : inSvgText ? style.fill : style.color
			);
			// An SVG label sits on the shape drawn just before it, not on a CSS background.
			const shape = inSvgText ? element.parentElement?.querySelector(':scope > circle') : null;
			const around = shape?.getBoundingClientRect();
			const inside =
				around !== undefined &&
				box.x + box.width / 2 > around.left &&
				box.x + box.width / 2 < around.right &&
				box.y + box.height / 2 > around.top &&
				box.y + box.height / 2 < around.bottom;
			const shapeFill = shape && inside ? parse(getComputedStyle(shape).fill) : null;
			const under = shapeFill && shapeFill[3] > 0 ? over(shapeFill, background(element)) : background(element);
			const seen = over([colour[0], colour[1], colour[2], colour[3] * opacity], under);
			const size = parseFloat(style.fontSize);
			const large = size >= 24 || (Number(style.fontWeight) >= 700 && size >= 18.66);
			const got = ratio(seen, under);
			if (got < (large ? 3 : 4.5)) found.add(`contrast ${got.toFixed(2)} (${seen.slice(0, 3).map(Math.round)} on ${under.slice(0, 3).map(Math.round)}) on ${name}`);
		}
		return [...found];
	});
}

/** Audits the screen as it stands and keeps its picture. */
async function check(page: Page, screen: string): Promise<void> {
	await page.mouse.move(0, 0);
	// Entrance beats (stamp-in, pulse) finish first, so no half-faded text is measured.
	await page.evaluate(() =>
		Promise.all(
			document
				.getAnimations()
				.filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
				.map((a) => a.finished.catch(() => {}))
		)
	);
	const size = page.viewportSize()!.width > PHONE.width ? 'desktop' : 'phone';
	await page.screenshot({ path: `${SCREENSHOT_DIR}/look/${size}/${screen}.png`, fullPage: true, animations: 'disabled' });
	expect.soft(await faults(page), screen).toEqual([]);
}

const TUNES = [
	{ id: 'tune-one', name: 'Tune One', chords: ['Cm7', 'Cm7', 'Fm7', 'Fm7'] },
	{ id: 'tune-two', name: 'Tune Two', chords: ['Dm7', 'G7', 'Dm7', 'G7'] },
	{ id: 'tune-three', name: 'Tune Three', chords: ['Am7', 'D7', 'Am7', 'D7'] }
];

/** A device with three finished tunes, some history and sound off. */
async function seedPlayer(page: Page): Promise<void> {
	await skipPlacement(page);
	await seedStreak(page, 3);
	await page.addInitScript((songs) => {
		localStorage.setItem('music-learn:sound', 'false');
		if (localStorage.getItem('music-learn:songs') !== null) return;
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
	}, TUNES);
	await page.goto('/');
	await seedDeck(
		page,
		['Cm7', 'Fm7', 'Dm7', 'G7', 'Am7', 'D7'].map((symbol) => ({
			factId: `chord-formula:${symbol}`,
			mode: 'see-play' as const
		}))
	);
}

for (const [size, viewport] of [
	['phone', PHONE],
	['desktop', DESKTOP]
] as const) {
	test.describe(size, () => {
		test.use({ viewport });

		test('first run: placement and the shelf', async ({ page }) => {
			await page.goto('/');
			await page.getByTestId('practice-placement-triads').waitFor();
			await check(page, 'placement');
			await page.getByTestId('practice-placement-triads').click();
			await page.getByTestId('today-shelf-tune').first().waitFor();
			await check(page, 'today-shelf');
		});

		test('Today, its chart, Lookup and the sit-in', async ({ page }) => {
			await skipPlacement(page);
			await page.goto('/');
			await page.getByTestId('today-shelf-tune').filter({ hasText: 'Blue Bossa' }).click();
			await seedDeck(page, [
				{ factId: 'chord-formula:Cm7', mode: 'see-play' },
				{ factId: 'chord-formula:Fm7', mode: 'see-play' }
			]);
			await page.reload();
			await page.getByTestId('today-play').waitFor();
			await check(page, 'today');
			await page.getByTestId('today-game-row').click();
			await check(page, 'today-game');
			// The tune picked above is now marked as added on the shelf.
			await page.goto('/tunes');
			await page.getByTestId('preset-added-marker').waitFor();
			await check(page, 'tunes-added');
			await page.goto('/sit-in');
			await page.getByRole('button', { name: 'Start' }).waitFor();
			await check(page, 'sit-in');
			await page.getByRole('button', { name: 'Start' }).click();
			await page.getByTestId('sit-in-chord').waitFor();
			await check(page, 'sit-in-running');
			await page.getByTestId('sit-in-stop').click();

			await openLookup(page, 'Cm7');
			await page.getByTestId('improvise-toggle').click();
			await page.getByTestId('improvise-concepts-toggle').click();
			await check(page, 'lookup-chord');
			await openLookup(page, 'H9');
			await check(page, 'lookup-unknown');
			await openLookup(page, '');
			await check(page, 'lookup-empty');
		});

		test('Tunes, the song editor, the set and a finished tune', async ({ page }) => {
			await seedPlayer(page);
			await page.goto('/tunes');
			await page.getByTestId('set-play').waitFor();
			await check(page, 'tunes');
			await page.getByRole('button', { name: 'New song' }).click();
			await page.getByTestId('name-input').fill('My tune');
			await page.getByTestId('chord-entry').fill('Cm7 Fm7 Xq');
			await page.getByTestId('chord-entry').press('Enter');
			await check(page, 'song-editor');
			await page.goto('/set');
			await page.getByRole('button', { name: 'Start the set' }).waitFor();
			await check(page, 'set');
			await page.goto('/');
			await check(page, 'today-complete');
		});

		test('the Book: its page, lessons, comping loop and chapters', async ({ page }) => {
			await seedStreak(page, 3);
			await page.goto('/learn');
			await page.getByTestId('learn-book').waitFor();
			await check(page, 'book');
			await page.getByRole('button', { name: 'Show the scale' }).click();
			await page.getByRole('button', { name: 'Open in live code' }).click();
			await page.locator('.cm-content').waitFor();
			await check(page, 'book-comping');
			for (const chapter of ['guide-tones', 'shells-in-every-key', 'circle-of-fifths']) {
				await page.goto(`/learn/${chapter}`);
				await page.getByTestId('chapter').waitFor();
				await check(page, `chapter-${chapter}`);
			}
		});

		test('settings: stats, recall, level', async ({ page }) => {
			await seedPlayer(page);
			await page.goto('/settings');
			await page.getByRole('group', { name: 'Settings sections' }).waitFor();
			await page.waitForLoadState('networkidle');
			await check(page, 'settings-stats');
			await page.getByRole('button', { name: 'Level' }).click();
			await check(page, 'settings-level');
			await page.getByRole('button', { name: 'Recall', exact: true }).click();
			await page.getByRole('button', { name: 'Show Answer' }).or(page.getByRole('button', { name: /hint/i })).first().waitFor();
			await check(page, 'recall-review');
			await page.getByRole('button', { name: 'Map' }).click();
			await check(page, 'recall-map');
		});

		test('practice: before the round and the challenges', async ({ page }) => {
			await seedPlayer(page);
			await exhaustIntroBudget(page);
			await page.goto('/practice');
			await page.getByTestId('practice-pre-start').waitFor();
			await check(page, 'practice-pre-start');
			for (const id of ['sprint', 'ear-duel', 'key-climb']) {
				await page.getByTestId(`challenge-card-${id}`).getByRole('button').click();
				await page.getByTestId('practice-challenge').waitFor();
				await check(page, `challenge-${id}`);
				await page.getByRole('button', { name: 'Back to practice' }).click();
			}
		});

		for (const family of ['name-it', 'build-it', 'interval', 'voicing', 'progression', 'inversion'] as Family[]) {
			test(`practice: the ${family} drill`, async ({ page }) => {
				await openPracticeFamily(page, family);
				await check(page, `drill-${family}`);
				const answer = page.getByRole('button', { name: /^Answer: / }).first();
				if (await answer.isVisible()) {
					await answer.click();
					await check(page, `drill-${family}-answered`);
				}
			});
		}

		test('homework: the list, note reading and rhythm', async ({ page }) => {
			await page.goto('/homework');
			await page.getByTestId('kind-reading').waitFor();
			await check(page, 'homework');
			for (const kind of ['reading', 'rhythm']) {
				await page.getByTestId(`kind-${kind}`).click();
				await check(page, `homework-${kind}-list`);
				await page.locator('[data-testid^="pick-"]').first().click();
				await page.getByTestId('homework-back').waitFor();
				await check(page, `homework-${kind}-drill`);
				await page.getByTestId('homework-back').click();
			}
		});

		test('the round, played to its end card', async ({ page }) => {
			test.setTimeout(240_000);
			// The band pass inks the chart bar by bar; this reads it as the round left it.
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
			await check(page, 'round-end');
		});

		/** Starts a round on a deck whose only cards are these, so their drill leads it. */
		async function startRound(page: Page, cards: SeedCard[], rng: number): Promise<void> {
			await pinRandom(page, rng);
			await exhaustIntroBudget(page);
			await page.goto('/');
			await seedDeck(page, cards);
			await page.goto('/practice');
			await page.getByRole('button', { name: 'Start practice' }).click();
		}

		const TRIAD_ROOTS = ['C', 'D', 'E', 'F', 'G', 'A'];

		for (const [drill, testid, cards] of [
			[
				'play-it',
				'practice-chord-drill',
				TRIAD_ROOTS.map((root) => ({ factId: `chord-formula:${root}`, mode: 'see-play' }))
			],
			[
				'by-ear',
				'practice-chord-drill',
				TRIAD_ROOTS.map((root) => ({ factId: `chord-formula:${root}`, mode: 'hear-name' }))
			],
			[
				'scale-degree',
				'practice-degree-drill',
				[2, 3, 4, 5, 6].map((degree) => ({ factId: `scale-degree:C:${degree}`, mode: 'formula' }))
			]
		] as [string, string, SeedCard[]][]) {
			test(`practice: the ${drill} drill`, async ({ page }) => {
				await startRound(page, cards, RNG_IDENTITY);
				await page.getByTestId(testid).waitFor();
				await check(page, `drill-${drill}`);
			});
		}

		test('practice: the chord-scale drill', async ({ page }) => {
			await startRound(page, [{ factId: 'chord-formula:C', mode: 'formula' }], RNG_ZERO);
			await page.getByRole('button', { name: /^Answer: / }).first().click();
			await page.getByRole('button', { name: 'Next' }).click();
			await page.getByTestId('chord-scale-drill').waitFor();
			await check(page, 'drill-chord-scale');
		});

		test('practice: a finished build', async ({ page }) => {
			await openPracticeFamily(page, 'build-it');
			const notes: Record<string, string[]> = {
				C: ['C', 'E', 'G'],
				D: ['D', 'F♯', 'A'],
				E: ['E', 'G♯', 'B'],
				F: ['F', 'A', 'C'],
				G: ['G', 'B', 'D'],
				A: ['A', 'C♯', 'E']
			};
			const target = page.getByTestId('build-target').getByTestId('chord-glyph-text');
			// The root is given, so the steps ask for the third and then the fifth.
			for (const [step, note] of notes[((await target.textContent()) ?? '').trim()].slice(1).entries()) {
				// A tap made before the step has turned over is ignored.
				await page.getByText(`Step ${step + 1} of 2`).waitFor();
				// The upper key: a two-octave keyboard wants the note above the root.
				await page.getByRole('button', { name: `${note} key` }).last().click();
			}
			await page.getByTestId('build-complete').waitFor();
			await check(page, 'build-complete');
		});

		test('settings: stats with a history behind them', async ({ page }) => {
			const items = [
				{ item: 'Cm7', kind: 'chord', attempts: 8, accuracy: 0.4, needsPractice: true },
				{ item: 'F7', kind: 'chord', attempts: 5, accuracy: 1, needsPractice: false }
			];
			await page.route('http://localhost:8080/**', (route) =>
				route.fulfill({
					headers: { 'access-control-allow-origin': '*' },
					json: route.request().url().includes('/streak')
						? { streak: 3, practicedToday: false }
						: { items, weakest: [items[0]] }
				})
			);
			await seedStreak(page, 3);
			await page.addInitScript(() => {
				localStorage.setItem('music-learn:api-token', 'look-walk');
				// Sure and wrong, less sure and right: the calibration flag and a danger card.
				const review = (confidence: string, correct: boolean) => ({
					factId: 'chord-formula:Cm7',
					mode: 'see-play',
					confidence,
					correct,
					at: '2026-12-20T10:00:00.000Z'
				});
				localStorage.setItem(
					'music-learn:confidence-log',
					JSON.stringify([review('certain', false), review('somewhat', true)])
				);
			});
			await page.goto('/settings');
			await page.getByTestId('calibration-miscalibrated-flag').waitFor();
			await page.getByTestId('danger-cards').waitFor();
			await page.waitForLoadState('networkidle');
			await check(page, 'settings-stats-history');
		});
	});
}
