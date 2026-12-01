import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ReadingStaff from './ReadingStaff.svelte';

afterEach(cleanup);

const note = (i: number) => screen.getByTestId(`reading-note-${i}`);
const cy = (i: number) => Number(note(i).querySelector('ellipse')!.getAttribute('cy'));
const cx = (i: number) => Number(note(i).querySelector('ellipse')!.getAttribute('cx'));

describe('ReadingStaff: a single staff', () => {
	it('engraves every note of every line, in order, as a plain page with no state', () => {
		render(ReadingStaff, { clef: 'treble', staves: ['C4h G4h', 'C5q E4q'] });
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'treble');
		expect(screen.getByTestId('reading-line-0')).toBeInTheDocument();
		expect(screen.getByTestId('reading-line-1')).toBeInTheDocument();
		expect([0, 1, 2, 3].map((i) => note(i).getAttribute('data-note'))).toEqual(['C4', 'G4', 'C5', 'E4']);
		expect(note(0).hasAttribute('data-state')).toBe(false);
	});

	it('puts a higher pitch higher up, and draws a ledger line for middle C in treble', () => {
		render(ReadingStaff, { clef: 'treble', staves: ['C4q G4q C5q'] });
		expect(cy(0)).toBeGreaterThan(cy(1));
		expect(cy(1)).toBeGreaterThan(cy(2));
		expect(note(0).querySelectorAll('line').length).toBe(1 + 1); // one ledger, one stem
		expect(note(1).querySelectorAll('line').length).toBe(1); // stem only
	});

	it('draws half notes hollow and quarter notes filled', () => {
		render(ReadingStaff, { clef: 'treble', staves: ['G4h G4q'] });
		expect(note(0).querySelector('ellipse')!.getAttribute('fill')).toBe('var(--color-paper)');
		expect(note(1).querySelector('ellipse')!.getAttribute('fill')).toBe('var(--color-ink)');
	});

	it('draws one staff of five lines for a bass exercise', () => {
		render(ReadingStaff, { clef: 'bass', staves: ['F3q'] });
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'bass');
		expect(note(0)).toHaveAttribute('data-staff', 'bass');
	});
});

describe('ReadingStaff: a grand staff', () => {
	const staves = ['t:C5q b:A3q | t:D5q b:B3q'];

	it('puts each note on the staff its token names', () => {
		render(ReadingStaff, { clef: 'grand', staves });
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'grand');
		expect([0, 1, 2, 3].map((i) => note(i).getAttribute('data-staff'))).toEqual([
			'treble',
			'bass',
			'treble',
			'bass'
		]);
		// The treble notes sit above the bass notes.
		expect(cy(0)).toBeLessThan(cy(1));
		expect(cy(2)).toBeLessThan(cy(3));
	});

	it('draws both staves: ten staff lines plus the connecting barlines', () => {
		render(ReadingStaff, { clef: 'grand', staves });
		const svg = screen.getByTestId('reading-line-0');
		const horizontal = [...svg.querySelectorAll(':scope > line')].filter(
			(l) => l.getAttribute('y1') === l.getAttribute('y2')
		);
		expect(horizontal).toHaveLength(10);
	});

	it('leaves a wider gap before a new group', () => {
		render(ReadingStaff, { clef: 'grand', staves: ['t:C5q t:D5q | t:E5q t:F5q'] });
		const within = cx(1) - cx(0);
		const across = cx(2) - cx(1);
		expect(across).toBeGreaterThan(within);
		expect(cx(3) - cx(2)).toBe(within);
	});

	it('is taller than a single staff', () => {
		render(ReadingStaff, { clef: 'grand', staves });
		const grandHeight = Number(screen.getByTestId('reading-line-0').getAttribute('viewBox')!.split(' ')[3]);
		cleanup();
		render(ReadingStaff, { clef: 'treble', staves: ['C5q'] });
		const singleHeight = Number(screen.getByTestId('reading-line-0').getAttribute('viewBox')!.split(' ')[3]);
		expect(grandHeight).toBeGreaterThan(singleHeight);
	});

	it('numbers the notes across lines', () => {
		render(ReadingStaff, { clef: 'grand', staves: ['t:C5q b:A3q', 't:D5q'] });
		expect(note(2).getAttribute('data-note')).toBe('D5');
	});
});

describe('ReadingStaff: clef placement', () => {
	/** Y of each staff line (the ones starting at the left edge), in document order: bottom line first, per staff. */
	function staffLineYs(line: HTMLElement): number[] {
		return Array.from(line.querySelectorAll('line'))
			.filter((l) => l.getAttribute('x1') === '4' && l.getAttribute('x2') !== '4')
			.map((l) => Number(l.getAttribute('y1')));
	}
	function clefY(el: Element): number {
		const m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/.exec(el.getAttribute('transform') ?? '');
		expect(m).not.toBeNull();
		return Number(m![2]);
	}

	it('anchors the bass clef on the F line, the 4th line from the bottom', () => {
		render(ReadingStaff, { clef: 'bass', staves: ['F3q'] });
		const ys = staffLineYs(screen.getByTestId('reading-line-0'));
		expect(ys).toHaveLength(5);
		// ys runs bottom line first, so the 4th line from the bottom is index 3.
		expect(clefY(screen.getByTestId('reading-clef-bass'))).toBeCloseTo(ys[3], 6);
		// and the F3 notehead sits on that same line, between the clef's two dots.
		expect(cy(0)).toBeCloseTo(ys[3], 6);
	});

	it('anchors the treble clef on the G line, the 2nd line from the bottom', () => {
		render(ReadingStaff, { clef: 'treble', staves: ['G4q'] });
		const ys = staffLineYs(screen.getByTestId('reading-line-0'));
		expect(clefY(screen.getByTestId('reading-clef-treble'))).toBeCloseTo(ys[1], 6);
		expect(cy(0)).toBeCloseTo(ys[1], 6);
	});

	it('draws a clef as a path scaled to the staff, not as a text glyph that depends on the device font', () => {
		render(ReadingStaff, { clef: 'grand', staves: ['t:C5q b:A3q'] });
		const svg = screen.getByTestId('reading-line-0');
		expect(svg.querySelector('text')).toBeNull();
		const treble = screen.getByTestId('reading-clef-treble');
		const bass = screen.getByTestId('reading-clef-bass');
		for (const c of [treble, bass]) {
			expect(c.tagName.toLowerCase()).toBe('path');
			expect(c.getAttribute('transform')).toContain('scale(10)'); // one staff space = 10 units
		}
		// On a grand staff each clef sits on its own staff: the treble one above the bass one.
		expect(clefY(treble)).toBeLessThan(clefY(bass));
		const ys = staffLineYs(svg);
		expect(ys).toHaveLength(10);
		expect(clefY(treble)).toBeCloseTo(ys[1], 6); // G line of the upper staff
		expect(clefY(bass)).toBeCloseTo(ys[8], 6); // F line of the lower staff
	});
});
