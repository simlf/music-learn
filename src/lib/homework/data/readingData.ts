import type { Clef } from '../notation';

/**
 * Handpicked, hand-transcribed note-reading exercises from Georges Dandelot,
 * "Manuel pratique pour l'etude des cles de Sol, Fa et Ut" (Editions Max
 * Eschig, 1928). Only the pitches are kept as data; the scan itself is not
 * shipped (the book is still under copyright in most places).
 *
 * `page` is the PDF page index (the physical page in a PDF preview), not the
 * printed page number (printed = PDF index - 2 for this scan).
 *
 * DATA FORMAT (the contract an automatic extractor can fill later):
 *  - `staves`: one string per printed system, notes separated by spaces, in
 *    reading order. A "|" between notes starts a new group (extra spacing).
 *  - note token: letter A-G, optional accidental (# or b), octave digit
 *    (scientific pitch, C4 = middle C), then a duration letter (w, h, q).
 *  - `clef`: treble or bass for a single staff. `grand` is a grand staff
 *    (treble over bass) where every token carries the staff it sits on:
 *    "t:C5q" or "b:A3q". Grand exercises are hybrid reading: notes from
 *    several scales and both hands in one line, with no key signature, so no
 *    accidentals appear. Their durations are not transcribed (all "q"): the
 *    drill is about reading the pitch, not the rhythm.
 */
export interface ReadingExercise {
	book: 'manuel-pratique';
	page: number;
	number: number;
	clef: Clef | 'grand';
	/** Short English description shown above the staff. */
	hint: string;
	staves: string[];
}

const h = (notes: string) =>
	notes
		.trim()
		.split(/\s+/)
		.map((n) => `${n}h`)
		.join(' ');
const q = (notes: string) =>
	notes
		.trim()
		.split(/\s+/)
		.map((n) => `${n}q`)
		.join(' ');
/** Grand-staff line: "b:A3 t:C5 | ..." with every note given the quarter-note value. */
const g = (notes: string) =>
	notes
		.trim()
		.split(/\s+/)
		.map((n) => (n === '|' ? n : `${n}q`))
		.join(' ');

export const READING_EXERCISES: ReadingExercise[] = [
	{
		book: 'manuel-pratique',
		page: 7,
		number: 1,
		clef: 'treble',
		hint: 'Landmark notes only: C4, G4, C5, G5, in half notes.',
		staves: [
			h('G4 C5 C4 G4 G5 C5 G4 G5 C4 C5 G4 C4 G5 G4'),
			h('C5 C4 G4 G5 C5 G4 C4 G4 C5 G5 C5 C4 G4 G5 C5')
		]
	},
	{
		book: 'manuel-pratique',
		page: 7,
		number: 2,
		clef: 'treble',
		hint: 'The same four landmark notes, in quarter notes.',
		staves: [
			q('C4 G4 C4 C5 C4 G5 G4 G5 C5 C4 C5 G4 G5 C5'),
			q('G5 G4 G5 C4 C5 G5 C4 G4 G5 G4 C5 C4 G5 C4')
		]
	},
	{
		book: 'manuel-pratique',
		page: 8,
		number: 3,
		clef: 'treble',
		hint: 'Landmarks plus their neighbours (half notes are landmarks, quarters their neighbours).',
		staves: [
			'G4h A4q G4h C5h D5q C5h G4h F4q G4h C5h B4q C5h G5h F5q G5h C5h D5q C5h',
			'C4h D4q C4h C5h B4q C5h G4h A4q C5h D5q G5h F5q C5h B4q C4h D4q G4h F4q C5h'
		]
	},
	{
		book: 'manuel-pratique',
		page: 8,
		number: 4,
		clef: 'treble',
		hint: 'Landmarks are no longer marked. Read every note at a steady speed.',
		staves: [
			q('C5 B4 G5 A5 B4 C5 C4 B3 D4 C4 A4 G4 D5 C5 A5 G5 B4'),
			q('C5 F4 G4 B3 C4 G4 A4 F5 G5 D4 C4 B4 C5 A5 G5 B3 C4')
		]
	},
	{
		book: 'manuel-pratique',
		page: 20,
		number: 1,
		clef: 'bass',
		hint: 'Bass clef landmarks: F2, C3, F3, C4, in half notes.',
		staves: [
			h('F3 C4 C3 F3 F2 C3 F3 F2 C4 C3 C4 F2 F3 C3'),
			h('F3 C4 C3 F2 F3 F2 C4 C3 F3 C4 F2 C3 F2 C4 F3')
		]
	},
	{
		book: 'manuel-pratique',
		page: 20,
		number: 2,
		clef: 'bass',
		hint: 'The same four bass landmarks, in quarter notes.',
		staves: [
			q('F3 F2 C3 C4 F3 C4 C3 F3 F2 F3 C3 C4 F3 C3 F2 C3 F3 C4'),
			q('F2 C4 F2 F3 F2 C3 C4 F3 C4 C3 C4 F2 C3 C4 F3 F2 F3')
		]
	},
	{
		book: 'manuel-pratique',
		page: 34,
		number: 7,
		clef: 'grand',
		hint: 'Hybrid reading across scales, both hands: each group of four jumps between the staves.',
		staves: [
			g(
				'b:A3 t:C5 b:B3 t:D5 | b:C4 t:E5 b:A3 t:C5 | b:E3 t:B4 b:A3 t:C5 | b:B3 t:D5 b:E3 t:B4 | b:A3 t:C5 b:G3 t:E5 | b:F3 t:A4 b:E3 t:C5 | b:D3 t:F4 b:C3 t:A4 | b:B2 t:D5 b:A2 t:C5'
			),
			g(
				'b:E3 t:G4 t:E5 t:B4 | b:E2 t:G4 t:A4 t:B4 | b:A3 t:C5 b:B3 t:D5 | b:C4 t:E5 b:A3 t:G5 | b:D4 t:F5 b:E4 t:G5 | b:F4 t:A5 b:D4 t:C6 | b:G4 t:B5 b:F4 t:A5 | b:E4 t:G5 b:C4 t:A5'
			),
			g(
				'b:D4 t:F5 b:C4 t:E5 | b:B3 t:D5 b:G3 t:E5 | b:A3 t:C5 b:D3 t:B4 | b:E3 t:A4 b:E2 t:G4 | b:A2 t:C4 b:E3 t:A4 | t:C4 t:E5 t:A4 t:C6 | t:E5 t:A4 t:C4 b:E3 | b:A2'
			)
		]
	},
	{
		book: 'manuel-pratique',
		page: 34,
		number: 8,
		clef: 'grand',
		hint: 'Hybrid reading across scales, in groups of three that pass from hand to hand.',
		staves: [
			g(
				'b:F3 b:A3 b:C4 | t:C5 t:A4 t:F5 | b:E3 b:G3 b:C4 | t:C5 t:G4 t:E5 | b:D3 b:F3 b:B3 | t:F4 t:B4 t:D5 | t:C5 t:A4 t:F4 | b:C4 b:A3 b:F3 | b:C3 b:E3 b:G3 | t:C5 t:G4 t:E5 | b:F3 b:A3 b:C4 | t:C5 t:D5 t:C5'
			),
			g(
				'b:D3 b:F3 b:B3 | t:G5 t:A5 t:G5 | b:E3 b:G3 b:C4 | t:G5 t:E5 t:C5 | b:F3 t:C5 b:A3 | b:G3 t:E5 b:C4 | b:G3 t:F5 t:D5 | t:B4 t:G4 t:F4 | t:D4 b:B3 b:G3 | b:F3 b:E3 b:D3 | b:C3 t:D5 t:C5 | b:C2 t:B4 t:G4'
			),
			g(
				't:A4 t:F4 t:C5 | b:C4 b:A3 b:F3 | t:B4 t:F4 t:D5 | b:E4 b:B3 b:F3 | t:E5 t:B4 t:G5 | b:C4 b:G3 b:C3 | t:F5 t:C5 t:A5 | b:A3 b:F3 b:C3 | b:B2 b:F3 t:D5 | b:B2 b:B3 t:F5 | b:C3 t:E5 t:C5 | t:B4 t:G4 t:E4 | b:F3 b:A3 b:C4 | t:F4'
			)
		]
	}
];
