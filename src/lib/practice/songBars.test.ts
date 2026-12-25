import { describe, expect, it } from 'vitest';
import { SONG_PRESETS } from './presets';
import { BARS_PER_ROW, barRows, barsFromSymbols, rowStart, songBars } from './songBars';

// Source: goal part 1 of the tune-first plan (bars, rows of four, old songs read one bar per symbol).
describe('songBars', () => {
	it('reads each stored symbol of a song saved before bars as one bar', () => {
		expect(songBars({ chordSymbols: ['Cm7', 'F7', 'Bbmaj7'] })).toEqual([['Cm7'], ['F7'], ['Bbmaj7']]);
	});

	it('uses stored bars that flatten to the chord list', () => {
		const bars = [['Gm7', 'C7'], ['Fmaj7']];
		expect(songBars({ chordSymbols: ['Gm7', 'C7', 'Fmaj7'], bars })).toEqual(bars);
	});

	it('falls back to one bar per symbol when stored bars no longer match the chord list', () => {
		expect(songBars({ chordSymbols: ['Gm7', 'Fmaj7'], bars: [['Gm7', 'C7'], ['Fmaj7']] })).toEqual([
			['Gm7'],
			['Fmaj7']
		]);
	});

	it('falls back when a bar holds three chords or none, or storage is not bars at all', () => {
		const symbols = ['C', 'F', 'G'];
		expect(songBars({ chordSymbols: symbols, bars: [['C', 'F', 'G']] })).toEqual(barsFromSymbols(symbols));
		expect(songBars({ chordSymbols: symbols, bars: [['C'], [], ['F', 'G']] })).toEqual(barsFromSymbols(symbols));
		expect(songBars({ chordSymbols: symbols, bars: 'nope' })).toEqual(barsFromSymbols(symbols));
	});

	it('cuts bars into rows of four, the last row short', () => {
		const rows = barRows(barsFromSymbols(['C', 'D', 'E', 'F', 'G', 'A']));
		expect(BARS_PER_ROW).toBe(4);
		expect(rows.map((row) => row.length)).toEqual([4, 2]);
	});

	it('finds the start of the row holding a bar', () => {
		expect([0, 3, 4, 7, 9].map(rowStart)).toEqual([0, 0, 4, 4, 8]);
	});
});

describe('preset bars', () => {
	const preset = (id: string) => SONG_PRESETS.find((p) => p.presetId === id)!;

	// The chord counts are the presets' lengths before bars existed, so a saved copy or a play-through still holds the same chords.
	it('every preset keeps the chords it had before bars, one or two to a bar', () => {
		expect(SONG_PRESETS.map((p) => [p.presetId, p.chordSymbols.length])).toEqual([
			['autumn-leaves-gm', 35],
			['autumn-leaves-em', 35],
			['blue-bossa-cm', 16],
			['take-the-a-train-c', 32],
			['summertime-am', 21],
			['all-of-me-c', 33],
			['fly-me-to-the-moon-c', 37]
		]);
		expect(SONG_PRESETS[2].chordSymbols.slice(0, 6)).toEqual(['Cm7', 'Cm7', 'Fm7', 'Fm7', 'Dm7b5', 'G7']);
		for (const p of SONG_PRESETS) {
			expect(p.bars.every((bar) => bar.length >= 1 && bar.length <= 2)).toBe(true);
		}
	});

	it('Autumn Leaves is 32 bars with three two-chord bars', () => {
		for (const id of ['autumn-leaves-gm', 'autumn-leaves-em']) {
			expect(preset(id).bars).toHaveLength(32);
			expect(preset(id).bars.filter((bar) => bar.length === 2)).toHaveLength(3);
		}
		expect(preset('autumn-leaves-gm').bars.slice(26, 29)).toEqual([['Gm7', 'C7'], ['Fm7', 'Bb7'], ['Ebmaj7']]);
	});

	it('bar counts of the standards are their form lengths', () => {
		expect(SONG_PRESETS.map((p) => [p.presetId, p.bars.length])).toEqual([
			['autumn-leaves-gm', 32],
			['autumn-leaves-em', 32],
			['blue-bossa-cm', 16],
			['take-the-a-train-c', 32],
			['summertime-am', 16],
			['all-of-me-c', 32],
			['fly-me-to-the-moon-c', 32]
		]);
	});

	it('every preset carries style, composer, feel, tempo and section letters starting at bar 0', () => {
		for (const p of SONG_PRESETS) {
			expect(p.style && p.composer && p.feel && p.tempo).toBeTruthy();
			expect(p.sections?.[0]).toMatchObject({ bar: 0 });
			expect(p.sections!.every((s) => s.bar < p.bars.length && /^[A-Z]$/.test(s.letter))).toBe(true);
		}
		expect(preset('take-the-a-train-c').sections!.map((s) => s.letter).join('')).toBe('AABA');
	});
});

describe('a preset copied into a song', () => {
	it('keeps its bars and chart marks, so the saved song reads them back', async () => {
		const { songFromPreset } = await import('./presets');
		const song = songFromPreset(SONG_PRESETS[0]);
		expect(songBars(song)).toEqual(SONG_PRESETS[0].bars);
		expect(song).toMatchObject({ composer: 'Joseph Kosma', feel: 'swing', tempo: 120 });
	});
});
