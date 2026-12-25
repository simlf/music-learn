import { describe, expect, it } from 'vitest';
import type { CardRecord, Mode } from '$lib/srs/deck';
import { newCard } from '$lib/srs/scheduler';
import { MASTERY_DAY_COUNT } from './levelState';
import { inkForBars } from './ink';
import { songBars } from './songBars';
import { SONG_PRESETS } from './presets';

const NOW = new Date('2026-07-15T12:00:00Z');

function card(symbol: string, masteryDayCount: number, mode: Mode = 'formula'): CardRecord {
	return {
		...newCard(NOW),
		factId: `chord-formula:${symbol}`,
		factKind: 'chord-formula',
		mode,
		lastRating: null,
		masteryDayCount
	};
}

// Source: goal part 2: ink = every chord of the bar known, known = the tier climb's mastery.
describe('inkForBars', () => {
	it('is pencil everywhere with no cards', () => {
		expect(inkForBars([['Cm7'], ['F7']], [])).toEqual(['pencil', 'pencil']);
	});

	it('inks a bar once its chord reached the mastery day count, in any mode', () => {
		const cards = [card('Cm7', MASTERY_DAY_COUNT, 'see-play'), card('F7', MASTERY_DAY_COUNT - 1)];
		expect(inkForBars([['Cm7'], ['F7']], cards)).toEqual(['ink', 'pencil']);
	});

	it('keeps a two-chord bar in pencil until both chords are known', () => {
		const bars = [['Gm7', 'C7']];
		expect(inkForBars(bars, [card('Gm7', 2)])).toEqual(['pencil']);
		expect(inkForBars(bars, [card('Gm7', 2), card('C7', 2)])).toEqual(['ink']);
	});

	it('inks the same chord in every tune', () => {
		const autumn = songBars(SONG_PRESETS[0]);
		const bossa = songBars(SONG_PRESETS.find((p) => p.presetId === 'blue-bossa-cm')!);
		const cards = [card('Cm7', 2)];
		expect(inkForBars(autumn, cards)[0]).toBe('ink');
		expect(inkForBars(bossa, cards)[0]).toBe('ink');
		expect(inkForBars(bossa, cards)[2]).toBe('pencil');
	});

	it('leaves a bar of an unresolvable chord in pencil', () => {
		expect(inkForBars([['Cadd9']], [card('Cadd9', 5)])).toEqual(['pencil']);
	});
});
