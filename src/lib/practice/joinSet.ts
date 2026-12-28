import { getAllCards } from '$lib/srs/deck';
import { fullInkSongIds, syncSet } from './songSet';
import { listSongs } from './songs';

/**
 * Reads the deck and lets every fully-inked tune join the set. Called where
 * ink can have just changed (Today, Tunes, a round's end, a sit-in).
 * Never throws: an unreadable deck leaves the set as it was.
 */
export async function joinSetFromDeck(): Promise<{ set: string[]; joined: string[] }> {
	const songs = listSongs();
	try {
		return syncSet(songs, fullInkSongIds(songs, await getAllCards()));
	} catch {
		return { set: [], joined: [] };
	}
}
