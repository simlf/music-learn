import { render, screen, fireEvent, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PracticePage from './practice/+page.svelte';
import { PACE_KEY } from '$lib/practice/pace';
import { newCard, Rating } from '$lib/srs/scheduler';
import type { CardRecord } from '$lib/srs/deck';

/**
 * Flow pace at the host (MUL-24 part faster-answers): what rating the practice
 * page commits for a chord answered in Flow. Only Good counts toward a chord's
 * mastery days, so a right answer after Show me or the hint ladder's keyboard
 * rung must commit Hard or Again, which keeps the tune bar in pencil.
 * Mock architecture mirrors practiceModeVariety.test.ts.
 */

const introduceNewCardsMock = vi.fn();
const getDueCardsMock = vi.fn();
const getAllCardsMock = vi.fn();
const recordGradeMock = vi.fn();
const getCardMock = vi.fn();

vi.mock('$lib/srs/deck', () => ({
	introduceNewCards: (...args: unknown[]) => introduceNewCardsMock(...args),
	getDueCards: (...args: unknown[]) => getDueCardsMock(...args),
	getAllCards: (...args: unknown[]) => getAllCardsMock(...args),
	recordGrade: (...args: unknown[]) => recordGradeMock(...args),
	getCard: (...args: unknown[]) => getCardMock(...args)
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

const playChordMock = vi.fn();
const playNoteMock = vi.fn();
const ensureAudioReadyMock = vi.fn();
vi.mock('$lib/audio/audio', () => ({
	playChord: (...args: unknown[]) => playChordMock(...args),
	playNote: (...args: unknown[]) => playNoteMock(...args),
	ensureAudioReady: (...args: unknown[]) => ensureAudioReadyMock(...args),
	soundEnabled: () => false,
	studyModeEnabled: () => false,
	playArpeggio: () => {}
}));

const NOW = new Date('2026-07-29T12:00:00Z');

function makeCard(
	factId: string,
	factKind: CardRecord['factKind'],
	mode: CardRecord['mode']
): CardRecord {
	return {
		...newCard(NOW),
		factId,
		factKind,
		mode,
		lastRating: null,
		masteryDayCount: 0
	};
}

beforeEach(() => {
	localStorage.clear();
	// Placement is asked of a device with an empty deck and no start tier; these tests are not about it.
	localStorage.setItem('music-learn:level', JSON.stringify({ currentTier: 1, unlockedTiers: [1], startTier: 1 }));
	introduceNewCardsMock.mockReset();
	getDueCardsMock.mockReset();
	getAllCardsMock.mockReset().mockResolvedValue([]);
	recordGradeMock.mockReset();
	recordGradeMock.mockImplementation(async (card: CardRecord, rating: Rating) => ({
		...card,
		lastRating: rating
	}));
	getCardMock.mockReset().mockResolvedValue(undefined);
	remainingIntroBudgetMock.mockReset().mockReturnValue(0);
	consumeIntroBudgetMock.mockReset();
	recordPracticeAnswerMock.mockReset();
	playChordMock.mockReset();
	playNoteMock.mockReset();
	ensureAudioReadyMock.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});

async function startRound(cards: CardRecord[]): Promise<void> {
	getDueCardsMock.mockResolvedValue(cards);
	render(PracticePage);
	await screen.findByTestId('practice-pre-start');
	await fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));
}

const SEE_PLAY = () => makeCard('chord-formula:Cm7', 'chord-formula', 'see-play');

async function playCm7(): Promise<void> {
	for (const label of ['C key', 'D♯ key', 'G key', 'A♯ key']) {
		await fireEvent.click(screen.getAllByRole('button', { name: label })[0]);
	}
}

describe('Flow commits the grade the answer earned', () => {
	beforeEach(() => localStorage.setItem(PACE_KEY, 'flow'));

	it('commits Good for a right chord with no help, with no Check or Next tap', async () => {
		await startRound([SEE_PLAY()]);
		await playCm7();
		await vi.waitFor(() => expect(recordGradeMock).toHaveBeenCalledTimes(1), { timeout: 3000 });
		expect(recordGradeMock.mock.calls[0][1]).toBe(Rating.Good);
	});

	it('commits Again for Show me', async () => {
		await startRound([SEE_PLAY()]);
		await fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
		expect(recordGradeMock).toHaveBeenCalledTimes(1);
		expect(recordGradeMock.mock.calls[0][1]).toBe(Rating.Again);
	});

	it('commits Hard, not Good, for a right chord answered after the keyboard hint rung', async () => {
		await startRound([SEE_PLAY()]);
		const ladder = screen.getByTestId('hint-ladder');
		for (let rung = 0; rung < 3; rung++) {
			await fireEvent.click(within(ladder).getByRole('button'));
		}
		await playCm7();
		await vi.waitFor(() => expect(recordGradeMock).toHaveBeenCalledTimes(1), { timeout: 3000 });
		expect(recordGradeMock.mock.calls[0][1]).toBe(Rating.Hard);
	});

	it('commits Good after only the family hint rung, which names no notes', async () => {
		await startRound([SEE_PLAY()]);
		await fireEvent.click(within(screen.getByTestId('hint-ladder')).getByRole('button'));
		await playCm7();
		await vi.waitFor(() => expect(recordGradeMock).toHaveBeenCalledTimes(1), { timeout: 3000 });
		expect(recordGradeMock.mock.calls[0][1]).toBe(Rating.Good);
	});
});
