import { describe, expect, it } from 'vitest';
import type { CardRecord } from '$lib/srs/deck';
import { newCard } from '$lib/srs/scheduler';
import { buildPhrase } from './phrase';
import { SONG_PRESETS, songFromPreset } from './presets';
import type { Song } from './songs';

const NOW = new Date('2026-07-15T12:00:00Z');

function known(symbol: string): CardRecord {
	return {
		...newCard(NOW),
		factId: `chord-formula:${symbol}`,
		factKind: 'chord-formula',
		mode: 'formula',
		lastRating: null,
		masteryDayCount: 2
	};
}

const bossa = (): Song => songFromPreset(SONG_PRESETS.find((p) => p.presetId === 'blue-bossa-cm')!);
const autumn = (): Song => songFromPreset(SONG_PRESETS[0]);
const symbols = (items: { symbol?: string }[]): (string | undefined)[] => items.map((i) => i.symbol);

// Source: goal part 3: next phrase in sheet order from the row of the first pencil bar after the last phrase.
describe('buildPhrase', () => {
	it('defaults to the 4 bars of one row, the round_bars the plan card was approved with', () => {
		const phrase = buildPhrase({ song: bossa(), cards: [], now: NOW });
		expect([phrase.startBar, phrase.endBar]).toEqual([0, 4]);
		expect(symbols(phrase.items)).toEqual(['Cm7', 'Fm7']);
	});

	it('starts at the top of a fresh tune and asks 8 bars in sheet order as see-play items, merging adjacent repeats', () => {
		const phrase = buildPhrase({ song: bossa(), cards: [], roundBars: 8, now: NOW });
		expect([phrase.startBar, phrase.endBar]).toEqual([0, 8]);
		// Cm7 Cm7 | Fm7 Fm7 | Dm7b5 | G7 | Cm7 Cm7 -> repeats merge
		expect(symbols(phrase.items)).toEqual(['Cm7', 'Fm7', 'Dm7b5', 'G7', 'Cm7']);
		expect(phrase.items.every((i) => i.mode === 'see-play' && i.family === 'play-it')).toBe(true);
		expect(phrase.introducedFactIds).toEqual([
			'chord-formula:Cm7',
			'chord-formula:Fm7',
			'chord-formula:Dm7b5',
			'chord-formula:G7'
		]);
	});

	it('starts at the row holding the first pencil bar, not at the first bar', () => {
		const cards = ['Cm7', 'Fm7', 'Dm7b5', 'G7'].map(known).concat(known('Ebm7'));
		// bars 0-7 are ink; bar 8 (Ebm7) is ink too, bar 9 (Ab7) is the first pencil bar -> row 8
		const phrase = buildPhrase({ song: bossa(), cards, roundBars: 8, now: NOW });
		expect(phrase.startBar).toBe(8);
		expect(phrase.endBar).toBe(16);
	});

	it('starts after the last phrase played and wraps to the top at the end of the tune', () => {
		const next = buildPhrase({ song: bossa(), cards: [], afterBar: 8, roundBars: 8, now: NOW });
		expect([next.startBar, next.endBar]).toEqual([8, 16]);
		const wrapped = buildPhrase({ song: bossa(), cards: [], afterBar: 16, now: NOW });
		expect(wrapped.startBar).toBe(0);
	});

	it('honours the round_bars length and cuts at the end of the tune', () => {
		expect(buildPhrase({ song: autumn(), cards: [], roundBars: 2, now: NOW }).endBar).toBe(2);
		const last = buildPhrase({ song: bossa(), cards: [], afterBar: 12, roundBars: 8, now: NOW });
		expect([last.startBar, last.endBar]).toEqual([12, 16]);
	});

	it('is empty when every bar is in ink', () => {
		const cards = ['Cm7', 'Fm7', 'Dm7b5', 'G7', 'Ebm7', 'Ab7', 'Dbmaj7'].map(known);
		expect(buildPhrase({ song: bossa(), cards, now: NOW }).items).toEqual([]);
	});

	it('uses the deck card for a chord it already has and counts only unseen chords as introduced', () => {
		const existing: CardRecord = { ...known('Cm7'), mode: 'see-play', reps: 7 };
		const phrase = buildPhrase({ song: bossa(), cards: [existing], roundBars: 8, now: NOW });
		expect(phrase.items[0].card).toBe(existing);
		expect(phrase.introducedFactIds).not.toContain('chord-formula:Cm7');
	});

	it('shares one card between a chord asked twice in the span and gives each question its own id', () => {
		const phrase = buildPhrase({ song: bossa(), cards: [], roundBars: 8, now: NOW });
		const cm7 = phrase.items.filter((i) => i.symbol === 'Cm7');
		expect(cm7).toHaveLength(2);
		expect(cm7[0].card).toBe(cm7[1].card);
		expect(new Set(phrase.items.map((i) => i.id)).size).toBe(phrase.items.length);
	});

	it('merges the two chords of a two-chord bar only when they differ, and skips unresolvable symbols', () => {
		const song: Song = {
			id: 's',
			name: 'Custom',
			chordSymbols: ['C', 'C', 'Cadd9', 'G7'],
			bars: [['C', 'C'], ['Cadd9'], ['G7']],
			createdAt: NOW.toISOString(),
			source: 'custom',
			active: true
		};
		const phrase = buildPhrase({ song, cards: [], now: NOW });
		expect(symbols(phrase.items)).toEqual(['C', 'G7']);
		expect(phrase.skipped).toBe(1);
	});

	it('reads a song saved without bars as one bar per symbol', () => {
		const song: Song = {
			id: 's',
			name: 'Old',
			chordSymbols: ['C', 'F', 'G7', 'C', 'Am', 'Dm7'],
			createdAt: NOW.toISOString(),
			source: 'custom',
			active: true
		};
		const phrase = buildPhrase({ song, cards: [], roundBars: 4, now: NOW });
		expect(symbols(phrase.items)).toEqual(['C', 'F', 'G7', 'C']);
	});

	// Source: review finding: a phrase keeps the deck's intake, so it ends before the first new chord past the allowance.
	it('ends before the first new chord past the intake allowance, and is empty when none fits', () => {
		const limited = buildPhrase({ song: bossa(), cards: [], roundBars: 8, maxNewChords: 2, now: NOW });
		expect(symbols(limited.items)).toEqual(['Cm7', 'Fm7']);
		// Dm7b5 is the third new chord, in bar 4: the next phrase picks the tune up from there.
		expect(limited.endBar).toBe(4);
		expect(buildPhrase({ song: bossa(), cards: [], maxNewChords: 0, now: NOW }).items).toEqual([]);
	});

	it('asks chords the deck already holds past a spent allowance and lets chords already introduced today through free', () => {
		// Cards the deck holds but has not mastered: pencil bars that cost no intake.
		const cards = ['Cm7', 'Fm7'].map((symbol) => ({ ...known(symbol), masteryDayCount: 0 }));
		const knownOnly = buildPhrase({ song: bossa(), cards, roundBars: 8, maxNewChords: 0, now: NOW });
		expect(symbols(knownOnly.items)).toEqual(['Cm7', 'Fm7']);
		const free = buildPhrase({
			song: bossa(),
			cards: [],
			roundBars: 8,
			maxNewChords: 0,
			freeFactIds: new Set(['chord-formula:Cm7', 'chord-formula:Fm7']),
			now: NOW
		});
		expect(symbols(free.items)).toEqual(['Cm7', 'Fm7']);
	});

	it('ends before the first question past the question cap', () => {
		const phrase = buildPhrase({ song: bossa(), cards: [], roundBars: 8, maxQuestions: 3, now: NOW });
		expect(symbols(phrase.items)).toEqual(['Cm7', 'Fm7', 'Dm7b5']);
		// G7 is the fourth question, in bar 5: the next phrase picks the tune up from there.
		expect(phrase.endBar).toBe(5);
	});
});
