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
 * is the app's proposal), so a round never holds more than the day owes. The
 * composed half of the round (due reviews) keeps a floor of
 * PHRASE_COMPOSED_FLOOR questions, which the phrase is cut to leave room for.
 */

/** Composed (due-review) questions a phrase-led round keeps at least. */
export const PHRASE_COMPOSED_FLOOR = 4;

/**
 * The most questions a phrase may ask against `baseTarget`, what the day
 * still owes: the phrase and the floor of composed reviews must both fit
 * inside it, so a round never holds more than the day owes. Zero when they
 * cannot both fit (a late visit on a nearly spent day): no phrase then.
 */
export function phraseQuestionCap(baseTarget: number): number {
	return Math.max(0, baseTarget - PHRASE_COMPOSED_FLOOR);
}

/** The composed half's question budget once a phrase of `phraseQuestions` questions leads the round. */
export function composedTargetAfterPhrase(baseTarget: number, phraseQuestions: number): number {
	return Math.max(0, baseTarget - phraseQuestions);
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
	const plan = await planPhrase(options);
	if (plan === null) return null;

	const spent = claimIntroductions(plan.lead.phrase.introducedFactIds, now);
	if (spent.length > 0) {
		if (plan.allowance.trickle) consumeTrickle(spent.length, now);
		else consumeIntroBudget(spent.length, now);
	}
	return plan.lead;
}

/**
 * The phrase leadWithPhrase would lead with, built without spending any
 * intake: what Today reads to name the bars on its button. The allowance it
 * was cut by comes with it so the one caller that spends can spend it.
 */
export async function planPhrase(
	options: PhraseLeadOptions
): Promise<{ lead: PhraseLead; allowance: { facts: number; trickle: boolean } } | null> {
	const now = options.now ?? new Date();
	// The phrase counts inside what the day owes and leaves the composed floor
	// its questions, so it is cut to the room there is, or skipped.
	const questionCap = phraseQuestionCap(options.baseTarget);
	if (questionCap <= 0) return null;
	const song = standSong(listSongs());
	if (song === undefined) return null;

	const cards = await getAllCards();
	// The phrase introduces only what loadDueWithIntroduction would have: the
	// same ten-a-day intake and backlog gate, read from the same due set.
	const allowance = introAllowance(await getDueCards(now), now);
	const phrase = buildPhrase({
		song,
		cards,
		maxQuestions: questionCap,
		maxNewChords: allowance.facts,
		freeFactIds: introducedToday(now),
		afterBar: phraseCursor(song.id),
		roundBars: options.roundBars ?? DEFAULT_ROUND_BARS,
		now
	});
	if (phrase.items.length === 0) return null;

	return {
		lead: {
			songId: song.id,
			phrase,
			composedTarget: composedTargetAfterPhrase(options.baseTarget, phrase.items.length)
		},
		allowance
	};
}

/** Marks the phrase played: the next one starts after it. */
export function markPhrasePlayed(lead: Pick<PhraseLead, 'songId' | 'phrase'>): void {
	setPhraseCursor(lead.songId, lead.phrase.endBar);
}
