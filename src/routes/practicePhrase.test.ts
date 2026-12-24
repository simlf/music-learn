import PracticePage from './practice/+page.svelte';
import { render, screen, fireEvent } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCard } from '$lib/srs/scheduler';
import type { CardRecord } from '$lib/srs/deck';
import { saveSong } from '$lib/practice/songs';
import { SONG_PRESETS, songFromPreset } from '$lib/practice/presets';
import { Rating } from '$lib/srs/scheduler';
import { DAILY_TARGET } from '$lib/practice/dailySession';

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
	consumeIntroBudget: (...args: unknown[]) => consumeIntroBudgetMock(...args)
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

/** A due card for an arbitrary fact, standing in for a full FSRS pool a play-through must never touch. */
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
	remainingIntroBudgetMock.mockReset().mockReturnValue(0);
	consumeIntroBudgetMock.mockReset();
	recordPracticeAnswerMock.mockReset();
});

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});


const BOSSA_PHRASE_KEYS = [
	['C key', 'D♯ key', 'G key', 'A♯ key'], // Cm7
	['F key', 'G♯ key', 'C key', 'D♯ key'], // Fm7
	['D key', 'F key', 'G♯ key', 'C key'], // Dm7b5
	['G key', 'B key', 'D key', 'F key'], // G7
	['C key', 'D♯ key', 'G key', 'A♯ key'] // Cm7 again
];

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
		// 5 phrase questions + 7 composed = the 12 of a normal day, 5 reviews left waiting
		expect(screen.getByTestId('practice-due-register')).toHaveTextContent('12 TODAY · 5 WAITING');
		await fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));

		for (const keys of BOSSA_PHRASE_KEYS) {
			await pressKeys(keys);
		}

		expect(recordGradeMock.mock.calls.map(([card, rating]) => [card.factId, card.mode, rating])).toEqual([
			['chord-formula:Cm7', 'see-play', Rating.Good],
			['chord-formula:Fm7', 'see-play', Rating.Good],
			['chord-formula:Dm7b5', 'see-play', Rating.Good],
			['chord-formula:G7', 'see-play', Rating.Good],
			['chord-formula:Cm7', 'see-play', Rating.Good]
		]);
		// The next question is the first composed review, not another phrase chord.
		expect(screen.getByTestId('question-source-tag')).toHaveTextContent('INTERVAL');
		// The phrase is played: the next one starts at bar 8.
		expect(JSON.parse(localStorage.getItem('music-learn:phrase-cursor') ?? '{}')).toEqual({ [songId]: 8 });
	});

	it('spends the introduction budget for the four chords the phrase introduces before the due cards load', async () => {
		render(PracticePage);
		await screen.findByTestId('practice-pre-start');
		expect(consumeIntroBudgetMock).toHaveBeenCalledWith(4, expect.any(Date));
		expect(consumeIntroBudgetMock.mock.invocationCallOrder[0]).toBeLessThan(
			getDueCardsMock.mock.invocationCallOrder[0]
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
