import { render, screen, within, fireEvent, cleanup } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listSongs, saveSong, type Song } from '$lib/practice/songs';
import { SONG_PRESETS, songFromPreset } from '$lib/practice/presets';
import { songBars } from '$lib/practice/songBars';
import { consumeSongPlaythrough } from '$lib/practice/songPlaythrough';
import { consumeCompSongSeed } from '$lib/practice/compSongSeed';
import { standSong } from '$lib/practice/phraseState';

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

const getAllCardsMock = vi.fn();
vi.mock('$lib/srs/deck', () => ({
	getAllCards: (...args: unknown[]) => getAllCardsMock(...args)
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
	getAllCardsMock.mockReset().mockResolvedValue([]);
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

// Source: the approved tune-first plan: Tunes lists tunes with ink counts and puts one on the stand.
describe('Tunes: ink count and the stand', () => {
	it('counts the bars in ink for each tune from the deck', async () => {
		saveSong(song({ chordSymbols: ['Cm7', 'Fm7', 'Bb7', 'Cm7'] }));
		getAllCardsMock.mockResolvedValue([
			{ factId: 'chord-formula:Cm7', masteryDayCount: 99 }
		]);
		render(SongManager);

		expect(await screen.findByTestId('song-ink-count')).toHaveTextContent('2 of 4 bars in ink');
	});

	it('shows no ink count when the deck cannot be read, and keeps the list', async () => {
		saveSong(song());
		getAllCardsMock.mockRejectedValue(new Error('no deck'));
		render(SongManager);

		expect(await screen.findByTestId('song-row')).toBeInTheDocument();
		expect(screen.queryByTestId('song-ink-count')).not.toBeInTheDocument();
	});

	it('puts a tune on the stand and remembers it', async () => {
		saveSong(song({ id: 'a', name: 'Blue Bossa' }));
		saveSong(song({ id: 'b', name: 'Summertime', createdAt: '2026-07-15T00:00:00.000Z' }));
		render(SongManager);

		const second = screen.getAllByTestId('song-row').find((row) => row.textContent?.includes('Summertime'))!;
		const stand = within(second).getByTestId('song-stand');
		expect(stand).toHaveAttribute('aria-pressed', 'false');
		await fireEvent.click(stand);

		expect(stand).toHaveAttribute('aria-pressed', 'true');
		expect(stand).toHaveTextContent('On the stand');
		expect(standSong(listSongs())?.id).toBe('b');
	});
});
