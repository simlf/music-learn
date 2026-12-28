import type { CardRecord } from '$lib/srs/deck';
import { masteredFactIds, MASTERY_DAY_COUNT } from './levelState';
import { resolveDrillableSymbol } from './songProvenance';
import type { Bar } from './songBars';

/**
 * Ink and pencil: which bars of a tune the player already knows.
 *
 * "Known" is the mastery the tier climb uses (levelState.masteredFactIds): a
 * chord is known once any of its cards, in any mode, has reached
 * MASTERY_DAY_COUNT days of correct recall. A bar is ink only when EVERY chord
 * in it is known, pencil otherwise.
 *
 * Derived from the existing review cards on every read, so no card or song
 * schema stores it. Cards are keyed by chord fact, not by tune: a chord
 * learned in one tune inks its bars in every tune.
 *
 * A symbol that resolves to no catalog chord can never be learned, so its bar
 * stays pencil rather than being inked on a chord nobody was ever asked.
 */
export type BarInk = 'ink' | 'pencil';

export function chordFactId(symbol: string): string | undefined {
	const resolved = resolveDrillableSymbol(symbol);
	return resolved === undefined ? undefined : `chord-formula:${resolved}`;
}

export function inkForBars(
	bars: readonly Bar[],
	cards: readonly CardRecord[],
	threshold: number = MASTERY_DAY_COUNT
): BarInk[] {
	const known = masteredFactIds(cards, threshold);
	return bars.map((bar) =>
		bar.every((symbol) => {
			const factId = chordFactId(symbol);
			return factId !== undefined && known.has(factId);
		})
			? 'ink'
			: 'pencil'
	);
}

/**
 * Whether each chord of each bar is in ink: the per-chord reading the band
 * plays by (a bar with two chords can hold one known and one not). Same
 * mastery as `inkForBars`, so a bar is ink exactly when all its chords are.
 */
export function inkForChords(
	bars: readonly Bar[],
	cards: readonly CardRecord[],
	threshold: number = MASTERY_DAY_COUNT
): boolean[][] {
	const known = masteredFactIds(cards, threshold);
	return bars.map((bar) =>
		bar.map((symbol) => {
			const factId = chordFactId(symbol);
			return factId !== undefined && known.has(factId);
		})
	);
}
