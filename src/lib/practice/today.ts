import { getAllCards, getDueCards } from '$lib/srs/deck';
import { DAILY_TARGET, remainingDailyTarget } from './dailySession';
import { inkForBars, type BarInk } from './ink';
import { planPhrase } from './phraseRound';
import { standSong } from './phraseState';
import { SONG_PRESETS, type SongPreset } from './presets';
import { introAllowance } from './reviewLoad';
import { songBars, type Bar } from './songBars';
import { listSongs, type Song } from './songs';
import { resolveDrillableSymbol } from './songProvenance';
import { availableTierIds, itemsForTiers, type TierId } from './tiers';

/**
 * What Today shows: the tune on the stand, its bars in ink or pencil, and the
 * phrase the primary button would play.
 *
 * Reads only. The phrase is planned with phraseRound.planPhrase, the same
 * planning the round itself uses, so the bars the button names are the bars
 * the round then asks; nothing is introduced or spent until the round loads.
 */

export interface TodayView {
	song: Song;
	bars: Bar[];
	ink: BarInk[];
	inkCount: number;
	/** First and last bar index of the phrase the button plays, or null when no phrase leads. */
	phrase: { startBar: number; endBar: number; chords: number } | null;
	/** Upper bound on the reviews that follow the phrase: due cards outside it, within the round's remaining budget. */
	reviews: number;
	/** The day's target is already spent: the button opens an extra round. */
	extra: boolean;
}

/** The tune on the stand, or undefined when no song is saved (first run). */
export function currentTune(): Song | undefined {
	return standSong(listSongs());
}

export async function buildToday(now: Date = new Date()): Promise<TodayView | null> {
	const song = currentTune();
	if (song === undefined) return null;
	const cards = await getAllCards();
	const bars = songBars(song);
	const ink = inkForBars(bars, cards);

	const owed = remainingDailyTarget(now);
	const extra = owed === 0;
	const baseTarget = extra ? DAILY_TARGET : owed;
	const plan = await planPhrase({ baseTarget, now });

	let phrase: TodayView['phrase'] = null;
	let reviews = 0;
	if (plan !== null && plan.lead.songId === song.id) {
		const { phrase: built, composedTarget } = plan.lead;
		phrase = { startBar: built.startBar, endBar: built.endBar, chords: built.items.length };
		const inPhrase = new Set(built.items.map((item) => item.factId));
		const due = (await getDueCards(now)).filter((card) => !inPhrase.has(card.factId));
		const intake = Math.max(0, plan.allowance.facts - built.introducedFactIds.length);
		reviews = Math.min(composedTarget, due.length + intake);
	} else {
		const due = await getDueCards(now);
		reviews = Math.min(baseTarget, due.length + introAllowance(due, now).facts);
	}

	return {
		song,
		bars,
		ink,
		inkCount: ink.filter((state) => state === 'ink').length,
		phrase,
		reviews,
		extra
	};
}

/** The next tune after `current` in the saved list, wrapping; undefined when it is the only one. */
export function nextTune(current: Song, songs: readonly Song[] = listSongs()): Song | undefined {
	if (songs.length < 2) return undefined;
	const index = songs.findIndex((song) => song.id === current.id);
	const next = songs[(index + 1) % songs.length];
	return next.id === current.id ? undefined : next;
}

export interface ShelfEntry {
	preset: SongPreset;
	/** Distinct chords of the tune, and how many sit at or below the chosen level. */
	chords: number;
	withinLevel: number;
}

/**
 * The preset shelf for a first run: each tune with how many of its distinct
 * chords sit at or below `level` (tiers 1 to level), the tune closest to the
 * level first. "Closest" is the largest share within the level, ties broken
 * by the larger count and then the shelf's own order.
 */
export function shelfForLevel(level: TierId): ShelfEntry[] {
	const tiers = availableTierIds().filter((id) => id <= level);
	const known = new Set(itemsForTiers(tiers));
	const entries = SONG_PRESETS.map((preset, order) => {
		const distinct = new Set<string>();
		for (const symbol of preset.chordSymbols) distinct.add(resolveDrillableSymbol(symbol) ?? symbol);
		let within = 0;
		for (const symbol of distinct) if (known.has(symbol)) within += 1;
		return { preset, chords: distinct.size, withinLevel: within, order };
	});
	entries.sort(
		(a, b) =>
			b.withinLevel / b.chords - a.withinLevel / a.chords ||
			b.withinLevel - a.withinLevel ||
			a.order - b.order
	);
	return entries.map(({ preset, chords, withinLevel }) => ({ preset, chords, withinLevel }));
}
