import type { CardRecord } from '$lib/srs/deck';
import { inkForBars } from './ink';
import { songBars } from './songBars';
import { TEMPO_MARKS, type TempoMarkId } from './sitIn';
import type { Song } from './songs';

/**
 * The set and the tempo marks: device-local state kept beside the saved
 * songs (their own localStorage keys), so neither the Song record nor the card
 * schema changes.
 *
 * - the set: up to SET_SLOTS tunes, in the order they joined. A tune joins when
 *   it is fully in ink and stays, so a lapse in a review does not drop it. A
 *   fourth tune finds the slots full and does not join.
 * - marks: per tune, the tempo marks its whole chorus has been played at in
 *   time.
 *
 * Reads are defensive and writes never throw, like songs.ts.
 */

export const SET_SLOTS = 3;

const SET_KEY = 'music-learn:set';
const MARKS_KEY = 'music-learn:marks';

function readJson(key: string): unknown {
	try {
		const raw = localStorage.getItem(key);
		return raw === null ? undefined : (JSON.parse(raw) as unknown);
	} catch {
		return undefined;
	}
}

function writeJson(key: string, value: unknown): void {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Storage unavailable: the pass still ran, it just is not remembered.
	}
}

/** Ids of the tunes whose every bar is in ink. A song with no bars is never fully in ink. */
export function fullInkSongIds(songs: readonly Song[], cards: readonly CardRecord[]): string[] {
	return songs
		.filter((song) => {
			const ink = inkForBars(songBars(song), cards);
			return ink.length > 0 && ink.every((state) => state === 'ink');
		})
		.map((song) => song.id);
}

/** The set's song ids in joining order. Ids of songs that no longer exist are dropped when `songs` is given. */
export function readSet(songs?: readonly Song[]): string[] {
	const stored = readJson(SET_KEY);
	if (!Array.isArray(stored)) return [];
	const ids = stored.filter((id): id is string => typeof id === 'string');
	const known = songs === undefined ? ids : ids.filter((id) => songs.some((song) => song.id === id));
	return [...new Set(known)].slice(0, SET_SLOTS);
}

/**
 * Lets every fully-inked tune in that fits join the set, in `songs` order, and
 * stores the result. Returns the set and the tunes that joined on this call.
 */
export function syncSet(
	songs: readonly Song[],
	fullInk: readonly string[]
): { set: string[]; joined: string[] } {
	const set = readSet(songs);
	const joined: string[] = [];
	for (const song of songs) {
		if (set.length >= SET_SLOTS) break;
		if (fullInk.includes(song.id) && !set.includes(song.id)) {
			set.push(song.id);
			joined.push(song.id);
		}
	}
	if (joined.length > 0) writeJson(SET_KEY, set);
	return { set, joined };
}

function readMarks(): Record<string, TempoMarkId[]> {
	const stored = readJson(MARKS_KEY);
	if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {};
	const valid = new Set<string>(TEMPO_MARKS.map((mark) => mark.id));
	const marks: Record<string, TempoMarkId[]> = {};
	for (const [songId, earned] of Object.entries(stored)) {
		if (!Array.isArray(earned)) continue;
		marks[songId] = earned.filter((id): id is TempoMarkId => typeof id === 'string' && valid.has(id));
	}
	return marks;
}

/** The tempo marks the tune has earned, slowest first. */
export function marksFor(songId: string): TempoMarkId[] {
	const earned = new Set(readMarks()[songId] ?? []);
	return TEMPO_MARKS.map((mark) => mark.id).filter((id) => earned.has(id));
}

/** Records the mark for the tune. Returns whether it was new. */
export function earnTempoMark(songId: string, mark: TempoMarkId): boolean {
	const marks = readMarks();
	const earned = new Set(marks[songId] ?? []);
	if (earned.has(mark)) return false;
	earned.add(mark);
	writeJson(MARKS_KEY, { ...marks, [songId]: [...earned] });
	return true;
}

/** The tempo to offer first: the slowest mark not yet earned, or Up once all are. */
export function nextMarkToPlayFor(songId: string): TempoMarkId {
	const earned = new Set(marksFor(songId));
	return TEMPO_MARKS.find((mark) => !earned.has(mark.id))?.id ?? 'up';
}
