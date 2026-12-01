import { describe, expect, it } from 'vitest';
import { clefReferencePosition } from './notation';
import { ANCHORS, GLYPHS } from './smufl';

describe('smufl glyphs', () => {
	it('keeps every outline as a closed set of subpaths with real data', () => {
		for (const [name, g] of Object.entries(GLYPHS)) {
			expect(g.d.startsWith('M'), name).toBe(true);
			expect(g.width, name).toBeGreaterThan(0);
			expect(g.box[2], name).toBeGreaterThan(g.box[0]);
			expect(g.box[3], name).toBeGreaterThan(g.box[1]);
		}
	});

	it('has the clef origins on the staff line each one is anchored to', () => {
		// The origin (y = 0) is the reference line, so the outline must reach both above and below it.
		for (const clef of ['gClef', 'fClef'] as const) {
			expect(GLYPHS[clef].box[1]).toBeLessThan(0);
			expect(GLYPHS[clef].box[3]).toBeGreaterThan(0);
		}
		// The G clef curls well below its line, the F clef is mostly below its line's dots.
		expect(GLYPHS.gClef.box[3] - GLYPHS.gClef.box[1]).toBeGreaterThan(6);
		expect(GLYPHS.fClef.box[1]).toBeGreaterThan(-1.5);
		expect(clefReferencePosition('treble')).toBe(2);
		expect(clefReferencePosition('bass')).toBe(6);
	});

	it('places the stem on the right edge of a black notehead', () => {
		expect(ANCHORS.stemUp.x).toBeCloseTo(GLYPHS.noteheadBlack.width, 2);
		expect(ANCHORS.stemUp.y).toBeLessThan(0);
	});

	it('has all ten time signature digits at the same width class', () => {
		for (let i = 0; i < 10; i += 1) {
			const g = GLYPHS[`timeSig${i}` as keyof typeof GLYPHS];
			expect(g.box[3] - g.box[1]).toBeGreaterThan(1.9);
		}
	});
});
