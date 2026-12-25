import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardRecord } from '$lib/srs/deck';
import {
	MAX_NEW_CARDS_PER_DAY,
	consumeIntroBudget,
	remainingIntroBudget,
	trickleSpentToday
} from '$lib/srs/introBudget';
import { DUE_BACKLOG_GATE_FACTS } from './practiceQueue';
import { Rating } from '$lib/srs/scheduler';
import { DAILY_TARGET } from './dailySession';

const getAllCardsMock = vi.fn<() => Promise<CardRecord[]>>();
const getDueCardsMock = vi.fn<() => Promise<CardRecord[]>>();
vi.mock('$lib/srs/deck', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/srs/deck')>()),
	getAllCards: () => getAllCardsMock(),
	getDueCards: () => getDueCardsMock()
}));

const { SONG_PRESETS, songFromPreset } = await import('./presets');
const { saveSong } = await import('./songs');
const {
	PHRASE_COMPOSED_FLOOR,
	composedTargetAfterPhrase,
	phraseQuestionCap,
	isPhraseItem,
	leadWithPhrase,
	markPhrasePlayed,
	phraseRating
} = await import('./phraseRound');
const { composeDailyRound } = await import('./dailyRound');

const NOW = new Date('2026-07-15T12:00:00Z');

beforeEach(() => {
	localStorage.clear();
	getAllCardsMock.mockReset();
	getAllCardsMock.mockResolvedValue([]);
	getDueCardsMock.mockReset();
	getDueCardsMock.mockResolvedValue([]);
});

function putBossaOnTheStand(): string {
	const song = songFromPreset(SONG_PRESETS.find((p) => p.presetId === 'blue-bossa-cm')!);
	saveSong(song);
	return song.id;
}

// Source: goal part 4 and the captain's answer on a late same-day round: the phrase counts inside what the day owes, cut or skipped to leave four composed reviews.
describe('what the day owes, shared by the phrase and the composed floor', () => {
	it('takes the phrase out of the day, so the round stays at the target', () => {
		expect(composedTargetAfterPhrase(DAILY_TARGET, 5)).toBe(7);
		expect(composedTargetAfterPhrase(DAILY_TARGET, 0)).toBe(DAILY_TARGET);
	});

	it('caps the phrase so four composed reviews always fit beside it', () => {
		expect(PHRASE_COMPOSED_FLOOR).toBe(4);
		expect(phraseQuestionCap(DAILY_TARGET)).toBe(8);
		expect(phraseQuestionCap(7)).toBe(3);
		expect(phraseQuestionCap(2)).toBe(0);
		expect(phraseQuestionCap(0)).toBe(0);
	});
});

// Source: goal: right first time is Good, right after a miss is Hard, shown is Again.
describe('phraseRating', () => {
	it('grades Good, Hard and Again', () => {
		expect(phraseRating({ correct: true, missedBefore: false })).toBe(Rating.Good);
		expect(phraseRating({ correct: true, missedBefore: true })).toBe(Rating.Hard);
		expect(phraseRating({ correct: false, missedBefore: false })).toBe(Rating.Again);
		expect(phraseRating({ correct: false, missedBefore: true })).toBe(Rating.Again);
	});
});

describe('leadWithPhrase', () => {
	it('leads with the first phrase of the tune on the stand and cuts the composed budget', async () => {
		putBossaOnTheStand();
		const lead = await leadWithPhrase({ baseTarget: DAILY_TARGET, roundBars: 8, now: NOW });
		expect(lead?.phrase.items.map((i) => i.symbol)).toEqual(['Cm7', 'Fm7', 'Dm7b5', 'G7', 'Cm7']);
		expect(lead?.phrase.items.every(isPhraseItem)).toBe(true);
		expect(lead?.composedTarget).toBe(DAILY_TARGET - 5);
	});

	it('spends the day introduction budget for each chord the phrase introduces, once a day', async () => {
		putBossaOnTheStand();
		expect(remainingIntroBudget(NOW)).toBe(MAX_NEW_CARDS_PER_DAY);
		await leadWithPhrase({ baseTarget: DAILY_TARGET, roundBars: 8, now: NOW });
		// Cm7, Fm7, Dm7b5, G7 are new to an empty deck
		expect(remainingIntroBudget(NOW)).toBe(MAX_NEW_CARDS_PER_DAY - 4);
		const again = await leadWithPhrase({ baseTarget: DAILY_TARGET, roundBars: 8, now: NOW });
		expect(remainingIntroBudget(NOW)).toBe(MAX_NEW_CARDS_PER_DAY - 4);
		// The reload keeps the whole phrase: its chords are already introduced today.
		expect(again?.phrase.items).toHaveLength(5);
	});

	it('spends nothing for chords the deck already holds', async () => {
		putBossaOnTheStand();
		const held = ['Cm7', 'Fm7', 'Dm7b5', 'G7'].map(
			(symbol) => ({ factId: `chord-formula:${symbol}`, mode: 'formula', masteryDayCount: 0 }) as CardRecord
		);
		getAllCardsMock.mockResolvedValue(held);
		await leadWithPhrase({ baseTarget: DAILY_TARGET, roundBars: 8, now: NOW });
		expect(remainingIntroBudget(NOW)).toBe(MAX_NEW_CARDS_PER_DAY);
	});

	it('cuts the phrase to the room a partly spent day leaves beside four reviews', async () => {
		putBossaOnTheStand();
		// 7 questions owed: 3 for the phrase (Cm7, Fm7, Dm7b5), 4 composed; G7 in bar 5 waits.
		const lead = await leadWithPhrase({ baseTarget: 7, roundBars: 8, now: NOW });
		expect(lead?.phrase.items.map((i) => i.symbol)).toEqual(['Cm7', 'Fm7', 'Dm7b5']);
		expect(lead?.phrase.endBar).toBe(5);
		expect(lead?.composedTarget).toBe(4);
	});

	it('leads with no phrase when the day owes less than a question plus four reviews', async () => {
		putBossaOnTheStand();
		// 10 of 12 done: 2 owed
		expect(await leadWithPhrase({ baseTarget: 2, now: NOW })).toBeNull();
		expect(remainingIntroBudget(NOW)).toBe(MAX_NEW_CARDS_PER_DAY);
	});

	// Source: review finding: the phrase keeps the deck's ten-a-day intake and its backlog gate.
	it('stops the phrase before the first new chord past what is left of the day intake', async () => {
		putBossaOnTheStand();
		consumeIntroBudget(MAX_NEW_CARDS_PER_DAY - 2, NOW);
		const lead = await leadWithPhrase({ baseTarget: DAILY_TARGET, roundBars: 8, now: NOW });
		expect(lead?.phrase.items.map((i) => i.symbol)).toEqual(['Cm7', 'Fm7']);
		expect(remainingIntroBudget(NOW)).toBe(0);
	});

	it('leads with no phrase when the day intake is spent and its first chord is new', async () => {
		putBossaOnTheStand();
		consumeIntroBudget(MAX_NEW_CARDS_PER_DAY, NOW);
		expect(await leadWithPhrase({ baseTarget: DAILY_TARGET, now: NOW })).toBeNull();
	});

	it('introduces one chord, once, on a day over the backlog gate', async () => {
		putBossaOnTheStand();
		const backlog = Array.from({ length: DUE_BACKLOG_GATE_FACTS + 1 }, (_, i) => ({
			factId: `chord-formula:backlog${i}`,
			factKind: 'chord-formula',
			mode: 'formula',
			masteryDayCount: 0
		})) as CardRecord[];
		getDueCardsMock.mockResolvedValue(backlog);
		const lead = await leadWithPhrase({ baseTarget: DAILY_TARGET, roundBars: 8, now: NOW });
		expect(lead?.phrase.items.map((i) => i.symbol)).toEqual(['Cm7']);
		expect(remainingIntroBudget(NOW)).toBe(MAX_NEW_CARDS_PER_DAY - 1);
		expect(trickleSpentToday(NOW)).toBe(true);
	});

	it('moves on to the next phrase once one is marked played', async () => {
		const id = putBossaOnTheStand();
		const first = await leadWithPhrase({ baseTarget: DAILY_TARGET, now: NOW });
		markPhrasePlayed({ songId: id, phrase: first!.phrase });
		const second = await leadWithPhrase({ baseTarget: DAILY_TARGET, now: NOW });
		expect(second?.phrase.startBar).toBe(4);
	});

	it('leads with nothing when no song is active, or the day has no question budget left', async () => {
		expect(await leadWithPhrase({ baseTarget: DAILY_TARGET, now: NOW })).toBeNull();
		putBossaOnTheStand();
		expect(await leadWithPhrase({ baseTarget: 0, now: NOW })).toBeNull();
	});
});

// Source: goal part 4: phrase facts are held out of the composed half by factId, as seeds are.
describe('a phrase-led round', () => {
	it('keeps the phrase chords out of the composed half and counts their due cards as waiting', async () => {
		putBossaOnTheStand();
		const lead = (await leadWithPhrase({ baseTarget: DAILY_TARGET, roundBars: 8, now: NOW }))!;
		const dueCards = ['Cm7', 'Am7'].map(
			(symbol) =>
				({
					factId: `chord-formula:${symbol}`,
					factKind: 'chord-formula',
					mode: 'formula',
					state: 0,
					due: new Date(NOW.getTime() - 1000),
					reps: 0,
					lapses: 0,
					masteryDayCount: 0
				}) as unknown as CardRecord
		);
		getAllCardsMock.mockResolvedValue(dueCards);
		const composed = await composeDailyRound(dueCards, {
			target: lead.composedTarget,
			seededItems: lead.phrase.items,
			songFilterOn: false,
			provenanceIndex: new Map()
		});
		const composedFacts = composed.round.map((item) => (item as { factId?: string }).factId);
		expect(composedFacts).toContain('chord-formula:Am7');
		expect(composedFacts).not.toContain('chord-formula:Cm7');
		// Cm7's formula card is still due: the phrase asks the see-play card, not that one.
		expect(composed.waiting).toBe(1);
	});
});
