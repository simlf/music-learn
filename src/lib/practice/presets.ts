/**
 * The preset shelf: 7 beginner jazz standards verified against published
 * lead sheets in R5 (.planning/spikes/research/R5-songs.md). Each preset
 * carries the FULL ordered progression, one symbol per chord change, so
 * duplicates keep their drill weight and the order can feed a future
 * play-through mode.
 *
 * Every symbol stays inside the engine's proven 12-root x 8-quality matrix.
 * Chart decorations were simplified per R5 (Gm6 saved as Gm, D7b9 as D7,
 * C6 as C, G7/F as G7, and so on); each preset's note names its own
 * simplifications so the card copy invites editing rather than implying
 * authority. Chord progressions are uncopyrightable facts; no melodies or
 * lyrics appear anywhere in this module.
 *
 * Presets are code constants, NEVER persisted directly: adding one copies
 * it into a user-owned Song via songFromPreset, so the copy stays editable
 * and preset upgrades never require a data migration.
 */

import type { Song } from './songs';
import type { Bar, ChartMarks } from './songBars';

export interface SongPreset extends ChartMarks {
	/** Stable slug, e.g. 'autumn-leaves-gm'. Stored on the copied Song as provenance. */
	presetId: string;
	/** Card title, e.g. "Autumn Leaves (G minor)". */
	name: string;
	/**
	 * The chart bar by bar, set by hand: one chord per bar, or two where the
	 * chart changes chord mid-bar. Four bars make a chart row.
	 */
	bars: readonly Bar[];
	/** Full ordered progression, validated ASCII symbols (the form spellChord echoes); always the bars flattened. */
	chordSymbols: readonly string[];
	/** Card sub-line: key context plus the simplifications applied. */
	note: string;
}

/** Builds a preset whose flat chord list is its bars flattened, so the two can never drift apart. */
function preset(definition: Omit<SongPreset, 'chordSymbols'>): SongPreset {
	return { ...definition, chordSymbols: definition.bars.flat() };
}

/*
 * Bars are written one bar per entry. Composers and tempos are the tunes' own
 * published attributions and customary tempos, not data from the app.
 *
 * Autumn Leaves, 32-bar AABC. Two symbols in one entry = two changes in that
 * bar; the C section's Gm7 C7, Fm7 Bb7 and Am7b5 D7 are the three.
 */
const AUTUMN_LEAVES_GM_A: Bar[] = [
	['Cm7'], ['F7'], ['Bbmaj7'], ['Ebmaj7'], ['Am7b5'], ['D7'], ['Gm'], ['Gm']
];
const AUTUMN_LEAVES_EM_A: Bar[] = [
	['Am7'], ['D7'], ['Gmaj7'], ['Cmaj7'], ['F#m7b5'], ['B7'], ['Em'], ['Em']
];

export const SONG_PRESETS: readonly SongPreset[] = [
	preset({
		presetId: 'autumn-leaves-gm',
		name: 'Autumn Leaves (G minor)',
		style: 'Medium swing',
		composer: 'Joseph Kosma',
		feel: 'swing',
		tempo: 120,
		sections: [
			{ letter: 'A', bar: 0 },
			{ letter: 'A', bar: 8 },
			{ letter: 'B', bar: 16 },
			{ letter: 'C', bar: 24 }
		],
		bars: [
			...AUTUMN_LEAVES_GM_A,
			...AUTUMN_LEAVES_GM_A,
			// B
			['Am7b5'], ['D7'], ['Gm'], ['Gm'], ['Cm7'], ['F7'], ['Bbmaj7'], ['Ebmaj7'],
			// C, with the famous descending passing bars
			['Am7b5'], ['D7'], ['Gm7', 'C7'], ['Fm7', 'Bb7'], ['Ebmaj7'], ['Am7b5', 'D7'], ['Gm'], ['Gm']
		],
		note: 'Real Book key. Tonic saved as Gm, D7b9 as D7. Edit to match your chart.'
	}),
	preset({
		presetId: 'autumn-leaves-em',
		name: 'Autumn Leaves (E minor)',
		style: 'Medium swing',
		composer: 'Joseph Kosma',
		feel: 'swing',
		tempo: 120,
		sections: [
			{ letter: 'A', bar: 0 },
			{ letter: 'A', bar: 8 },
			{ letter: 'B', bar: 16 },
			{ letter: 'C', bar: 24 }
		],
		bars: [
			...AUTUMN_LEAVES_EM_A,
			...AUTUMN_LEAVES_EM_A,
			// B
			['F#m7b5'], ['B7'], ['Em'], ['Em'], ['Am7'], ['D7'], ['Gmaj7'], ['Cmaj7'],
			// C
			['F#m7b5'], ['B7'], ['Em7', 'A7'], ['Dm7', 'G7'], ['Cmaj7'], ['F#m7b5', 'B7'], ['Em'], ['Em']
		],
		note: 'Common combo key, a minor third up. Tonic saved as Em, B7b9 as B7.'
	}),
	preset({
		presetId: 'blue-bossa-cm',
		name: 'Blue Bossa',
		style: 'Bossa nova',
		composer: 'Kenny Dorham',
		feel: 'bossa',
		tempo: 140,
		sections: [
			{ letter: 'A', bar: 0 },
			{ letter: 'B', bar: 8 }
		],
		bars: [
			['Cm7'], ['Cm7'], ['Fm7'], ['Fm7'], ['Dm7b5'], ['G7'], ['Cm7'], ['Cm7'],
			['Ebm7'], ['Ab7'], ['Dbmaj7'], ['Dbmaj7'], ['Dm7b5'], ['G7'], ['Cm7'], ['Cm7']
		],
		note: 'C minor, 16 bars, nothing simplified. A fine first song, mon ami.'
	}),
	preset({
		presetId: 'take-the-a-train-c',
		name: 'Take the A Train',
		style: 'Up swing',
		composer: 'Billy Strayhorn',
		feel: 'swing',
		tempo: 180,
		sections: [
			{ letter: 'A', bar: 0 },
			{ letter: 'A', bar: 8 },
			{ letter: 'B', bar: 16 },
			{ letter: 'A', bar: 24 }
		],
		bars: [
			// A
			['C'], ['C'], ['D7'], ['D7'], ['Dm7'], ['G7'], ['C'], ['C'],
			// A
			['C'], ['C'], ['D7'], ['D7'], ['Dm7'], ['G7'], ['C'], ['C'],
			// B
			['Fmaj7'], ['Fmaj7'], ['Fmaj7'], ['Fmaj7'], ['D7'], ['D7'], ['Dm7'], ['G7'],
			// A
			['C'], ['C'], ['D7'], ['D7'], ['Dm7'], ['G7'], ['C'], ['C']
		],
		note: 'C major, AABA. Simplified: C6 saved as C, D7#11 as D7.'
	}),
	preset({
		presetId: 'summertime-am',
		name: 'Summertime',
		style: 'Ballad',
		composer: 'George Gershwin',
		feel: 'ballad',
		tempo: 66,
		sections: [
			{ letter: 'A', bar: 0 },
			{ letter: 'B', bar: 8 }
		],
		bars: [
			['Am7'], ['Bm7b5', 'E7'], ['Am7'], ['A7'], ['Dm7'], ['F7'], ['Bm7b5', 'E7'], ['Am7'],
			['Am7'], ['Bm7b5', 'E7'], ['Am7'], ['D7', 'G7'], ['Cmaj7'], ['Am7'], ['Am7'], ['Bm7b5', 'E7']
		],
		note: 'A minor, 16 bars. Simplified: E7b13 saved as E7, A7b9 as A7.'
	}),
	preset({
		presetId: 'all-of-me-c',
		name: 'All of Me',
		style: 'Medium swing',
		composer: 'Gerald Marks and Seymour Simons',
		feel: 'swing',
		tempo: 150,
		sections: [
			{ letter: 'A', bar: 0 },
			{ letter: 'B', bar: 8 },
			{ letter: 'A', bar: 16 },
			{ letter: 'C', bar: 24 }
		],
		bars: [
			// Bars 1-16
			['C'], ['C'], ['E7'], ['E7'], ['A7'], ['A7'], ['Dm7'], ['Dm7'],
			['E7'], ['E7'], ['Am7'], ['Am7'], ['D7'], ['D7'], ['Dm7'], ['G7'],
			// Bars 17-24 repeat bars 1-8
			['C'], ['C'], ['E7'], ['E7'], ['A7'], ['A7'], ['Dm7'], ['Dm7'],
			// Bars 25-32
			['F'], ['Fm'], ['C', 'Em7'], ['A7'], ['Dm7'], ['G7'], ['C'], ['C']
		],
		note: 'C major, ABAC. Simplified: F6 saved as F, Fm6 as Fm, C6 as C.'
	}),
	preset({
		presetId: 'fly-me-to-the-moon-c',
		name: 'Fly Me to the Moon',
		style: 'Medium swing',
		composer: 'Bart Howard',
		feel: 'swing',
		tempo: 120,
		sections: [
			{ letter: 'A', bar: 0 },
			{ letter: 'B', bar: 8 },
			{ letter: 'A', bar: 16 },
			{ letter: 'C', bar: 24 }
		],
		bars: [
			// Bars 1-8
			['Am7'], ['Dm7'], ['G7'], ['Cmaj7'], ['Fmaj7'], ['Bm7b5'], ['E7'], ['Am7', 'A7'],
			// Bars 9-16
			['Dm7'], ['G7'], ['Cmaj7'], ['Am7'], ['Dm7'], ['G7'], ['Fdim7', 'Cmaj7'], ['Bm7', 'E7'],
			// Bars 17-24 repeat bars 1-8
			['Am7'], ['Dm7'], ['G7'], ['Cmaj7'], ['Fmaj7'], ['Bm7b5'], ['E7'], ['Am7', 'A7'],
			// Bars 25-32
			['Dm7'], ['G7'], ['Em7b5'], ['A7'], ['Dm7'], ['G7'], ['C'], ['Bm7', 'E7']
		],
		note: 'In C, orbiting A minor. Extensions like G9 and E7b9 saved as G7 and E7.'
	})
];

/**
 * Copies a preset into a fresh, user-owned Song: new id, created now,
 * active immediately (tapping a preset means "I want to practice this"),
 * with the presetId kept as provenance, not protection. The copy is fully
 * editable; the shelf constant above is never mutated.
 */
export function songFromPreset(preset: SongPreset): Song {
	return {
		id: crypto.randomUUID(),
		name: preset.name,
		chordSymbols: [...preset.chordSymbols],
		bars: preset.bars.map((bar) => [...bar]),
		style: preset.style,
		composer: preset.composer,
		feel: preset.feel,
		tempo: preset.tempo,
		sections: preset.sections?.map((section) => ({ ...section })),
		createdAt: new Date().toISOString(),
		source: 'preset',
		active: true,
		presetId: preset.presetId
	};
}
