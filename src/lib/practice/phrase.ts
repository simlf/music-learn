import type { CardRecord } from '$lib/srs/deck';
import { chordFactId, inkForBars } from './ink';
import { rowStart, songBars } from './songBars';
import { seePlayCardFor } from './songPlaythrough';
import type { CardedQueueItem } from './practiceQueue';
import type { Song } from './songs';

/**
 * The phrase: the next stretch of the tune on the stand, as see-play
 * questions in sheet order.
 *
 * Where it starts: at the row (BARS_PER_ROW bars) holding the first pencil
 * bar at or after `afterBar`, the bar following the last phrase played. When
 * nothing from there on is pencil it wraps to the start of the tune; when no
 * bar anywhere is pencil the tune is fully in ink and the phrase is empty.
 * How long: `roundBars` bars from that row (the plan card's round_bars
 * setting), cut short at the end of the tune. Bars already in ink inside the
 * span are asked too: a phrase is the tune played through, not only the news.
 *
 * What it asks: every chord of the span in sheet order, a chord repeated
 * across adjacent bars merged into one question. A symbol outside the chord
 * catalog is skipped and counted, never asked.
 */

/** The plan card's round_bars default. */
export const DEFAULT_ROUND_BARS = 8;

export interface PhraseOptions {
	song: Song;
	/** Every review card in the deck: ink and the chords this phrase introduces are read from it. */
	cards: readonly CardRecord[];
	/** The bar after the last phrase played in this tune (0 when none has been). */
	afterBar?: number;
	roundBars?: number;
	now?: Date;
}

export interface Phrase {
	items: CardedQueueItem[];
	/** First bar of the phrase (always a row start). */
	startBar: number;
	/** One past the last bar of the phrase; the next phrase's `afterBar`. */
	endBar: number;
	/** Facts in the phrase the deck holds no card for yet: each spends the day's introduction budget. */
	introducedFactIds: string[];
	/** Chords of the span outside the catalog, left unasked. */
	skipped: number;
}

const EMPTY_PHRASE: Phrase = {
	items: [],
	startBar: 0,
	endBar: 0,
	introducedFactIds: [],
	skipped: 0
};

export function buildPhrase(options: PhraseOptions): Phrase {
	const { song, cards } = options;
	const now = options.now ?? new Date();
	const requested = options.roundBars ?? DEFAULT_ROUND_BARS;
	const roundBars = Number.isFinite(requested) ? Math.max(1, Math.floor(requested)) : DEFAULT_ROUND_BARS;
	const bars = songBars(song);
	const ink = inkForBars(bars, cards);

	// A pencil bar with no catalog chord could never be inked by asking, so it
	// must not pin the phrase to the same row forever.
	const learnable = (index: number): boolean =>
		ink[index] === 'pencil' && bars[index].some((symbol) => chordFactId(symbol) !== undefined);
	const after = Math.max(0, Math.floor(options.afterBar ?? 0));
	let anchor = -1;
	for (let index = after; index < bars.length && anchor === -1; index += 1) {
		if (learnable(index)) anchor = index;
	}
	for (let index = 0; index < Math.min(after, bars.length) && anchor === -1; index += 1) {
		if (learnable(index)) anchor = index;
	}
	if (anchor === -1) return EMPTY_PHRASE;

	const startBar = rowStart(anchor);
	const endBar = Math.min(bars.length, startBar + roundBars);

	const cardsByKey = new Map<string, CardRecord>();
	const knownFacts = new Set<string>();
	for (const card of cards) {
		cardsByKey.set(`${card.factId}:${card.mode}`, card);
		knownFacts.add(card.factId);
	}

	const items: CardedQueueItem[] = [];
	const introduced = new Set<string>();
	const cardByFactId = new Map<string, CardRecord>();
	let skipped = 0;
	let previousFactId: string | undefined;
	for (const bar of bars.slice(startBar, endBar)) {
		for (const symbol of bar) {
			const factId = chordFactId(symbol);
			if (factId === undefined) {
				skipped += 1;
				continue;
			}
			if (factId === previousFactId) continue;
			previousFactId = factId;
			if (!knownFacts.has(factId)) introduced.add(factId);

			// One card per fact, shared by every occurrence: a chord that recurs in
			// the span is a second question about the same card (see AGENTS.md on
			// queue-item card snapshots).
			let card = cardByFactId.get(factId);
			if (card === undefined) {
				card = seePlayCardFor(factId, cardsByKey, now);
				cardByFactId.set(factId, card);
			}
			items.push({
				id: `phrase:${factId}:${items.length}`,
				family: 'play-it',
				factId,
				mode: 'see-play',
				factKind: 'chord-formula',
				symbol: factId.slice('chord-formula:'.length),
				short: undefined,
				card
			});
		}
	}

	return { items, startBar, endBar, introducedFactIds: [...introduced], skipped };
}
