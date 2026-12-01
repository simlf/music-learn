import { describe, expect, it } from 'vitest';
import { READING_EXERCISES } from './data/readingData';
import {
	CAPTION_PX,
	FIRST_NOTE_X,
	LABEL_ROW,
	MIN_SP_FOR_ONE_PAGE,
	MIN_STEP,
	SYSTEM_GAP_PX,
	headFor,
	layoutReading,
	minWidth,
	placeX,
	readingNotes,
	splitLine,
	type ReadingLayout
} from './readingLayout';

/** The area the staff gets: screen minus the 10 px side padding, top bar, progress bar and answer dock. */
const SCREENS = {
	'360x800': { width: 340, height: 800 - 44 - 4 - 76 },
	'390x844': { width: 370, height: 844 - 44 - 4 - 76 },
	'360x680 with a browser bar': { width: 340, height: 680 - 44 - 4 - 76 },
	'844x390 landscape': { width: 824, height: 390 - 36 - 4 - 58 }
} as const;

function allNotesInOrder(layout: ReadingLayout): number[] {
	const out: number[] = [];
	for (const p of layout.pages) for (const l of p.lines) for (const s of l.systems) for (const n of s.notes) out.push(n.n.index);
	return out;
}

describe('readingNotes', () => {
	it('numbers notes across lines and records each note line and staff', () => {
		const notes = readingNotes('treble', ['C4h G4h', 'C5q E4q']);
		expect(notes.map((n) => n.index)).toEqual([0, 1, 2, 3]);
		expect(notes.map((n) => n.line)).toEqual([0, 0, 1, 1]);
		expect(notes.every((n) => n.clef === 'treble')).toBe(true);
		expect(notes[0].pos).toBe(-2); // C4 hangs one ledger line below the treble staff
		expect(notes[1].pos).toBe(2); // G4 is the 2nd line of the treble staff
		expect(notes[2].pos).toBe(5); // C5 is the 3rd space
	});

	it('puts each grand-staff note on the staff its token names', () => {
		const notes = readingNotes('grand', ['t:C5q b:A3q | t:D5q b:B3q']);
		expect(notes.map((n) => n.clef)).toEqual(['treble', 'bass', 'treble', 'bass']);
		expect(notes[1].pos).toBe(8); // A3 is the top line of the bass staff
	});
});

describe('placeX', () => {
	const notes = readingNotes('treble', ['C4q D4q E4q F4q G4q']);

	it('keeps notes in order, inside the system, with equal steps on a single staff', () => {
		const xs = placeX(notes, 24, false);
		expect(xs).toHaveLength(5);
		for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
		expect(xs[0]).toBeGreaterThan(FIRST_NOTE_X);
		expect(xs[4]).toBeLessThan(24 - 1);
		const steps = xs.slice(1).map((x, i) => +(x - xs[i]).toFixed(2));
		expect(new Set(steps).size).toBe(1);
	});

	it('never squeezes a single-staff step below the minimum', () => {
		const tight = placeX(notes, minWidth(notes, false), false);
		const steps = tight.slice(1).map((x, i) => x - tight[i]);
		for (const st of steps) expect(st).toBeGreaterThanOrEqual(MIN_STEP.same - 1e-9);
	});

	it('does not stretch a short system across the whole width', () => {
		const few = placeX(readingNotes('treble', ['C4q D4q']), 60, false);
		expect(few[1] - few[0]).toBeLessThanOrEqual(MIN_STEP.same * 1.5 + 1e-9);
	});

	it('keeps two notes on the same staff further apart than two on different staves (grand staff)', () => {
		const g = readingNotes('grand', ['t:C5q t:D5q b:A3q']);
		const xs = placeX(g, minWidth(g, true), true);
		expect(xs[1] - xs[0]).toBeGreaterThanOrEqual(MIN_STEP.sameGrand - 1e-9); // treble to treble
		expect(xs[2] - xs[1]).toBeGreaterThanOrEqual(MIN_STEP.cross - 1e-9); // treble to bass
		expect(xs[2] - xs[1]).toBeLessThan(xs[1] - xs[0]);
	});

	it('opens a wider gap before a new group on the grand staff', () => {
		const g = readingNotes('grand', ['t:C5q t:D5q | t:E5q t:F5q']);
		const xs = placeX(g, minWidth(g, true), true);
		expect(xs[2] - xs[1]).toBeGreaterThan(xs[1] - xs[0]);
		expect(+(xs[3] - xs[2]).toFixed(3)).toBe(+(xs[1] - xs[0]).toFixed(3));
	});

	it('returns nothing for no notes', () => {
		expect(placeX([], 30, false)).toEqual([]);
	});
});

describe('splitLine', () => {
	const line = readingNotes('treble', [Array.from({ length: 17 }, () => 'C4q').join(' ')]);

	it('keeps a line that fits in one system', () => {
		expect(splitLine(line, minWidth(line, false) + 0.1, false)).toHaveLength(1);
	});

	it('balances a long single-staff line instead of leaving a stub', () => {
		const width = minWidth(line.slice(0, 9), false) + 0.05; // room for 9 notes, not 10
		const parts = splitLine(line, width, false);
		expect(parts.map((p) => p.length)).toEqual([9, 8]);
		expect(parts.flat().map((n) => n.index)).toEqual(line.map((n) => n.index));
	});

	it('never splits a grand-staff group and keeps the order', () => {
		const g = readingNotes('grand', ['t:C5q t:D5q t:E5q | t:F5q t:G5q t:A5q | t:B4q t:C5q t:D5q t:E5q']);
		const groups = [g.slice(0, 3), g.slice(3, 6), g.slice(6)];
		const width = minWidth(groups[0].concat(groups[1]), true) + 0.05; // room for two groups, not three
		const parts = splitLine(g, width, true);
		expect(parts.length).toBe(2);
		for (const p of parts) expect(p[0].note.groupStart).toBe(true);
		expect(parts.flat().map((n) => n.index)).toEqual(g.map((n) => n.index));
	});

	it('every part fits the width it was split for', () => {
		const width = 30;
		for (const part of splitLine(line, width, false)) expect(minWidth(part, false)).toBeLessThanOrEqual(width + 1e-9);
	});
});

describe('layoutReading: every exercise on every phone screen', () => {
	for (const [screenName, area] of Object.entries(SCREENS)) {
		describe(screenName, () => {
			for (const ex of READING_EXERCISES) {
				const label = `p.${ex.page} No.${ex.number} (${ex.clef})`;

				it(`${label}: every note is drawn exactly once, in order`, () => {
					const layout = layoutReading({ clef: ex.clef, staves: ex.staves, ...area });
					const drawn = allNotesInOrder(layout);
					expect(drawn).toEqual(layout.notes.map((n) => n.index));
					expect(layout.pageOfNote).toHaveLength(layout.notes.length);
				});

				it(`${label}: fits the width, so nothing scrolls sideways`, () => {
					const layout = layoutReading({ clef: ex.clef, staves: ex.staves, ...area });
					for (const p of layout.pages) {
						for (const l of p.lines) {
							for (const s of l.systems) {
								expect(s.widthSp * layout.sp).toBeCloseTo(area.width, 6);
								for (const n of s.notes) {
									expect(n.x).toBeGreaterThan(0);
									expect(n.x).toBeLessThan(s.widthSp);
								}
							}
						}
					}
				});

				it(`${label}: no two neighbouring notes collide`, () => {
					const layout = layoutReading({ clef: ex.clef, staves: ex.staves, ...area });
					for (const p of layout.pages) {
						for (const l of p.lines) {
							for (const sy of l.systems) {
								expect(sy.notes[0].x).toBeGreaterThanOrEqual(FIRST_NOTE_X + 1);
								expect(sy.notes[sy.notes.length - 1].x).toBeLessThanOrEqual(sy.widthSp - 2);
								for (let i = 1; i < sy.notes.length; i++) {
									const gap = sy.notes[i].x - sy.notes[i - 1].x;
									const same = sy.notes[i].staff === sy.notes[i - 1].staff;
									expect(gap).toBeGreaterThanOrEqual((same ? 2.2 : 1.3) - 1e-9);
								}
							}
						}
					}
				});

				it(`${label}: every page fits the height, so nothing scrolls down`, () => {
					const layout = layoutReading({ clef: ex.clef, staves: ex.staves, ...area });
					const sysPx = layout.pages[0].lines[0].systems[0].heightSp * layout.sp + SYSTEM_GAP_PX;
					for (const p of layout.pages) {
						const px = p.lines.reduce((a, l) => a + CAPTION_PX + l.systems.length * sysPx, 0);
						expect(px).toBeLessThanOrEqual(area.height + 1);
					}
				});
			}
		});
	}
});

describe('layoutReading: size and paging', () => {
	const treble = READING_EXERCISES.find((e) => e.page === 7 && e.number === 1)!;
	const dense = READING_EXERCISES.find((e) => e.page === 8 && e.number === 4)!;
	const bass = READING_EXERCISES.find((e) => e.page === 20 && e.number === 1)!;
	const grand = READING_EXERCISES.find((e) => e.page === 34 && e.number === 7)!;

	it('shows a whole treble or bass exercise on one page on a 390 wide phone, at print size or bigger', () => {
		for (const ex of [treble, bass]) {
			const l = layoutReading({ clef: ex.clef, staves: ex.staves, ...SCREENS['390x844'] });
			expect(l.pages).toHaveLength(1);
			expect(l.sp).toBeGreaterThanOrEqual(11);
		}
	});

	it('keeps the dense quarter-note exercise on one page at a readable size', () => {
		const l = layoutReading({ clef: dense.clef, staves: dense.staves, ...SCREENS['390x844'] });
		expect(l.pages).toHaveLength(1);
		expect(l.sp).toBeGreaterThanOrEqual(MIN_SP_FOR_ONE_PAGE);
	});

	it('shows one printed line per page on the grand staff in portrait', () => {
		const l = layoutReading({ clef: grand.clef, staves: grand.staves, ...SCREENS['390x844'] });
		expect(l.pages).toHaveLength(3);
		for (const [i, p] of l.pages.entries()) {
			expect(p.lines).toHaveLength(1);
			expect(p.lines[0].line).toBe(i);
		}
	});

	it('is as big as the screen allows: a bigger screen gets a staff space at least as big', () => {
		const small = layoutReading({ clef: treble.clef, staves: treble.staves, ...SCREENS['360x680 with a browser bar'] });
		const big = layoutReading({ clef: treble.clef, staves: treble.staves, ...SCREENS['390x844'] });
		expect(big.sp).toBeGreaterThanOrEqual(small.sp);
	});

	it('makes each printed line one system in landscape, even on the grand staff', () => {
		for (const ex of READING_EXERCISES) {
			const l = layoutReading({ clef: ex.clef, staves: ex.staves, ...SCREENS['844x390 landscape'] });
			for (const p of l.pages) for (const ln of p.lines) expect(ln.systems).toHaveLength(1);
		}
	});

	it('gives every page of a grand staff the same system height (one staff pitch for the whole exercise)', () => {
		const l = layoutReading({ clef: grand.clef, staves: grand.staves, ...SCREENS['390x844'] });
		const heights = new Set(l.pages.flatMap((p) => p.lines.flatMap((ln) => ln.systems.map((s) => s.heightSp))));
		expect(heights.size).toBe(1);
	});

	it('anchors the clef reference lines: the staff tops are separated by the grand-staff gap or more', () => {
		const l = layoutReading({ clef: grand.clef, staves: grand.staves, ...SCREENS['390x844'] });
		const s = l.pages[0].lines[0].systems[0];
		expect(s.staffTops).toHaveLength(2);
		expect(s.staffTops[1] - s.staffTops[0]).toBeGreaterThanOrEqual(4 + 7);
	});

	it('reserves a label row under the staff for the letters of answered notes', () => {
		const l = layoutReading({ clef: treble.clef, staves: treble.staves, ...SCREENS['390x844'] });
		const s = l.pages[0].lines[0].systems[0];
		expect(s.heightSp - (s.staffTops[0] + 4)).toBeGreaterThanOrEqual(LABEL_ROW);
		expect(s.labelY).toBeGreaterThan(s.staffTops[0] + 4);
		expect(s.labelY).toBeLessThanOrEqual(s.heightSp);
	});

	it('places a higher pitch higher up and gives middle C a ledger line in treble', () => {
		const l = layoutReading({ clef: 'treble', staves: ['C4q G4q C5q'], width: 340, height: 600 });
		const [c4, g4, c5] = l.pages[0].lines[0].systems[0].notes;
		expect(c4.y).toBeGreaterThan(g4.y);
		expect(g4.y).toBeGreaterThan(c5.y);
		expect(c4.ledgers).toHaveLength(1);
		expect(g4.ledgers).toHaveLength(0);
	});

	it('points stems up below the middle line and down from it', () => {
		const l = layoutReading({ clef: 'treble', staves: ['C4q B4q'], width: 340, height: 600 });
		const [c4, b4] = l.pages[0].lines[0].systems[0].notes;
		expect(c4.stemUp).toBe(true);
		expect(b4.stemUp).toBe(false);
	});

	it('uses the biggest staff space that fits even when it is below the paging floor (very short screens)', () => {
		const tiny = layoutReading({ clef: grand.clef, staves: grand.staves, width: 824, height: 150 });
		const roomy = layoutReading({ clef: grand.clef, staves: grand.staves, width: 824, height: 300 });
		expect(tiny.sp).toBeGreaterThanOrEqual(8);
		expect(roomy.sp).toBeGreaterThan(tiny.sp);
		// a page never claims more room than it was given, unless nothing at all fits
		const sysPx = (l: ReadingLayout) => l.pages[0].lines[0].systems[0].heightSp * l.sp + SYSTEM_GAP_PX + CAPTION_PX;
		expect(sysPx(roomy)).toBeLessThanOrEqual(300 + 1);
	});

	it('returns an empty layout for no area or no notes instead of throwing', () => {
		expect(layoutReading({ clef: 'treble', staves: ['C4q'], width: 0, height: 500 }).pages).toEqual([]);
		expect(layoutReading({ clef: 'treble', staves: [], width: 300, height: 500 }).pages).toEqual([]);
	});
});

describe('headFor', () => {
	it('maps note values to heads', () => {
		expect(headFor('w').glyph).toBe('noteheadWhole');
		expect(headFor('h').glyph).toBe('noteheadHalf');
		expect(headFor('q').glyph).toBe('noteheadBlack');
	});
});
