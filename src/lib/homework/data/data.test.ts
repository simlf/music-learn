import { describe, expect, it } from 'vitest';
import { parseRhythm } from '../rhythmParse';
import { parseStaffLine, staffPosition, type Clef } from '../notation';
import { READING_EXERCISES } from './readingData';
import { RHYTHM_EXERCISES } from './rhythmData';

/**
 * The transcribed exercises are data a human typed from a scan, so these tests
 * are the safety net: every exercise must parse, every bar must add up, and
 * the shape of each one must match what the printed book says.
 */

describe('reading data', () => {
	it('has unique (page, number) pairs', () => {
		const keys = READING_EXERCISES.map((e) => `${e.page}:${e.number}`);
		expect(new Set(keys).size).toBe(keys.length);
	});

	it.each(READING_EXERCISES.map((e) => [`pdf p${e.page} #${e.number}`, e] as const))(
		'%s parses, has notes, and stays on a readable staff',
		(_name, e) => {
			expect(e.staves.length).toBeGreaterThan(0);
			for (const line of e.staves) {
				const notes = parseStaffLine(line);
				expect(notes.length).toBeGreaterThan(0);
				for (const n of notes) {
					// A grand staff names the staff of every note; a single staff never does.
					if (e.clef === 'grand') expect(n.clef).toBeDefined();
					else expect(n.clef).toBeUndefined();
					const pos = staffPosition(n, (n.clef ?? e.clef) as Clef);
					// Within three ledger lines either side keeps every glyph inside the SVG. A grand
					// staff has room for one more above the bass (the gap between the staves).
					expect(pos).toBeGreaterThanOrEqual(-6);
					expect(pos).toBeLessThanOrEqual(e.clef === 'grand' ? 14 : 12);
				}
			}
		}
	);

	it('PDF page 7 uses only the four treble landmarks: C4 G4 C5 G5', () => {
		for (const e of READING_EXERCISES.filter((x) => x.page === 7)) {
			const names = e.staves.flatMap((l) => parseStaffLine(l)).map((n) => n.token.slice(0, 2));
			expect(new Set(names)).toEqual(new Set(['C4', 'G4', 'C5', 'G5']));
		}
	});

	it('PDF page 20 uses only the four bass landmarks: F2 C3 F3 C4', () => {
		for (const e of READING_EXERCISES.filter((x) => x.page === 20)) {
			expect(e.clef).toBe('bass');
			const names = e.staves.flatMap((l) => parseStaffLine(l)).map((n) => n.token.slice(0, 2));
			expect(new Set(names)).toEqual(new Set(['F2', 'C3', 'F3', 'C4']));
		}
	});

	it('exercise 1 matches the printed note counts and half-note values', () => {
		const e = READING_EXERCISES.find((x) => x.page === 7 && x.number === 1)!;
		expect(e.staves.map((l) => parseStaffLine(l).length)).toEqual([14, 15]);
		expect(e.staves.flatMap((l) => parseStaffLine(l)).every((n) => n.duration === 'h')).toBe(true);
	});

	it('exercise 2 is all quarter notes, 14 per line', () => {
		const e = READING_EXERCISES.find((x) => x.page === 7 && x.number === 2)!;
		expect(e.staves.map((l) => parseStaffLine(l).length)).toEqual([14, 14]);
		expect(e.staves.flatMap((l) => parseStaffLine(l)).every((n) => n.duration === 'q')).toBe(true);
	});

	it('exercise 1 opens G4 C5 C4 and ends C5, as printed', () => {
		const e = READING_EXERCISES.find((x) => x.page === 7 && x.number === 1)!;
		expect(e.staves[0].startsWith('G4h C5h C4h G4h G5h')).toBe(true);
		expect(e.staves[1].endsWith('G5h C5h')).toBe(true);
	});

	describe('the hybrid grand-staff exercises (PDF page 34)', () => {
		const grand = (n: number) => READING_EXERCISES.find((x) => x.page === 34 && x.number === n)!;
		const names = (line: string) => parseStaffLine(line).map((x) => x.token.slice(2, 4));

		it('exist for exercises 7 and 8 as grand staves of three systems each', () => {
			for (const n of [7, 8]) {
				expect(grand(n).clef).toBe('grand');
				expect(grand(n).staves).toHaveLength(3);
			}
		});

		it('exercise 7 has 32, 32 and 29 notes, in groups of four', () => {
			expect(grand(7).staves.map((l) => parseStaffLine(l).length)).toEqual([32, 32, 29]);
			const first = parseStaffLine(grand(7).staves[0]);
			expect(first.filter((x) => x.groupStart)).toHaveLength(8);
		});

		it('exercise 8 has 36, 36 and 40 notes, in groups of three', () => {
			expect(grand(8).staves.map((l) => parseStaffLine(l).length)).toEqual([36, 36, 40]);
			const first = parseStaffLine(grand(8).staves[0]);
			expect(first.filter((x) => x.groupStart)).toHaveLength(12);
		});

		it('exercise 7 opens A3 C5 B3 D5 and ends A2, as printed', () => {
			expect(names(grand(7).staves[0]).slice(0, 4)).toEqual(['A3', 'C5', 'B3', 'D5']);
			expect(names(grand(7).staves[2]).at(-1)).toBe('A2');
		});

		it('exercise 8 opens F3 A3 C4 and ends on a lone F4, as printed', () => {
			expect(names(grand(8).staves[0]).slice(0, 3)).toEqual(['F3', 'A3', 'C4']);
			expect(names(grand(8).staves[2]).at(-1)).toBe('F4');
		});

		it('every printed system is a hybrid of both staves, and none has accidentals', () => {
			for (const n of [7, 8]) {
				for (const line of grand(n).staves) {
					const notes = parseStaffLine(line);
					expect(new Set(notes.map((x) => x.clef)).size).toBe(2);
					expect(notes.every((x) => x.accidental === '')).toBe(true);
				}
			}
		});
	});
});

describe('rhythm data', () => {
	it('numbers exercises 1 to 24 and 64 to 67 once each, on the PDF pages the book has them', () => {
		expect(RHYTHM_EXERCISES.map((e) => e.number)).toEqual([
			...Array.from({ length: 24 }, (_, i) => i + 1),
			64,
			65,
			66,
			67
		]);
		// Exercises 1 to 24: six per PDF page from page 2. 64 to 66 are on PDF page 12, 67 on page 13.
		for (const e of RHYTHM_EXERCISES.filter((x) => x.number <= 24)) {
			expect(e.page).toBe(Math.ceil(e.number / 6) + 1);
		}
		expect(RHYTHM_EXERCISES.filter((x) => x.page === 12).map((x) => x.number)).toEqual([64, 65, 66]);
		expect(RHYTHM_EXERCISES.filter((x) => x.page === 13).map((x) => x.number)).toEqual([67]);
	});

	it.each(RHYTHM_EXERCISES.map((e) => [`#${e.number}`, e] as const))(
		'%s parses and every bar adds up to its time signature',
		(_name, e) => {
			const parsed = parseRhythm(e.timeSignature, e.measures);
			expect(parsed.measures.length).toBe(e.measures.length);
			expect(parsed.onsets.length).toBeGreaterThan(0);
		}
	);

	it.each([
		[1, 10, 20],
		[2, 7, 28],
		[3, 9, 27],
		[4, 10, 10],
		[5, 7, 14],
		[12, 9, 9],
		[17, 11, 13],
		[64, 6, 41],
		[65, 5, 42],
		[66, 5, 33],
		[67, 7, 25]
	])('exercise %i has %i bars and %i taps', (number, bars, taps) => {
		const e = RHYTHM_EXERCISES.find((x) => x.number === number)!;
		const parsed = parseRhythm(e.timeSignature, e.measures);
		expect(parsed.measures.length).toBe(bars);
		expect(parsed.onsets.length).toBe(taps);
	});

	it('a tied exercise has fewer taps than notes: tie continuations are not struck', () => {
		const e = RHYTHM_EXERCISES.find((x) => x.number === 19)!;
		const parsed = parseRhythm(e.timeSignature, e.measures);
		expect(parsed.notes.length - parsed.onsets.length).toBe(5);
	});

	it('the review exercises really do change time signature', () => {
		for (const n of [21, 22, 23, 24]) {
			const e = RHYTHM_EXERCISES.find((x) => x.number === n)!;
			const parsed = parseRhythm(e.timeSignature, e.measures);
			expect(new Set(parsed.measures.map((m) => m.timeSignature)).size).toBeGreaterThan(1);
		}
	});
});
