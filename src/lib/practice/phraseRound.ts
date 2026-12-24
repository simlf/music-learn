import { getAllCards, getDueCards } from '$lib/srs/deck';
import { consumeIntroBudget, consumeTrickle } from '$lib/srs/introBudget';
import { Rating } from '$lib/srs/scheduler';
import { buildPhrase, DEFAULT_ROUND_BARS, type Phrase } from './phrase';
import { claimIntroductions, introducedToday, phraseCursor, setPhraseCursor, standSong } from './phraseState';
import { introAllowance } from './reviewLoad';
import { listSongs } from './songs';

/**
 * The phrase-led daily round: how the next phrase of the tune on the stand
 * takes the front of /practice's bounded round.
 *
 * The phrase COUNTS toward the day's question budget rather than riding on
 * top of it (seeds ride on top because the user asked for a chord; the phrase
 * is the app's proposal), so a round stays near DAILY_TARGET. The composed
 * half of the round (due reviews) keeps a floor so a long phrase never
 * crowds the rest of the deck out of a day entirely.
 */

/** Composed (due-review) questions a phrase-led round keeps at least. */
export const PHRASE_COMPOSED_FLOOR = 4;

/** The composed half's question budget once a phrase of `phraseQuestions` questions leads the round. */
export function composedTargetAfterPhrase(baseTarget: number, phraseQuestions: number): number {
	if (phraseQuestions <= 0) return baseTarget;
	return Math.max(PHRASE_COMPOSED_FLOOR, baseTarget - phraseQuestions);
}

/**
 * The grade for a phrase question: right first time is Good, right after a
 * miss is Hard, a chord shown (or missed with no right answer) is Again.
 * Fed to the existing deck.recordGrade, which owns the FSRS transition.
 */
export function phraseRating(outcome: { correct: boolean; missedBefore: boolean }): Rating {
	if (!outcome.correct) return Rating.Again;
	return outcome.missedBefore ? Rating.Hard : Rating.Good;
}

export function isPhraseItem(item: { id: string }): boolean {
	return item.id.startsWith('phrase:');
}

export interface PhraseLead {
	songId: string;
	phrase: Phrase;
	/** Question budget left for the composed half. */
	composedTarget: number;
}

export interface PhraseLeadOptions {
	/** What the day still owes (or a whole extra round's target): the budget the phrase counts toward. */
	baseTarget: number;
	roundBars?: number;
	now?: Date;
}

/**
 * Builds the phrase that leads the round and spends the day's introduction
 * budget for each chord it introduces, or returns null when no phrase leads:
 * no tune on the stand, the tune fully in ink, or no question budget left
 * today (a spent day stays the opt-in the pre-start card offers).
 *
 * The phrase keeps the deck's intake: it ends before the first new chord past
 * what loadDueWithIntroduction would grant today (none when the budget is
 * spent or the backlog gate has used its trickle), and a phrase whose first
 * new chord cannot fit is no phrase.
 *
 * Call BEFORE reviewLoad.loadDueWithIntroduction: that call reads the
 * remaining budget, so what the phrase spent here is what the composed half
 * may still introduce. Spending is once per chord per day (a reload that
 * rebuilds the same phrase spends nothing more, and its chords stay free).
 */
export async function leadWithPhrase(options: PhraseLeadOptions): Promise<PhraseLead | null> {
	const now = options.now ?? new Date();
	if (options.baseTarget <= 0) return null;
	const song = standSong(listSongs());
	if (song === undefined) return null;

	const cards = await getAllCards();
	// The phrase introduces only what loadDueWithIntroduction would have: the
	// same ten-a-day intake and backlog gate, read from the same due set.
	const allowance = introAllowance(await getDueCards(now), now);
	const phrase = buildPhrase({
		song,
		cards,
		maxNewChords: allowance.facts,
		freeFactIds: introducedToday(now),
		afterBar: phraseCursor(song.id),
		roundBars: options.roundBars ?? DEFAULT_ROUND_BARS,
		now
	});
	if (phrase.items.length === 0) return null;

	const spent = claimIntroductions(phrase.introducedFactIds, now);
	if (spent.length > 0) {
		if (allowance.trickle) consumeTrickle(spent.length, now);
		else consumeIntroBudget(spent.length, now);
	}

	return {
		songId: song.id,
		phrase,
		composedTarget: composedTargetAfterPhrase(options.baseTarget, phrase.items.length)
	};
}

/** Marks the phrase played: the next one starts after it. */
export function markPhrasePlayed(lead: Pick<PhraseLead, 'songId' | 'phrase'>): void {
	setPhraseCursor(lead.songId, lead.phrase.endBar);
}
