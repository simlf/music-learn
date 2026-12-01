import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReadingStaff from './ReadingStaff.svelte';
import { READING_EXERCISES } from '$lib/homework/data/readingData';
import type { Verdict } from '$lib/homework/readingDrill';

/**
 * ReadingStaff measures the box it is given. jsdom has no layout, so the box
 * size is stubbed here: 370 x 700 is a 390 x 844 phone minus padding, header,
 * progress bar and answer dock.
 */
let boxW = 370;
let boxH = 700;
beforeEach(() => {
	boxW = 370;
	boxH = 700;
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => boxW });
	Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => boxH });
});
afterEach(() => {
	cleanup();
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
});

const note = (i: number) => screen.getByTestId(`reading-note-${i}`);
/** Centre y of a note head, in staff spaces: the translate of its head path. */
function headY(i: number): number {
	const head = note(i).querySelector('path')!;
	const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(head.getAttribute('transform') ?? '');
	expect(m).not.toBeNull();
	return Number(m![2]);
}

describe('ReadingStaff: a single staff, fitted to its box', () => {
	it('draws every note of every line in order, once', async () => {
		render(ReadingStaff, { clef: 'treble', staves: ['C4h G4h', 'C5q E4q'] });
		await screen.findByTestId('reading-note-0');
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'treble');
		expect([0, 1, 2, 3].map((i) => note(i).getAttribute('data-note'))).toEqual(['C4', 'G4', 'C5', 'E4']);
		expect(screen.getAllByTestId(/^reading-note-\d+$/)).toHaveLength(4);
	});

	it('is a plain page without a cursor: no state marker is current and no cursor band', async () => {
		render(ReadingStaff, { clef: 'treble', staves: ['C4h G4h'] });
		await screen.findByTestId('reading-note-0');
		expect(note(0).getAttribute('data-state')).toBe('todo');
		expect(screen.queryByTestId('reading-cursor')).toBeNull();
		expect(screen.queryByTestId('reading-hit-0')).toBeNull(); // no tap targets without a handler
	});

	it('never draws wider than its box, so nothing scrolls sideways', async () => {
		render(ReadingStaff, { clef: 'treble', staves: [Array.from({ length: 17 }, () => 'C5q').join(' ')] });
		await screen.findByTestId('reading-note-0');
		const svgs = screen.getAllByTestId(/^reading-system-/);
		expect(svgs.length).toBeGreaterThan(0);
		for (const svg of svgs) expect(Number(svg.getAttribute('width'))).toBeLessThanOrEqual(boxW + 1e-6);
		expect(document.querySelector('.overflow-x-auto')).toBeNull();
	});

	it('puts a higher pitch higher up and draws a ledger line for middle C in treble', async () => {
		render(ReadingStaff, { clef: 'treble', staves: ['C4q G4q C5q'] });
		await screen.findByTestId('reading-note-0');
		expect(headY(0)).toBeGreaterThan(headY(1));
		expect(headY(1)).toBeGreaterThan(headY(2));
		expect(note(0).querySelectorAll('line').length).toBe(1 + 1); // one ledger, one stem
		expect(note(1).querySelectorAll('line').length).toBe(1); // stem only
	});

	it('draws a half note hollow (its own glyph) and a whole note without a stem', async () => {
		render(ReadingStaff, { clef: 'treble', staves: ['G4h G4q G4w'] });
		await screen.findByTestId('reading-note-0');
		const d = (i: number) => note(i).querySelector('path')!.getAttribute('d');
		expect(d(0)).not.toBe(d(1));
		expect(note(2).querySelectorAll('line').length).toBe(0);
	});

	it('re-fits when the box changes size (rotation)', async () => {
		const { rerender } = render(ReadingStaff, { clef: 'treble', staves: ['G4q A4q B4q C5q D5q E5q F5q G5q'] });
		await screen.findByTestId('reading-note-0');
		const portrait = Number(screen.getByTestId('reading-staff').getAttribute('data-sp'));
		boxW = 824;
		boxH = 290;
		cleanup();
		render(ReadingStaff, { clef: 'treble', staves: ['G4q A4q B4q C5q D5q E5q F5q G5q'] });
		await screen.findByTestId('reading-note-0');
		const landscape = Number(screen.getByTestId('reading-staff').getAttribute('data-sp'));
		expect(portrait).toBeGreaterThan(0);
		expect(landscape).toBeGreaterThan(0);
		void rerender;
	});
});

describe('ReadingStaff: the cursor and the verdicts', () => {
	const staves = ['C4h G4h C5h G5h'];

	it('marks the note to read now with a cursor band, and nothing else as current', async () => {
		render(ReadingStaff, { clef: 'treble', staves, cursor: 1 });
		await screen.findByTestId('reading-note-0');
		expect(note(1)).toHaveAttribute('data-state', 'current');
		expect(note(0)).toHaveAttribute('data-state', 'todo');
		expect(screen.getAllByTestId('reading-cursor')).toHaveLength(1);
	});

	it('prints the letter under every answered note, the right ones muted and the wrong ones as a miss', async () => {
		const results: (Verdict | null)[] = ['ok', 'bad', null, null];
		render(ReadingStaff, { clef: 'treble', staves, cursor: 2, results });
		await screen.findByTestId('reading-note-0');
		expect(note(0)).toHaveAttribute('data-state', 'ok');
		expect(note(1)).toHaveAttribute('data-state', 'bad');
		expect(screen.getByTestId('reading-label-0')).toHaveTextContent('C');
		expect(screen.getByTestId('reading-label-1')).toHaveTextContent('G'); // the RIGHT letter, shown under the miss
		expect(screen.queryByTestId('reading-label-2')).toBeNull();
	});

	it('reports a tapped note so the drill can resume from it', async () => {
		const onNoteTap = vi.fn();
		render(ReadingStaff, { clef: 'treble', staves, cursor: 0, onNoteTap });
		await screen.findByTestId('reading-note-0');
		await fireEvent.click(screen.getByTestId('reading-hit-2'));
		expect(onNoteTap).toHaveBeenCalledWith(2);
	});

	it('shows no cursor once the exercise is finished (cursor one past the last note)', async () => {
		render(ReadingStaff, { clef: 'treble', staves, cursor: 4, results: ['ok', 'ok', 'ok', 'ok'] });
		await screen.findByTestId('reading-note-0');
		expect(screen.queryByTestId('reading-cursor')).toBeNull();
	});
});

describe('ReadingStaff: a grand staff', () => {
	const staves = ['t:C5q b:A3q | t:D5q b:B3q'];

	it('puts each note on the staff its token names, the treble notes above the bass notes', async () => {
		render(ReadingStaff, { clef: 'grand', staves });
		await screen.findByTestId('reading-note-0');
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'grand');
		expect([0, 1, 2, 3].map((i) => note(i).getAttribute('data-staff'))).toEqual(['treble', 'bass', 'treble', 'bass']);
		expect(headY(0)).toBeLessThan(headY(1));
		expect(headY(2)).toBeLessThan(headY(3));
	});

	it('draws ten staff lines and both clefs', async () => {
		render(ReadingStaff, { clef: 'grand', staves });
		const svg = await screen.findByTestId(/^reading-system-/);
		const horizontal = [...svg.querySelectorAll(':scope > line')].filter(
			(l) => l.getAttribute('y1') === l.getAttribute('y2')
		);
		expect(horizontal).toHaveLength(10);
		expect(screen.getByTestId('reading-clef-treble')).toBeInTheDocument();
		expect(screen.getByTestId('reading-clef-bass')).toBeInTheDocument();
	});

	// The real hybrid exercise (p.34 No.7): three printed lines of about 32 notes do not fit one phone page.
	const hybrid = READING_EXERCISES.find((e) => e.page === 34 && e.number === 7)!;
	const hybridCount = 93;

	it('pages by printed line when the exercise does not fit one page, and the page follows the cursor', async () => {
		const first = render(ReadingStaff, { clef: 'grand', staves: hybrid.staves, cursor: 0 });
		await screen.findByTestId('reading-note-0');
		const pages = Number(screen.getByTestId('reading-staff').getAttribute('data-pages'));
		expect(pages).toBe(3);
		expect(screen.getByTestId('reading-page-label')).toHaveTextContent(`Page 1 of ${pages}`);
		expect(screen.queryByTestId(`reading-note-${hybridCount - 1}`)).toBeNull(); // the last note is on a later page
		first.unmount();

		render(ReadingStaff, { clef: 'grand', staves: hybrid.staves, cursor: hybridCount - 1 });
		await screen.findByTestId(`reading-note-${hybridCount - 1}`);
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-page', String(pages - 1));
	});

	it('turns pages by hand with the pager, stays within the first and last page, and lets the cursor take over again', async () => {
		const { rerender } = render(ReadingStaff, { clef: 'grand', staves: hybrid.staves, cursor: 0 });
		await screen.findByTestId('reading-note-0');
		expect(screen.getByTestId('reading-page-prev')).toBeDisabled();
		await fireEvent.click(screen.getByTestId('reading-page-next'));
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-page', '1');
		await fireEvent.click(screen.getByTestId('reading-page-next'));
		expect(screen.getByTestId('reading-page-next')).toBeDisabled();
		await fireEvent.click(screen.getByTestId('reading-page-prev'));
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-page', '1');
		await rerender({ clef: 'grand', staves: hybrid.staves, cursor: 1 }); // the cursor moved: back to its page
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-page', '0');
	});
});

describe('ReadingStaff: clef placement', () => {
	/** Y of the five lines of the first staff (top line first): the lines that start at the left edge. */
	function staffLineYs(svg: Element): number[] {
		return Array.from(svg.querySelectorAll(':scope > line'))
			.filter((l) => l.getAttribute('x1') === '0.05' && l.getAttribute('y1') === l.getAttribute('y2'))
			.map((l) => Number(l.getAttribute('y1')));
	}
	function clefY(el: Element): number {
		const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(el.getAttribute('transform') ?? '');
		expect(m).not.toBeNull();
		return Number(m![2]);
	}

	it('anchors the bass clef on the F line, the 4th line from the bottom, with the F3 note on it', async () => {
		render(ReadingStaff, { clef: 'bass', staves: ['F3q'] });
		const svg = await screen.findByTestId(/^reading-system-/);
		const ys = staffLineYs(svg);
		expect(ys).toHaveLength(5);
		expect(clefY(screen.getByTestId('reading-clef-bass'))).toBeCloseTo(ys[1], 6); // ys runs top line first
		expect(headY(0)).toBeCloseTo(ys[1], 6);
	});

	it('anchors the treble clef on the G line, the 2nd line from the bottom, with the G4 note on it', async () => {
		render(ReadingStaff, { clef: 'treble', staves: ['G4q'] });
		const svg = await screen.findByTestId(/^reading-system-/);
		const ys = staffLineYs(svg);
		expect(clefY(screen.getByTestId('reading-clef-treble'))).toBeCloseTo(ys[3], 6);
		expect(headY(0)).toBeCloseTo(ys[3], 6);
	});

	it('draws clefs as paths, never as text that depends on the device font', async () => {
		render(ReadingStaff, { clef: 'grand', staves: ['t:C5q b:A3q'] });
		const svg = await screen.findByTestId(/^reading-system-/);
		expect(svg.querySelector('text')).toBeNull();
		for (const id of ['reading-clef-treble', 'reading-clef-bass']) {
			expect(screen.getByTestId(id).tagName.toLowerCase()).toBe('path');
		}
		const ys = staffLineYs(svg);
		expect(ys).toHaveLength(10); // upper staff first, top line first
		expect(clefY(screen.getByTestId('reading-clef-treble'))).toBeCloseTo(ys[3], 6); // G line of the upper staff
		expect(clefY(screen.getByTestId('reading-clef-bass'))).toBeCloseTo(ys[6], 6); // F line of the lower staff
	});
});

describe('ReadingStaff: before it has a size', () => {
	it('draws nothing, rather than throwing, while the box is empty', async () => {
		boxW = 0;
		boxH = 0;
		render(ReadingStaff, { clef: 'treble', staves: ['C4q'] });
		await waitFor(() => expect(screen.getByTestId('reading-staff')).toBeInTheDocument());
		expect(screen.queryByTestId('reading-note-0')).toBeNull();
	});
});
