/**
 * Bar boundaries for a tune. A Song stores its chords as one flat ordered
 * list (`chordSymbols`); bars are an optional layer over it, so every song
 * saved before bars existed still reads: each stored symbol is one bar.
 */

/** A bar holds one chord, or two when the chart changes chord mid-bar. */
export type Bar = readonly string[];

/** Bars to a chart row; a phrase starts on a row boundary. */
export const BARS_PER_ROW = 4;

/** The most chords a bar may hold. */
export const MAX_CHORDS_PER_BAR = 2;

export type Feel = 'swing' | 'bossa' | 'ballad';

/** A boxed section letter on the chart, starting at `bar` (0-based). */
export interface SongSection {
	letter: string;
	bar: number;
}

/** The chart marks a tune may carry; every one is optional on a saved song. */
export interface ChartMarks {
	/** Style mark shown on the chart, e.g. "Medium swing". */
	style?: string;
	composer?: string;
	feel?: Feel;
	/** Beats per minute of the tune's own tempo. */
	tempo?: number;
	sections?: readonly SongSection[];
}

/** One bar per symbol: how a song saved without bar boundaries reads. */
export function barsFromSymbols(symbols: readonly string[]): Bar[] {
	return symbols.map((symbol) => [symbol]);
}

function isValidBars(bars: unknown, symbols: readonly string[]): bars is Bar[] {
	if (!Array.isArray(bars)) return false;
	let position = 0;
	for (const bar of bars) {
		if (!Array.isArray(bar) || bar.length < 1 || bar.length > MAX_CHORDS_PER_BAR) return false;
		for (const symbol of bar) {
			if (typeof symbol !== 'string' || symbol !== symbols[position]) return false;
			position += 1;
		}
	}
	return position === symbols.length;
}

/**
 * The tune's bars in sheet order. Stored bars are used only while they still
 * flatten to exactly `chordSymbols`: an edit to the chord list that leaves
 * stale bars behind, or hand-edited storage, falls back to one bar per
 * symbol instead of drilling a chord the chart no longer holds.
 */
export function songBars(song: { chordSymbols: readonly string[]; bars?: unknown }): Bar[] {
	return isValidBars(song.bars, song.chordSymbols)
		? song.bars.map((bar) => [...bar])
		: barsFromSymbols(song.chordSymbols);
}

/** The bars cut into chart rows of BARS_PER_ROW (the last row may be short). */
export function barRows(bars: readonly Bar[]): Bar[][] {
	const rows: Bar[][] = [];
	for (let start = 0; start < bars.length; start += BARS_PER_ROW) {
		rows.push(bars.slice(start, start + BARS_PER_ROW) as Bar[]);
	}
	return rows;
}

/** Index of the first bar of the row holding bar `index`. */
export function rowStart(index: number): number {
	return Math.floor(index / BARS_PER_ROW) * BARS_PER_ROW;
}
