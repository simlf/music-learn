import { render, screen, fireEvent, within, waitFor, cleanup } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCard } from '$lib/srs/scheduler';
import type { CardRecord } from '$lib/srs/deck';
import { SONG_PRESETS, songFromPreset } from '$lib/practice/presets';
import { listSongs, saveSong } from '$lib/practice/songs';

/**
 * Today, the front door (goal of part today-front-door): the tune on the
 * stand as a chart in ink and pencil, one primary button that plays the next
 * phrase, rows for homework and the game; a first run that asks placement then
 * offers the preset shelf; a tune fully in ink that offers the whole tune and
 * the next tune.
 */

const getAllCardsMock = vi.fn();
const getDueCardsMock = vi.fn();
vi.mock('$lib/srs/deck', () => ({
	getAllCards: (...args: unknown[]) => getAllCardsMock(...args),
	getDueCards: (...args: unknown[]) => getDueCardsMock(...args),
	introduceNewCards: vi.fn(),
	recordGrade: vi.fn()
}));

vi.mock('$lib/srs/introBudget', () => ({
	remainingIntroBudget: () => 10,
	consumeIntroBudget: vi.fn(),
	trickleSpentToday: () => false,
	consumeTrickle: vi.fn()
}));

const gotoMock = vi.fn();
vi.mock('$app/navigation', () => ({ goto: (...args: unknown[]) => gotoMock(...args) }));

vi.mock('$lib/audio/audio', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/audio/audio')>()),
	playChord: vi.fn(),
	playNote: vi.fn(),
	ensureAudioReady: async () => {}
}));

const NOW = new Date('2026-09-05T12:00:00Z');

/** A chord card as the deck holds it once the chord has been right on two separate days. */
function knownChord(symbol: string): CardRecord {
	return {
		...newCard(NOW),
		factId: `chord-formula:${symbol}`,
		factKind: 'chord-formula',
		mode: 'see-play',
		lastRating: null,
		masteryDayCount: 2
	};
}

function dueInterval(short: string): CardRecord {
	return {
		...newCard(NOW),
		factId: `interval-size:${short}`,
		factKind: 'interval-size',
		mode: 'formula',
		due: new Date(NOW.getTime() - 60_000),
		lastRating: null,
		masteryDayCount: 0
	};
}

const BOSSA_CHORDS = ['Cm7', 'Fm7', 'Dm7b5', 'G7', 'Ebm7', 'Ab7', 'Dbmaj7'];

function savePreset(presetId: string): string {
	const song = songFromPreset(SONG_PRESETS.find((p) => p.presetId === presetId)!);
	saveSong(song);
	return song.id;
}

const { default: TodayPage } = await import('./+page.svelte');

beforeEach(() => {
	localStorage.clear();
	localStorage.setItem('music-learn:level', JSON.stringify({ currentTier: 3, unlockedTiers: [1, 2, 3], startTier: 3 }));
	getAllCardsMock.mockReset().mockResolvedValue([dueInterval('m2')]);
	getDueCardsMock.mockReset().mockResolvedValue([]);
	gotoMock.mockReset();
});

afterEach(() => {
	cleanup();
	localStorage.clear();
});

describe('the tune on the stand', () => {
	it('shows title, bars in ink, style mark, composer, the chart four bars a row and boxed section letters', async () => {
		savePreset('blue-bossa-cm');
		render(TodayPage);

		expect(await screen.findByTestId('today-title')).toHaveTextContent('Blue Bossa');
		expect(screen.getByTestId('today-ink-count')).toHaveTextContent('0 of 16 bars in ink');
		expect(screen.getByTestId('today-marks')).toHaveTextContent('Bossa nova · Kenny Dorham');
		expect(screen.getAllByTestId('chart-bar')).toHaveLength(16);
		expect(screen.getAllByTestId('chart-section').map((el) => el.textContent?.trim())).toEqual(['A', 'B']);
		// The chart is cut into rows of four bars.
		const rows = screen.getByTestId('tune-chart').querySelectorAll('.row');
		expect([...rows].map((row) => row.children.length)).toEqual([4, 4, 4, 4]);
	});

	it('marks a bar in ink only when its chord is known, and today\'s four bars with one Play button naming them', async () => {
		savePreset('blue-bossa-cm');
		getAllCardsMock.mockResolvedValue([knownChord('Cm7'), knownChord('Fm7')]);
		getDueCardsMock.mockResolvedValue([dueInterval('m2'), dueInterval('M2'), dueInterval('m3')]);
		render(TodayPage);
		await screen.findByTestId('today-title');

		// Cm7 sits in bars 1, 2, 7, 8, 15 and 16 (1-based) and Fm7 in bars 3 and 4: eight bars in ink.
		expect(screen.getByTestId('today-ink-count')).toHaveTextContent('8 of 16 bars in ink');
		const inkBars = screen.getAllByTestId('chart-bar').filter((el) => el.dataset.ink === 'ink');
		expect(inkBars.map((el) => Number(el.dataset.bar))).toEqual([0, 1, 2, 3, 6, 7, 14, 15]);

		// The next phrase starts at the row holding the first pencil bar (bar 5) and covers four bars.
		const play = screen.getByTestId('today-play');
		expect(play).toHaveTextContent('Play bars 5 to 8');
		expect(play.getAttribute('href')).toBe('/practice?go=1');
		expect(screen.getAllByTestId('chart-bar').filter((el) => el.dataset.today !== undefined).map((el) => Number(el.dataset.bar))).toEqual([4, 5, 6, 7]);
		// Bars 5 to 8 ask Dm7b5, G7 and Cm7 (bars 7 and 8 share it): 3 chords. The rest of the
		// 12-question day is 9, and 3 due cards plus the day's 10 new-chord intake can fill it.
		expect(screen.getByTestId('today-then')).toHaveTextContent('3 chords, then up to 9 reviews');
	});

	it('offers a primary button, then rows for the teacher\'s homework and today\'s game', async () => {
		savePreset('blue-bossa-cm');
		render(TodayPage);
		await screen.findByTestId('today-title');
		expect(screen.getAllByTestId('today-play')).toHaveLength(1);
		expect(screen.getByTestId('today-homework')).toHaveAttribute('href', '/homework');
		expect(screen.getByTestId('today-game-row')).toBeInTheDocument();
	});

	it('plays today\'s game in place and comes back to Today', async () => {
		savePreset('blue-bossa-cm');
		render(TodayPage);
		await fireEvent.click(await screen.findByTestId('today-game-row'));
		expect(screen.getByTestId('today-game')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Back to Today' }));
		expect(await screen.findByTestId('today-title')).toBeInTheDocument();
	});

	it('names the stand tune from the stored choice, not the first song', async () => {
		savePreset('blue-bossa-cm');
		const other = savePreset('summertime-am');
		localStorage.setItem('music-learn:stand', JSON.stringify(other));
		render(TodayPage);
		expect(await screen.findByTestId('today-title')).toHaveTextContent('Summertime');
	});

	it('sends a spent day to an extra round and says so', async () => {
		savePreset('blue-bossa-cm');
		// 12 answered today: the day's target is met.
		const day = new Date();
		const local = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
		localStorage.setItem(
			'music-learn:daily-session',
			JSON.stringify({ today: { date: local, answered: 12, correct: 12, streak: 12, bestStreak: 12, missed: [], done: true } })
		);
		render(TodayPage);
		await screen.findByTestId('today-title');
		expect(screen.getByTestId('today-play').getAttribute('href')).toBe('/practice?go=extra');
		expect(screen.getByTestId('today-extra')).toBeInTheDocument();
	});
});

describe('the tier unlock moment', () => {
	// Carried over from the pre-start card's path tests: one celebration per newly opened tier.
	it('shows one note when a new tier has opened, then never again', async () => {
		savePreset('blue-bossa-cm');
		localStorage.setItem('music-learn:tier-seen', '2');
		const first = render(TodayPage);
		expect(await screen.findByTestId('today-unlocked')).toHaveTextContent('New tier open: The big three sevenths.');
		first.unmount();

		render(TodayPage);
		await screen.findByTestId('today-title');
		expect(screen.queryByTestId('today-unlocked')).toBeNull();
	});
});

describe('a tune fully in ink', () => {
	beforeEach(() => {
		getAllCardsMock.mockResolvedValue(BOSSA_CHORDS.map(knownChord));
	});

	it('offers the whole tune and the next tune instead of a phrase', async () => {
		savePreset('blue-bossa-cm');
		savePreset('summertime-am');
		render(TodayPage);
		await screen.findByTestId('today-complete');
		expect(screen.queryByTestId('today-play')).not.toBeInTheDocument();

		await fireEvent.click(screen.getByTestId('today-whole'));
		const seed = JSON.parse(localStorage.getItem('music-learn:song-playthrough') ?? 'null');
		expect(seed.songName).toBe('Blue Bossa');
		expect(seed.symbols).toHaveLength(16);
		expect(gotoMock).toHaveBeenCalledWith('/practice');

		await fireEvent.click(screen.getByTestId('today-next'));
		await waitFor(() => expect(screen.getByTestId('today-title')).toHaveTextContent('Summertime'));
	});

	it('points to Tunes when it is the only tune saved', async () => {
		savePreset('blue-bossa-cm');
		render(TodayPage);
		const next = await screen.findByTestId('today-next');
		expect(next).toHaveAttribute('href', '/tunes');
	});
});

describe('a first run', () => {
	beforeEach(() => {
		localStorage.clear();
		getAllCardsMock.mockResolvedValue([]);
	});

	it('asks placement, then lists the shelf with chords at the level, closest first, and reaches the chart in one tap', async () => {
		render(TodayPage);
		await fireEvent.click(await screen.findByTestId('practice-placement-triads'));

		const tunes = await screen.findAllByTestId('today-shelf-tune');
		expect(tunes.map((el) => el.querySelector('.shelf-name')?.textContent)).toEqual([
			'All of Me',
			'Take the A Train',
			'Autumn Leaves (G minor)',
			'Autumn Leaves (E minor)',
			'Summertime',
			'Blue Bossa',
			'Fly Me to the Moon'
		]);
		// Placement "triads" starts at tier 3: Blue Bossa has 7 distinct chords and only Dm7b5 (tier 4) is above it.
		expect(within(tunes[5]).getByTestId('today-shelf-fit')).toHaveTextContent('6 of 7 chords at your level');

		await fireEvent.click(tunes[5]);
		expect(await screen.findByTestId('today-title')).toHaveTextContent('Blue Bossa');
		expect(listSongs().map((song) => song.presetId)).toEqual(['blue-bossa-cm']);
		expect(screen.getByTestId('today-play')).toHaveTextContent('Play bars 1 to 4');
	});

	it('goes straight to the shelf when placement was already answered', async () => {
		localStorage.setItem('music-learn:level', JSON.stringify({ currentTier: 1, unlockedTiers: [1], startTier: 1 }));
		render(TodayPage);
		const tunes = await screen.findAllByTestId('today-shelf-tune');
		// Tier 1 is the white-key major and minor triads: of All of Me's ten chords only C, F and Fm qualify.
		expect(within(tunes[0]).getByTestId('today-shelf-fit')).toHaveTextContent('3 of 10 chords at your level');
	});
});
