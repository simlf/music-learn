import type { Song } from './songs';

/**
 * Device-local state the tune-first round needs between visits, under the
 * music-learn:* localStorage idiom (defensive reads, no-throw writes):
 *
 * - the tune on the stand (a song id; the first active song when unset or
 *   stale),
 * - per tune, where the last phrase ended (a bar index), so the next phrase
 *   starts after it instead of replaying the same pencil bars,
 * - a per-day ledger of the chords a phrase has already introduced, so
 *   reloading the page cannot spend the day's introduction budget twice for
 *   one chord (the chord has no card until it is first graded).
 */

const STAND_KEY = 'music-learn:stand';
const CURSOR_KEY = 'music-learn:phrase-cursor';
const INTRO_LEDGER_KEY = 'music-learn:phrase-intro';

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
		// Storage unavailable: the round still runs, it just forgets next visit.
	}
}

/** The tune on the stand: the stored choice while that song still exists, else the first active song. */
export function standSong(songs: readonly Song[]): Song | undefined {
	const stored = readJson(STAND_KEY);
	const chosen = typeof stored === 'string' ? songs.find((song) => song.id === stored) : undefined;
	return chosen ?? songs.find((song) => song.active);
}

export function setStand(songId: string): void {
	writeJson(STAND_KEY, songId);
}

function readCursors(): Record<string, number> {
	const parsed = readJson(CURSOR_KEY);
	if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
	const cursors: Record<string, number> = {};
	for (const [songId, bar] of Object.entries(parsed)) {
		if (typeof bar === 'number' && Number.isInteger(bar) && bar >= 0) cursors[songId] = bar;
	}
	return cursors;
}

/** The bar after the last phrase played in this tune; 0 when none has been. */
export function phraseCursor(songId: string): number {
	return readCursors()[songId] ?? 0;
}

export function setPhraseCursor(songId: string, endBar: number): void {
	writeJson(CURSOR_KEY, { ...readCursors(), [songId]: Math.max(0, Math.floor(endBar)) });
}

function localDay(now: Date): string {
	const month = String(now.getMonth() + 1).padStart(2, '0');
	const day = String(now.getDate()).padStart(2, '0');
	return `${now.getFullYear()}-${month}-${day}`;
}

function claimedToday(now: Date): Set<string> {
	const stored = readJson(INTRO_LEDGER_KEY);
	if (
		typeof stored === 'object' &&
		stored !== null &&
		(stored as { date?: unknown }).date === localDay(now) &&
		Array.isArray((stored as { factIds?: unknown }).factIds)
	) {
		return new Set(
			(stored as { factIds: unknown[] }).factIds.filter((id): id is string => typeof id === 'string')
		);
	}
	return new Set<string>();
}

/** The chords a phrase has already introduced today: they cost no further intake when the page reloads. */
export function introducedToday(now: Date): ReadonlySet<string> {
	return claimedToday(now);
}

/**
 * Records `factIds` as introduced today and returns only those not already
 * on today's ledger, so the caller spends the introduction budget once per
 * chord per day. A ledger from another day reads as empty.
 */
export function claimIntroductions(factIds: readonly string[], now: Date): string[] {
	const ledger = claimedToday(now);
	const fresh = [...new Set(factIds)].filter((id) => !ledger.has(id));
	if (fresh.length > 0) {
		writeJson(INTRO_LEDGER_KEY, { date: localDay(now), factIds: [...ledger, ...fresh] });
	}
	return fresh;
}
