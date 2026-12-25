import { render, screen, within, fireEvent, cleanup } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listSongs, saveSong, type Song } from '$lib/practice/songs';
import { SONG_PRESETS, songFromPreset } from '$lib/practice/presets';
import { songBars } from '$lib/practice/songBars';
import { consumeSongPlaythrough } from '$lib/practice/songPlaythrough';
import { consumeCompSongSeed } from '$lib/practice/compSongSeed';

/**
 * The per-song "Play through" (Phase 40, PLAY-01) and "Play over it"
 * (proposal 2) row actions: each writes its own one-shot channel with the
 * song's OWN chordSymbols, in sheet order, and navigates to the surface that
 * consumes it - /practice for a drill play-through, /learn for the comping
 * loop.
 */

const gotoMock = vi.fn();
vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => gotoMock(...args)
}));

const { default: SongManager } = await import('./SongManager.svelte');

function song(overrides: Partial<Song> = {}): Song {
	return {
		id: 'song-1',
		name: 'Blue Bossa',
		chordSymbols: ['Cm7', 'Fm7', 'Bb7'],
		createdAt: '2026-07-14T00:00:00.000Z',
		source: 'custom',
		active: true,
		...overrides
	};
}

beforeEach(() => {
	localStorage.clear();
	gotoMock.mockReset();
});

afterEach(() => {
	cleanup();
	localStorage.clear();
});

describe('SongManager per-song actions', () => {
	it('play-through writes the song`s own chords, in order, and navigates to /practice', async () => {
		saveSong(song());
		render(SongManager);

		const row = screen.getByTestId('song-row');
		await fireEvent.click(within(row).getByTestId('song-play-through'));

		expect(gotoMock).toHaveBeenCalledWith('/practice');
		expect(consumeSongPlaythrough()).toEqual({
			songName: 'Blue Bossa',
			symbols: ['Cm7', 'Fm7', 'Bb7']
		});
	});

	it('play-over-it writes the song`s own chords, in order, and navigates to /learn', async () => {
		saveSong(song());
		render(SongManager);

		const row = screen.getByTestId('song-row');
		await fireEvent.click(within(row).getByTestId('song-play-over'));

		expect(gotoMock).toHaveBeenCalledWith('/learn');
		expect(consumeCompSongSeed()).toEqual({
			songName: 'Blue Bossa',
			symbols: ['Cm7', 'Fm7', 'Bb7']
		});
	});

	it('keeps repeats intact in the play-through handoff (PLAY-02)', async () => {
		saveSong(song({ chordSymbols: ['Cm7', 'F7', 'Cm7', 'F7'] }));
		render(SongManager);

		const row = screen.getByTestId('song-row');
		await fireEvent.click(within(row).getByTestId('song-play-through'));

		expect(consumeSongPlaythrough()?.symbols).toEqual(['Cm7', 'F7', 'Cm7', 'F7']);
	});

	it('neither action toggles the song active or opens the edit form', async () => {
		saveSong(song());
		render(SongManager);

		const row = screen.getByTestId('song-row');
		await fireEvent.click(within(row).getByTestId('song-play-through'));

		expect(screen.queryByTestId('save-song')).not.toBeInTheDocument();
		expect(within(row).getByTestId('song-toggle')).toHaveAttribute('aria-checked', 'true');
	});
});

// Source: review finding: editing a saved tune (even a rename) must keep its bars and chart marks.
describe('SongManager editing a saved preset tune', () => {
	it('keeps its bars and chart marks through a rename', async () => {
		const autumn = SONG_PRESETS[0];
		saveSong(songFromPreset(autumn));
		render(SongManager);

		await fireEvent.click(screen.getAllByRole('button', { name: /Autumn Leaves/ })[0]);
		await fireEvent.input(screen.getByTestId('name-input'), { target: { value: 'Autumn Leaves (mine)' } });
		await fireEvent.click(screen.getByTestId('save-song'));

		const [saved] = listSongs();
		expect(saved.name).toBe('Autumn Leaves (mine)');
		expect(songBars(saved)).toEqual(autumn.bars);
		expect(saved).toMatchObject({ composer: 'Joseph Kosma', feel: 'swing', tempo: 120, presetId: 'autumn-leaves-gm' });
	});

	it('reads a tune whose chords were edited as one bar per chord, not as stale bars', async () => {
		saveSong(songFromPreset(SONG_PRESETS.find((p) => p.presetId === 'blue-bossa-cm')!));
		render(SongManager);
		await fireEvent.click(screen.getAllByRole('button', { name: /Blue Bossa/ })[0]);
		await fireEvent.click(screen.getAllByRole('button', { name: /remove/i })[0]);
		await fireEvent.click(screen.getByTestId('save-song'));

		const [saved] = listSongs();
		expect(saved.chordSymbols).toHaveLength(15);
		expect(songBars(saved)).toHaveLength(15);
	});
});
