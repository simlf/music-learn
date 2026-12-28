import PracticePage from './practice/+page.svelte';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCard } from '$lib/srs/scheduler';
import type { CardRecord } from '$lib/srs/deck';
import { saveSong } from '$lib/practice/songs';
import { SONG_PRESETS, songFromPreset } from '$lib/practice/presets';
import type { BandPlay } from '$lib/audio/audio';
import type { PassTag } from '$lib/practice/bandPass';

/**
 * Intent (the approved plan, part band-and-sit-in, goal 2): after the last
 * answer the band counts in and plays the phrase once; the chart shows each new
 * bar going into ink as the band reaches it, the count rising with it; Done is
 * always there and stops the band; with reduced motion the bars change at once.
 *
 * The audio engine is a stand-in that hands the test the band's play request, so
 * the test fires the band's cues itself; the engine's own timing is covered by
 * src/lib/audio/band.test.ts. Harness mirrors practicePhrase.test.ts.
 */

const getDueCardsMock = vi.fn();
const getAllCardsMock = vi.fn();
const recordGradeMock = vi.fn();

vi.mock('$lib/srs/deck', () => ({
	introduceNewCards: vi.fn(),
	getDueCards: (...args: unknown[]) => getDueCardsMock(...args),
	getAllCards: (...args: unknown[]) => getAllCardsMock(...args),
	recordGrade: (...args: unknown[]) => recordGradeMock(...args)
}));

vi.mock('$lib/practice/practiceQueue', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/practice/practiceQueue')>();
	return {
		...actual,
		syntheticVoicingItems: () => [],
		syntheticProgressionItems: () => [],
		syntheticInversionItems: () => [],
		syntheticChordScaleItems: () => []
	};
});

vi.mock('$lib/srs/introBudget', () => ({
	remainingIntroBudget: () => 10,
	consumeIntroBudget: () => {},
	trickleSpentToday: () => false,
	consumeTrickle: () => {}
}));

vi.mock('$lib/practice/answerTelemetry', () => ({ recordPracticeAnswer: () => {} }));

const stopMock = vi.fn();
let played: BandPlay<PassTag> | null = null;
const startBandMock = vi.fn(async (play: BandPlay<PassTag>) => {
	played = play;
	return { stop: stopMock, isRunning: () => true };
});

vi.mock('$lib/audio/audio', () => ({
	playChord: vi.fn(),
	playNote: vi.fn(),
	ensureAudioReady: async () => {},
	soundEnabled: () => true,
	studyModeEnabled: () => false,
	playArpeggio: () => {},
	startBand: (play: BandPlay<PassTag>) => startBandMock(play),
	stopBand: () => stopMock()
}));

const NOW = new Date('2026-09-05T12:00:00Z');
const CM7_KEYS = ['C key', 'D♯ key', 'G key', 'A♯ key'];
const FM7_KEYS = ['F key', 'G♯ key', 'C key', 'D♯ key'];

function card(factId: string, mastered: boolean): CardRecord {
	return {
		...newCard(NOW),
		factId,
		factKind: 'chord-formula',
		mode: 'see-play',
		lastRating: null,
		masteryDayCount: mastered ? 99 : 0
	};
}

async function pressKeys(keyNames: string[]): Promise<void> {
	for (const key of keyNames) await fireEvent.click(screen.getAllByRole('button', { name: key })[0]);
	await fireEvent.click(screen.getByRole('button', { name: 'Check' }));
	await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
}

/** Plays Blue Bossa's phrase (Cm7 then Fm7) to its end card; Cm7 turns to ink during the round, Fm7 does not. */
async function playToTheEnd(): Promise<void> {
	render(PracticePage);
	await screen.findByTestId('practice-pre-start');
	await fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));
	await pressKeys(CM7_KEYS);
	await pressKeys(FM7_KEYS);
	await screen.findByTestId('practice-end-chart');
}

const bar = (index: number): Element =>
	screen.getByTestId('practice-end-chart').querySelector(`[data-bar="${index}"]`)!;
const fire = async (tag: PassTag): Promise<void> => {
	played!.onCue!(tag);
	await waitFor(() => expect(played).not.toBeNull());
};

beforeEach(() => {
	localStorage.clear();
	localStorage.setItem(
		'music-learn:level',
		JSON.stringify({ currentTier: 1, unlockedTiers: [1], startTier: 1 })
	);
	saveSong(songFromPreset(SONG_PRESETS.find((p) => p.presetId === 'blue-bossa-cm')!));
	played = null;
	stopMock.mockReset();
	startBandMock.mockClear();
	getDueCardsMock.mockReset().mockResolvedValue([]);
	recordGradeMock.mockReset().mockImplementation(async (c: CardRecord, rating: number) => ({
		...c,
		lastRating: rating
	}));
	getAllCardsMock.mockReset().mockImplementation(async () =>
		recordGradeMock.mock.calls.length >= 2
			? [card('interval-size:m2', false), card('chord-formula:Cm7', true)]
			: [card('interval-size:m2', false)]
	);
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	localStorage.clear();
});

describe('the round-end band pass', () => {
	it('counts in and plays the phrase once, at the tune tempo, in the tune feel', async () => {
		await playToTheEnd();
		await waitFor(() => expect(startBandMock).toHaveBeenCalledTimes(1));
		// Blue Bossa: 140 bpm, a bossa feel (shaker, no ride), the first four bars: 4 clicks + 16 beats.
		expect(played!.bpm).toBe(140);
		expect(played!.totalBeats).toBe(20);
		expect(played!.parts.some((part) => part.voice === 'shaker')).toBe(true);
		expect(played!.parts.some((part) => part.voice === 'ride')).toBe(false);
		expect(played!.parts.filter((part) => part.voice === 'stick')).toHaveLength(4);
	});

	it('draws the chart as it stood, then inks each new bar as the band reaches it, the count rising', async () => {
		await playToTheEnd();
		await waitFor(() => expect(played).not.toBeNull());

		expect(screen.getByTestId('practice-end-count').textContent).toBe('0 of 16 bars in ink');
		expect(bar(0).getAttribute('data-ink')).toBe('pencil');
		expect(screen.queryByTestId('practice-end-chart-line')).toBeNull();

		await fire({ kind: 'count', n: 3 });
		expect(screen.getByTestId('practice-end-band').textContent).toBe('The band counts in: 1 2 3');

		await fire({ kind: 'bar', bar: 0 });
		await waitFor(() => expect(bar(0).getAttribute('data-ink')).toBe('ink'));
		expect(bar(0).hasAttribute('data-new')).toBe(true);
		expect(bar(0).hasAttribute('data-lit')).toBe(true);
		expect(bar(1).getAttribute('data-ink')).toBe('pencil');
		expect(screen.getByTestId('practice-end-count').textContent).toBe('1 of 16 bars in ink');
		expect(screen.getByTestId('practice-end-band').textContent).toBe('The band plays bar 1.');

		await fire({ kind: 'bar', bar: 1 });
		await waitFor(() => expect(bar(1).getAttribute('data-ink')).toBe('ink'));
		expect(screen.getByTestId('practice-end-count').textContent).toBe('2 of 16 bars in ink');
		// Cm7's later bars are outside the phrase: they wait for the end of the pass.
		expect(bar(6).getAttribute('data-ink')).toBe('pencil');
	});

	it('lays out on the bars of a chord still in pencil and says so', async () => {
		await playToTheEnd();
		await waitFor(() => expect(played).not.toBeNull());
		await fire({ kind: 'bar', bar: 2 });
		await waitFor(() =>
			expect(screen.getByTestId('practice-end-band').textContent).toBe(
				'The band lays out on bar 3. It is still in pencil.'
			)
		);
		expect(bar(2).getAttribute('data-ink')).toBe('pencil');
	});

	it('shows every bar of the round once the pass ends, and then tells how many went into ink', async () => {
		await playToTheEnd();
		await waitFor(() => expect(played).not.toBeNull());
		played!.onEnd!(true);
		await waitFor(() =>
			expect(screen.getByTestId('practice-end-count').textContent).toBe('6 of 16 bars in ink')
		);
		for (const index of [0, 1, 6, 7, 14, 15]) expect(bar(index).getAttribute('data-ink')).toBe('ink');
		expect(screen.getByTestId('practice-end-chart-line').textContent).toBe('6 bars went into ink.');
		expect(screen.queryByTestId('practice-end-band')).toBeNull();
	});

	it('offers Done throughout, and Done stops the band', async () => {
		await playToTheEnd();
		await waitFor(() => expect(played).not.toBeNull());
		const done = screen.getByTestId('practice-end-done');
		expect(done).toBeTruthy();
		// The page also stops the band at mount and before each start; only Done's own call counts.
		stopMock.mockClear();
		await fireEvent.click(done);
		expect(stopMock).toHaveBeenCalled();
		expect(screen.getByTestId('practice-end-count').textContent).toBe('6 of 16 bars in ink');
	});

	it('changes the bars at once under reduced motion, never lighting a bar or sweeping the count', async () => {
		vi.stubGlobal('matchMedia', (query: string) => ({
			matches: query.includes('prefers-reduced-motion'),
			media: query,
			addEventListener: () => {},
			removeEventListener: () => {}
		}));
		await playToTheEnd();
		await waitFor(() =>
			expect(screen.getByTestId('practice-end-count').textContent).toBe('6 of 16 bars in ink')
		);
		await waitFor(() => expect(played).not.toBeNull());
		await fire({ kind: 'bar', bar: 0 });
		expect(bar(0).hasAttribute('data-lit')).toBe(false);
		expect(screen.getByTestId('practice-end-count').textContent).toBe('6 of 16 bars in ink');
	});

	it('offers to sit in on the phrase, bars 1 to 4, once one of its chords is in ink', async () => {
		await playToTheEnd();
		const offer = screen.getByTestId('practice-end-sit-in');
		const href = offer.getAttribute('href')!;
		expect(href).toContain('from=0');
		expect(href).toContain('to=4');
		expect(href).toContain('song=');
	});
});
