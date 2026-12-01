import { describe, expect, it } from 'vitest';
import { RHYTHM_EXERCISES } from './data/rhythmData';
import { DEFAULT_WIDTH, layoutRhythm, slotWidth } from './rhythmLayout';
import { parseRhythm } from './rhythmParse';

const lay = (signature: string, bars: string[], width?: number) =>
	layoutRhythm(parseRhythm(signature, bars), width);

describe('layoutRhythm: wrapping into systems', () => {
	it('puts every bar of every shipped exercise inside the sheet, never wider than it', () => {
		for (const ex of RHYTHM_EXERCISES) {
			const layout = lay(ex.timeSignature, ex.measures);
			for (const system of layout.systems) {
				expect(system.x0).toBeGreaterThanOrEqual(0);
				expect(system.x1).toBeLessThanOrEqual(layout.width + 1e-9);
			}
			for (const n of layout.notes) {
				expect(n.head.x).toBeGreaterThanOrEqual(0);
				expect(n.cx).toBeLessThanOrEqual(layout.width);
			}
			// A sheet is the default width unless one bar is wider than it, never narrower.
			expect(layout.width).toBeGreaterThanOrEqual(DEFAULT_WIDTH);
		}
	});

	it('breaks only at barlines, and keeps the bars in order across systems', () => {
		const layout = lay('2/4', Array.from({ length: 12 }, () => 'q q'));
		expect(layout.systems.length).toBeGreaterThan(1);
		const measureOf = layout.notes.map((n) => n.measure);
		expect(measureOf).toEqual([...measureOf].sort((a, b) => a - b));
		// Each system ends on a barline and holds whole bars: the same bar never straddles two systems.
		const systemsByMeasure = new Map<number, Set<number>>();
		for (const n of layout.notes) {
			if (!systemsByMeasure.has(n.measure)) systemsByMeasure.set(n.measure, new Set());
			systemsByMeasure.get(n.measure)!.add(n.system);
		}
		for (const s of systemsByMeasure.values()) expect(s.size).toBe(1);
		layout.systems.forEach((s) => expect(s.barlines.length).toBeGreaterThan(0));
	});

	it('closes the exercise with exactly one final barline, on the last system', () => {
		const layout = lay('4/4', ['q q q q', 'h h', 'w']);
		const finals = layout.systems.flatMap((s) => s.barlines.filter((b) => b.final));
		expect(finals).toHaveLength(1);
		expect(layout.systems[layout.systems.length - 1].barlines.at(-1)?.final).toBe(true);
	});

	it('widens the sheet instead of overflowing when one bar is wider than the default', () => {
		const wide = lay('8/4', [Array.from({ length: 32 }, () => 's').join(' ')]);
		expect(wide.width).toBeGreaterThan(DEFAULT_WIDTH);
		expect(wide.systems).toHaveLength(1);
		expect(wide.systems[0].x1).toBeLessThanOrEqual(wide.width);
	});

	it('stretches a full system to the edge but leaves a short last system compact', () => {
		const layout = lay('2/4', Array.from({ length: 7 }, () => 'q q'));
		const [first, ...rest] = layout.systems;
		expect(first.x1).toBeGreaterThan(layout.width - 4);
		const last = rest[rest.length - 1];
		expect(last.x1).toBeLessThan(first.x1 - 8);
	});

	it('stacks the systems downwards with room for each', () => {
		const layout = lay('2/4', Array.from({ length: 12 }, () => 'q q'));
		for (let i = 1; i < layout.systems.length; i += 1) {
			expect(layout.systems[i].y).toBeGreaterThan(layout.systems[i - 1].y + layout.systems[i - 1].height - 1);
		}
		const last = layout.systems[layout.systems.length - 1];
		expect(layout.height).toBeGreaterThanOrEqual(last.y);
	});
});

describe('layoutRhythm: the time signature', () => {
	it('shows it once at the start, and again only where it changes', () => {
		const layout = lay('2/4', ['@2/4 q q', '@3/4 q q q', '@3/4 q q q', '@2/4 q q']);
		const count = layout.systems.reduce((n, s) => n + s.timeSignatures.length, 0);
		expect(count).toBe(3);
	});

	it('is two stacked digits, numerator above the line and denominator below', () => {
		const layout = lay('3/4', ['q q q']);
		const [sig] = layout.systems[0].timeSignatures;
		expect(sig.numerator.map((g) => g.glyph)).toEqual(['timeSig3']);
		expect(sig.denominator.map((g) => g.glyph)).toEqual(['timeSig4']);
		expect(sig.numerator[0].y).toBeLessThan(0);
		expect(sig.denominator[0].y).toBeGreaterThan(0);
	});
});

describe('layoutRhythm: note values, rests and dots', () => {
	it('uses the right head for each value and a rest glyph for rests', () => {
		const layout = lay('4/4', ['w'], 40);
		expect(layout.notes[0].head.glyph).toBe('noteheadWhole');
		expect(layout.notes[0].stem).toBeNull();
		const halves = lay('4/4', ['h rh']);
		expect(halves.notes[0].head.glyph).toBe('noteheadHalf');
		expect(halves.notes[0].stem).not.toBeNull();
		expect(halves.notes[1].head.glyph).toBe('restHalf');
		expect(halves.notes[1].stem).toBeNull();
		expect(lay('2/4', ['rq q']).notes[0].head.glyph).toBe('restQuarter');
		expect(lay('2/4', ['re e rs s e']).notes.map((n) => n.head.glyph)).toEqual([
			'rest8th',
			'noteheadBlack',
			'rest16th',
			'noteheadBlack',
			'noteheadBlack'
		]);
	});

	it('adds an augmentation dot to the right of a dotted note and room for it', () => {
		const dotted = lay('3/4', ['h. ']).notes[0];
		expect(dotted.dot).not.toBeNull();
		expect(dotted.dot!.x).toBeGreaterThan(dotted.head.x + 1.18);
		expect(lay('3/4', ['q q q']).notes[0].dot).toBeNull();
		expect(slotWidth({ beats: 3, rest: false, value: 'h', dotted: true })).toBeGreaterThan(
			slotWidth({ beats: 2, rest: false, value: 'h', dotted: false })
		);
	});

	it('gives longer notes more room, though not in strict proportion', () => {
		const w = (value: 'w' | 'h' | 'q' | 'e' | 's', beats: number) =>
			slotWidth({ beats, rest: false, value, dotted: false });
		expect(w('w', 4)).toBeGreaterThan(w('h', 2));
		expect(w('h', 2)).toBeGreaterThan(w('q', 1));
		expect(w('q', 1)).toBeGreaterThan(w('e', 0.5));
		expect(w('e', 0.5)).toBeGreaterThan(w('s', 0.25));
		expect(w('w', 4)).toBeLessThan(4 * w('q', 1));
	});

	it('keeps notes strictly left to right inside a system', () => {
		const layout = lay('4/4', ['e s s rq e e q', 'q h q']);
		layout.systems.forEach((s) => {
			const xs = layout.notes.filter((n) => n.system === s.index).map((n) => n.cx);
			expect(xs).toEqual([...xs].sort((a, b) => a - b));
			expect(new Set(xs).size).toBe(xs.length);
		});
	});
});

describe('layoutRhythm: beams and flags', () => {
	it('beams two eighths in a beat with one beam and gives them no flag', () => {
		const layout = lay('2/4', ['e e q']);
		expect(layout.beams).toHaveLength(1);
		expect(layout.notes[0].flag).toBeNull();
		expect(layout.notes[1].flag).toBeNull();
		expect(layout.beams[0].x1).toBeLessThan(layout.notes[0].stem!.x);
		expect(layout.beams[0].x2).toBeGreaterThan(layout.notes[1].stem!.x);
	});

	it('adds a second beam between two sixteenths', () => {
		const layout = lay('2/4', ['s s s s q']);
		// one primary beam over all four, plus a second level over each pair or run
		expect(layout.beams.filter((b) => b.y === layout.beams[0].y)).toHaveLength(1);
		expect(layout.beams.length).toBeGreaterThanOrEqual(2);
	});

	it('does not beam across a beat boundary', () => {
		const layout = lay('2/4', ['e e e e']);
		expect(layout.beams).toHaveLength(2);
	});

	it('breaks a beam at a rest and flags the lone eighth', () => {
		const layout = lay('2/4', ['e re q']);
		expect(layout.beams).toHaveLength(0);
		expect(layout.notes[0].flag?.glyph).toBe('flag8thUp');
		expect(layout.notes[1].flag).toBeNull();
	});

	it('flags a lone sixteenth with two flags and a longer stem', () => {
		const layout = lay('2/4', ['s rs re q']);
		expect(layout.notes[0].flag?.glyph).toBe('flag16thUp');
		const eighth = lay('2/4', ['e re q']).notes[0];
		expect(layout.notes[0].stem!.y2).toBeLessThan(eighth.stem!.y2);
	});

	it('puts a stub on a sixteenth that has no sixteenth neighbour, pointing into the group', () => {
		const dottedPair = lay('2/4', ['e. s q']);
		const stub = dottedPair.beams.find((b) => b.y !== dottedPair.beams[0].y)!;
		const sixteenth = dottedPair.notes[1].stem!.x;
		expect(stub.x2).toBeCloseTo(sixteenth + 0.06, 5);
		expect(stub.x1).toBeLessThan(sixteenth);
	});

	it('draws every stem up from the head to the beam', () => {
		const layout = lay('2/4', ['e e q']);
		for (const n of layout.notes) {
			expect(n.stem!.y2).toBeLessThan(n.stem!.y1);
		}
	});
});

describe('layoutRhythm: ties', () => {
	it('draws one tie from a note to the next', () => {
		const layout = lay('2/4', ['q q~', 'q q']);
		expect(layout.ties).toHaveLength(1);
		const [tie] = layout.ties;
		expect(tie.x2).toBeGreaterThan(tie.x1);
		expect(tie.openLeft || tie.openRight).toBe(false);
	});

	it('splits a tie that crosses a system break into a half that runs off and one that arrives', () => {
		// Fill a system, then tie the last note of it into the next system.
		const bars = Array.from({ length: 10 }, () => 'q q');
		bars[5] = 'q q~';
		const probe = lay('2/4', bars);
		const lastOfSystem = probe.systems[0].barlines.length; // bars in the first system
		const crossing = Array.from({ length: 10 }, (_, i) => (i === lastOfSystem - 1 ? 'q q~' : 'q q'));
		const layout = lay('2/4', crossing);
		expect(layout.ties).toHaveLength(2);
		expect(layout.ties[0].openRight).toBe(true);
		expect(layout.ties[1].openLeft).toBe(true);
		expect(layout.ties[1].system).toBe(layout.ties[0].system + 1);
	});

	it('has no ties when the exercise has none', () => {
		expect(lay('2/4', ['q q']).ties).toHaveLength(0);
	});
});

describe('layoutRhythm: beatPosition (the correction cursor)', () => {
	const layout = lay('3/4', ['q q q', 'h q']);

	it('sits on the head of the note that starts on that beat', () => {
		layout.notes.forEach((n) => {
			const p = layout.beatPosition(n.startBeat)!;
			expect(p.system).toBe(n.system);
			expect(p.x).toBeCloseTo(n.cx, 6);
		});
	});

	it('moves right with the beat, across barlines, and stays inside the sheet', () => {
		let previous = -Infinity;
		for (let beat = 0; beat < 6; beat += 0.5) {
			const p = layout.beatPosition(beat)!;
			if (layout.systems.length === 1) expect(p.x).toBeGreaterThan(previous);
			previous = p.x;
			expect(p.x).toBeLessThanOrEqual(layout.width);
		}
	});

	it('moves inside a long note, between its head and the next one', () => {
		const half = layout.notes[3]; // the half note, beats 3 to 5
		const start = layout.beatPosition(3)!.x;
		const middle = layout.beatPosition(4)!.x;
		expect(middle).toBeGreaterThan(start);
		expect(middle).toBeLessThan(layout.notes[4].cx);
		expect(half.beats).toBe(2);
	});

	it('is null outside the exercise', () => {
		expect(layout.beatPosition(-1)).toBeNull();
		expect(layout.beatPosition(layout.totalBeats)).toBeNull();
	});

	it('works for every shipped exercise on every beat', () => {
		for (const ex of RHYTHM_EXERCISES) {
			const l = lay(ex.timeSignature, ex.measures);
			for (let b = 0; b < l.totalBeats; b += 1) expect(l.beatPosition(b)).not.toBeNull();
		}
	});
});
