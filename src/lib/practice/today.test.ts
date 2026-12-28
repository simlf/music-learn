import { beforeEach, describe, expect, it } from 'vitest';
import { nextTune, shelfForLevel } from './today';
import { tuneColour } from '$lib/ui/tuneColour';
import type { Song } from './songs';

/**
 * Intent: the first-run shelf shows "how many of its chords sit at or below
 * the chosen level, closest first" (the Today front-door brief). Expected
 * orders and counts below are typed from the preset charts and the tier
 * catalogue, not read back from shelfForLevel.
 */

beforeEach(() => localStorage.clear());

describe('the first-run tune shelf', () => {
	it('at tier 3 lists All of Me and Take the A Train fully inside the level, then the near misses', () => {
		const shelf = shelfForLevel(3);
		expect(shelf.slice(0, 2).map((e) => [e.preset.name, e.withinLevel, e.chords])).toEqual([
			['All of Me', 10, 10],
			['Take the A Train', 5, 5]
		]);
		const fly = shelf.find((e) => e.preset.name === 'Fly Me to the Moon')!;
		expect([fly.withinLevel, fly.chords]).toEqual([9, 12]);
		expect(shelf[shelf.length - 1].preset.name).toBe('Fly Me to the Moon');
	});

	it('at tier 1 puts All of Me first, with three of its ten chords in reach', () => {
		const first = shelfForLevel(1)[0];
		expect([first.preset.name, first.withinLevel, first.chords]).toEqual(['All of Me', 3, 10]);
	});
});

describe('the next tune', () => {
	const song = (id: string): Song => ({ id, name: id }) as Song;

	it('wraps around the list and is absent when there is only one tune', () => {
		const songs = [song('a'), song('b'), song('c')];
		expect(nextTune(songs[0], songs)?.id).toBe('b');
		expect(nextTune(songs[2], songs)?.id).toBe('a');
		expect(nextTune(songs[0], [songs[0]])).toBeUndefined();
	});
});

describe('the tune colour', () => {
	// Expected entries worked out by hand from the key's 31-multiplier hash mod 5,
	// so a changed hash or palette order fails here.
	it('gives each preset its own fixed palette entry', () => {
		expect(tuneColour('blue-bossa-cm')).toBe('var(--color-tune-brown)');
		expect(tuneColour('autumn-leaves-gm')).toBe('var(--color-tune-plum)');
		expect(tuneColour('summertime-am')).toBe('var(--color-tune-petrol)');
		expect(tuneColour('all-of-me-c')).toBe('var(--color-tune-blue)');
	});
});
