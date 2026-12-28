import { beforeEach, describe, expect, it } from 'vitest';
import type { CardRecord } from '$lib/srs/deck';
import { MASTERY_DAY_COUNT } from './levelState';
import {
	SET_SLOTS,
	earnTempoMark,
	fullInkSongIds,
	marksFor,
	nextMarkToPlayFor,
	readSet,
	syncSet
} from './songSet';
import type { Song } from './songs';

/**
 * Intent: the approved plan's set and marks (MUL-24, part band-and-sit-in): a
 * tune fully in ink joins the set of three, tempo marks and set membership
 * are stored locally beside the songs, and the card schema does not change.
 */

function song(id: string, chords: string[]): Song {
	return {
		id,
		name: id,
		chordSymbols: chords,
		createdAt: '2026-12-20T10:00:00.000Z',
		source: 'custom',
		active: true
	};
}

function mastered(symbol: string): CardRecord {
	return {
		factId: `chord-formula:${symbol}`,
		mode: 'see-play',
		masteryDayCount: MASTERY_DAY_COUNT
	} as CardRecord;
}

beforeEach(() => localStorage.clear());

describe('which tunes are fully in ink', () => {
	it('is a tune whose every chord is mastered, in any tune the chords came from', () => {
		const cards = [mastered('Cm7'), mastered('Fm7')];
		const songs = [
			song('minor-blues', ['Cm7', 'Fm7', 'Cm7']),
			song('half', ['Cm7', 'G7']),
			song('empty', [])
		];
		expect(fullInkSongIds(songs, cards)).toEqual(['minor-blues']);
	});
});

describe('the set', () => {
	const cards = ['Cm7', 'Fm7', 'G7', 'Dm7'].map(mastered);
	const songs = ['a', 'b', 'c', 'd'].map((id, index) =>
		song(id, [['Cm7', 'Fm7', 'G7', 'Dm7'][index]])
	);

	it('takes a tune once it is fully in ink and reports who joined', () => {
		const result = syncSet(songs, fullInkSongIds(songs.slice(0, 1), cards));
		expect(result).toEqual({ set: ['a'], joined: ['a'] });
		expect(readSet()).toEqual(['a']);
		expect(syncSet(songs, ['a'])).toEqual({ set: ['a'], joined: [] });
	});

	it('shows three slots and does not take a fourth tune', () => {
		const result = syncSet(songs, fullInkSongIds(songs, cards));
		expect(result.set).toEqual(['a', 'b', 'c']);
		expect(result.set).toHaveLength(SET_SLOTS);
		expect(result.joined).toEqual(['a', 'b', 'c']);
	});

	it('keeps a tune in the set after a review lapse takes a bar back to pencil', () => {
		syncSet(songs, ['a']);
		expect(syncSet(songs, [])).toEqual({ set: ['a'], joined: [] });
	});

	it('drops the id of a tune that was deleted', () => {
		syncSet(songs, ['a', 'b']);
		expect(readSet(songs.filter((entry) => entry.id !== 'a'))).toEqual(['b']);
	});

	it('reads corrupt storage as an empty set', () => {
		localStorage.setItem('music-learn:set', '{"a":1}');
		expect(readSet()).toEqual([]);
		localStorage.setItem('music-learn:set', 'not json');
		expect(readSet()).toEqual([]);
	});

	it('is stored under its own keys, never in the saved songs', () => {
		localStorage.setItem('music-learn:songs', '[]');
		syncSet(songs, ['a']);
		earnTempoMark('a', 'ballad');
		expect(localStorage.getItem('music-learn:songs')).toBe('[]');
		expect(Object.keys(localStorage).sort()).toEqual([
			'music-learn:marks',
			'music-learn:set',
			'music-learn:songs'
		]);
	});
});

describe('tempo marks', () => {
	it('are earned once, in any order, and read slowest first', () => {
		expect(marksFor('a')).toEqual([]);
		expect(earnTempoMark('a', 'up')).toBe(true);
		expect(earnTempoMark('a', 'ballad')).toBe(true);
		expect(earnTempoMark('a', 'ballad')).toBe(false);
		expect(marksFor('a')).toEqual(['ballad', 'up']);
		expect(marksFor('b')).toEqual([]);
	});

	it('offer the slowest mark not yet earned, and Up once all are', () => {
		expect(nextMarkToPlayFor('a')).toBe('ballad');
		earnTempoMark('a', 'ballad');
		expect(nextMarkToPlayFor('a')).toBe('medium');
		earnTempoMark('a', 'medium');
		earnTempoMark('a', 'up');
		expect(nextMarkToPlayFor('a')).toBe('up');
	});

	it('ignore a stored mark the app does not know', () => {
		localStorage.setItem('music-learn:marks', '{"a":["ballad","presto",3]}');
		expect(marksFor('a')).toEqual(['ballad']);
	});
});
