import PracticePage from './practice/+page.svelte';
import { render, screen, fireEvent } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCard } from '$lib/srs/scheduler';
import type { CardRecord } from '$lib/srs/deck';
import { saveSong } from '$lib/practice/songs';
import { SONG_PRESETS, songFromPreset } from '$lib/practice/presets';
import { Rating } from '$lib/srs/scheduler';
import { DAILY_TARGET, recordDailyAnswer } from '$lib/practice/dailySession';
import { PACE_KEY } from '$lib/practice/pace';

/**
 * Goal part 4 of the tune-first plan: /practice runs a phrase-led round. The tune on
 * the stand leads the bounded daily round, counts toward DAILY_TARGET, spends the
 * introduction budget for the chords it introduces, and is graded through
 * recordGrade. Harness mirrors practiceSongPlaythrough.test.ts.
 */

const introduceNewCardsMock = vi.fn();
const getDueCardsMock = vi.fn();
const getAllCardsMock = vi.fn();
const recordGradeMock = vi.fn();

vi.mock('$lib/srs/deck', () => ({
	introduceNewCards: (...args: unknown[]) => introduceNewCardsMock(...args),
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

const remainingIntroBudgetMock = vi.fn();
const consumeIntroBudgetMock = vi.fn();
vi.mock('$lib/srs/introBudget', () => ({
	remainingIntroBudget: (...args: unknown[]) => remainingIntroBudgetMock(...args),
	consumeIntroBudget: (...args: unknown[]) => consumeIntroBudgetMock(...args),
	trickleSpentToday: () => false,
	consumeTrickle: () => {}
}));

const recordPracticeAnswerMock = vi.fn();
vi.mock('$lib/practice/answerTelemetry', () => ({
	recordPracticeAnswer: (...args: unknown[]) => recordPracticeAnswerMock(...args)
}));

vi.mock('$lib/audio/audio', () => ({
	playChord: vi.fn(),
	playNote: vi.fn(),
	ensureAudioReady: async () => {},
	soundEnabled: () => false,
	studyModeEnabled: () => false,
	playArpeggio: () => {}
}));

const NOW = new Date('2026-09-05T12:00:00Z');

/** An unrelated, never-due card: keeps the deck non-empty on the fallthrough path. */
function makeUnrelatedCard(): CardRecord {
	return {
		...newCard(NOW),
		factId: 'interval-size:m2',
		factKind: 'interval-size',
		mode: 'formula',
		lastRating: null,
		masteryDayCount: 0
	};
}

/** A due card for an arbitrary fact: the interval reviews here are the composed half the phrase-led round draws. */
function makeDueCard(factId: string, factKind: CardRecord['factKind'], mode: CardRecord['mode']): CardRecord {
	return {
		...newCard(NOW),
		factId,
		factKind,
		mode,
		due: new Date(NOW.getTime() - 60_000),
		lastRating: null,
		masteryDayCount: 0
	};
}

async function pressKeys(keyNames: string[]): Promise<void> {
	for (const key of keyNames) {
		await fireEvent.click(screen.getAllByRole('button', { name: key })[0]);
	}
	await fireEvent.click(screen.getByRole('button', { name: 'Check' }));
	await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
}

beforeEach(() => {
	localStorage.clear();
	// Placement is asked of a device with an empty deck and no start tier; these tests are not about it.
	localStorage.setItem('music-learn:level', JSON.stringify({ currentTier: 1, unlockedTiers: [1], startTier: 1 }));
	introduceNewCardsMock.mockReset();
	getDueCardsMock.mockReset().mockResolvedValue([]);
	getAllCardsMock.mockReset().mockResolvedValue([makeUnrelatedCard()]);
	recordGradeMock.mockReset();
	recordGradeMock.mockImplementation(async (card: CardRecord, rating: number) => ({
		...card,
		lastRating: rating,
		gradeCount: ((card as CardRecord & { gradeCount?: number }).gradeCount ?? 0) + 1
	}));
	remainingIntroBudgetMock.mockReset().mockReturnValue(10);
	consumeIntroBudgetMock.mockReset();
	recordPracticeAnswerMock.mockReset();
});

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});


const CM7_KEYS = ['C key', 'D♯ key', 'G key', 'A♯ key'];
const FM7_KEYS = ['F key', 'G♯ key', 'C key', 'D♯ key'];

function twelveDueIntervals(): CardRecord[] {
	return ['m2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'].map((short) =>
		makeDueCard(`interval-size:${short}`, 'interval-size', 'formula')
	);
}

describe('a phrase-led round on /practice', () => {
	let songId: string;
	beforeEach(() => {
		const song = songFromPreset(SONG_PRESETS.find((p) => p.presetId === 'blue-bossa-cm')!);
		songId = song.id;
		saveSong(song);
		getDueCardsMock.mockResolvedValue(twelveDueIntervals());
	});

	it('asks the tune phrase first in sheet order, graded Good through recordGrade, and keeps the round at 12', async () => {
		render(PracticePage);
		await screen.findByTestId('practice-pre-start');
		// 2 phrase questions (Cm7, Fm7: the 4-bar default) + 10 composed = the 12 of a normal day
		expect(screen.getByTestId('practice-due-register')).toHaveTextContent('12 TODAY · 2 WAITING');
		await fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));

		await pressKeys(CM7_KEYS);
		await pressKeys(FM7_KEYS);

		expect(recordGradeMock.mock.calls.map(([card, rating]) => [card.factId, card.mode, rating])).toEqual([
			['chord-formula:Cm7', 'see-play', Rating.Good],
			['chord-formula:Fm7', 'see-play', Rating.Good]
		]);
		// The next question is the first composed review, not another phrase chord.
		expect(screen.getByTestId('question-source-tag')).toHaveTextContent('INTERVAL');
		// The phrase is played: the next one starts at bar 4.
		expect(JSON.parse(localStorage.getItem('music-learn:phrase-cursor') ?? '{}')).toEqual({ [songId]: 4 });
	});

	// Source: goal: right after a miss is Hard. The miss itself grades Again, the retry Hard.
	it('grades a phrase chord Again on a miss and Hard on its right retry', async () => {
		// The retry's gap is rng-drawn; pin it to the minimum so it lands inside the round's budget.
		vi.spyOn(Math, 'random').mockReturnValue(0);
		render(PracticePage);
		await screen.findByTestId('practice-pre-start');
		await fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));

		await pressKeys(['D key', 'F key', 'A key']); // a wrong Cm7
		await pressKeys(FM7_KEYS);
		const cm7Grades = () =>
			recordGradeMock.mock.calls.filter(([card]) => card.factId === 'chord-formula:Cm7');
		// Only the Cm7 retry is a chord question left; everything else is an interval review.
		for (let i = 0; i < 12 && cm7Grades().length < 2 && !screen.queryByTestId('session-end-card'); i++) {
			if (screen.queryByTestId('practice-chord-drill') === null) {
				const choices = screen.getAllByRole('button', { name: /^Answer: / });
				await fireEvent.click(choices[choices.length - 1]);
				await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
			} else {
				await pressKeys(CM7_KEYS);
			}
		}

		expect(cm7Grades().map(([, rating]) => rating)).toEqual([Rating.Again, Rating.Hard]);
	});

	it('spends the introduction budget for the two chords the phrase introduces before the due cards load', async () => {
		render(PracticePage);
		await screen.findByTestId('practice-pre-start');
		expect(consumeIntroBudgetMock).toHaveBeenCalledWith(2, expect.any(Date));
		// The phrase reads the due set first (call 0) to size its intake; the round's own
		// due load (call 1) must come after the phrase has spent it.
		expect(consumeIntroBudgetMock.mock.invocationCallOrder[0]).toBeLessThan(
			getDueCardsMock.mock.invocationCallOrder[1]
		);
	});

	it('leaves the round as before when no song is stored', async () => {
		localStorage.removeItem('music-learn:songs');
		render(PracticePage);
		await screen.findByTestId('practice-pre-start');
		expect(screen.getByTestId('practice-due-register')).toHaveTextContent(`${DAILY_TARGET} CARDS DUE TODAY`);
		expect(consumeIntroBudgetMock).not.toHaveBeenCalled();
	});
});

// Source: the approved tune-first plan: the round-done screen shows the chart with newly inked
// bars marked, and a chord that never reached mastery stays in pencil.
describe('the round-done chart', () => {
	beforeEach(() => {
		saveSong(songFromPreset(SONG_PRESETS.find((p) => p.presetId === 'blue-bossa-cm')!));
		// No reviews due: the round is the phrase alone, so two answers end it.
		getDueCardsMock.mockResolvedValue([]);
	});

	async function playToTheEnd(): Promise<void> {
		render(PracticePage);
		await screen.findByTestId('practice-pre-start');
		await fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));
		await pressKeys(CM7_KEYS);
		await pressKeys(FM7_KEYS);
	}

	function masteredCard(factId: string): CardRecord {
		return { ...makeDueCard(factId, 'chord-formula', 'see-play'), masteryDayCount: 99 };
	}

	it('marks only bars that turned to ink in the round, not ones already in ink', async () => {
		// Fm7 was already in ink before the round and Cm7 turns to ink during it.
		getAllCardsMock.mockImplementation(async () =>
			recordGradeMock.mock.calls.length >= 2
				? [makeUnrelatedCard(), masteredCard('chord-formula:Cm7'), masteredCard('chord-formula:Fm7')]
				: [makeUnrelatedCard(), masteredCard('chord-formula:Fm7')]
		);
		await playToTheEnd();

		const chart = await screen.findByTestId('practice-end-chart');
		const bars = Array.from(chart.querySelectorAll('[data-testid="chart-bar"]'));
		const newBars = bars.filter((bar) => bar.hasAttribute('data-new'));
		expect(newBars.length).toBeGreaterThan(0);
		for (const bar of newBars) expect(bar.textContent).toContain('Cm7');
		for (const bar of bars.filter((b) => b.textContent?.includes('Fm7'))) {
			expect(bar.hasAttribute('data-new')).toBe(false);
		}
	});

	it('draws the tune in the colour Today gives it', async () => {
		getAllCardsMock.mockResolvedValue([makeUnrelatedCard()]);
		await playToTheEnd();
		await screen.findByTestId('practice-end-chart');
		// blue-bossa-cm hashes to the brown entry (worked out by hand in today.test.ts); the card, not
		// just the chart, wears it so the primary button fills with it too.
		expect(screen.getByTestId('session-end-card').getAttribute('style')).toContain(
			'--color-tune: var(--color-tune-brown)'
		);
	});
});

// Source: the approved plan: Today's one button starts the round without the pre-start card.
describe('starting from Today (?go)', () => {
	beforeEach(() => {
		saveSong(songFromPreset(SONG_PRESETS.find((p) => p.presetId === 'blue-bossa-cm')!));
		getDueCardsMock.mockResolvedValue(twelveDueIntervals());
	});
	afterEach(() => window.history.replaceState({}, '', '/'));

	it('?go=1 goes straight to the first phrase question', async () => {
		window.history.replaceState({}, '', '/practice?go=1');
		render(PracticePage);
		expect(await screen.findByTestId('practice-chord-drill')).toBeInTheDocument();
		expect(screen.queryByTestId('practice-pre-start')).not.toBeInTheDocument();
	});

	// Today's button reads "Keep going" once the day's round is done and opens ?go=extra.
	it('?go=extra on a spent day skips the pre-start card and drops into an extra round', async () => {
		for (let i = 0; i < DAILY_TARGET; i++) recordDailyAnswer({ correct: true });
		window.history.replaceState({}, '', '/practice?go=extra');
		render(PracticePage);
		expect(await screen.findByTestId('practice-chord-drill')).toBeInTheDocument();
		expect(screen.queryByTestId('practice-pre-start')).not.toBeInTheDocument();
	});

	it('without ?go the pre-start card waits for Start practice', async () => {
		render(PracticePage);
		expect(await screen.findByTestId('practice-pre-start')).toBeInTheDocument();
		expect(screen.queryByTestId('practice-chord-drill')).not.toBeInTheDocument();
	});
});


// These tests describe Step pace (Check and Next); Flow, the default, has its own tests in practiceFlow.test.ts.
beforeEach(() => {
	localStorage.setItem(PACE_KEY, 'step');
});
