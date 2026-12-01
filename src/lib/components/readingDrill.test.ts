import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '$lib/i18n/locale.svelte';
import { READING_EXERCISES } from '$lib/homework/data/readingData';

const h = vi.hoisted(() => ({
	state: { kind: 'idle' } as { kind: string; deviceId?: string; deviceName?: string },
	listen: vi.fn(),
	connect: vi.fn()
}));
vi.mock('$lib/midi/midi.svelte', () => ({
	midiState: () => h.state,
	connectMidi: (...a: unknown[]) => h.connect(...a)
}));
vi.mock('$lib/midi/noteStream', () => ({
	listenNotes: (...a: unknown[]) => h.listen(...a)
}));

const { default: ReadingDrill } = await import('./ReadingDrill.svelte');

const ex = (page: number, number: number) =>
	READING_EXERCISES.find((e) => e.page === page && e.number === number)!;
/** 7 No.1: G4 C5 C4 G4 G5 C5 G4 G5 C4 C5 G4 C4 G5 G4, then 15 more. */
const treble = ex(7, 1);
const grand = ex(34, 7);

beforeEach(() => {
	h.state = { kind: 'idle' };
	h.listen.mockReset();
	h.listen.mockReturnValue(() => {});
	h.connect.mockReset();
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 370 });
	Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 700 });
});
afterEach(() => {
	cleanup();
	setLocale('en');
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
});

const note = (i: number) => screen.getByTestId(`reading-note-${i}`);
const key = (l: string) => screen.getByTestId(`reading-key-${l}`);

async function draw(props: Record<string, unknown> = {}) {
	const onBack = vi.fn();
	const result = render(ReadingDrill, { exercise: treble, onBack, ...props });
	await screen.findByTestId('reading-note-0');
	return { onBack, ...result };
}

describe('ReadingDrill: the screen', () => {
	it('names the exercise compactly and says what it is, with the whole staff right under the header', async () => {
		await draw();
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.7 · No.1');
		expect(screen.getByTestId('homework-exercise-title')).toHaveAttribute('aria-label', 'PDF page 7, exercise 1');
		expect(screen.getByTestId('homework-exercise-sub')).toHaveTextContent('Treble clef');
		expect(screen.getByTestId('reading-staff')).toBeInTheDocument();
		expect(screen.getByTestId('homework-exercise-view')).toHaveAttribute('data-kind', 'reading');
	});

	it('describes a grand staff and a bass exercise in the header', async () => {
		await draw({ exercise: grand });
		expect(screen.getByTestId('homework-exercise-sub')).toHaveTextContent('Grand staff');
		cleanup();
		await draw({ exercise: ex(20, 1) });
		expect(screen.getByTestId('homework-exercise-sub')).toHaveTextContent('Bass clef');
	});

	it('fills the screen and has no scroller of its own: a fixed full-height column', async () => {
		await draw();
		const view = screen.getByTestId('homework-exercise-view');
		expect(view.getAttribute('style')).toContain('100dvh');
		expect(view.className).toContain('overflow-hidden');
	});

	it('speaks French', async () => {
		setLocale('fr');
		await draw();
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.7 · n°1');
		expect(screen.getByTestId('homework-exercise-sub')).toHaveTextContent('Clé de sol');
	});

	it('goes back with the back arrow', async () => {
		const { onBack } = await draw();
		await fireEvent.click(screen.getByTestId('homework-back'));
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	it('shows previous and next only when there is one, and calls them', async () => {
		const onPrev = vi.fn();
		const onNext = vi.fn();
		await draw({ onPrev, onNext });
		await fireEvent.click(screen.getByTestId('homework-prev'));
		await fireEvent.click(screen.getByTestId('homework-next'));
		expect(onPrev).toHaveBeenCalledTimes(1);
		expect(onNext).toHaveBeenCalledTimes(1);
		cleanup();
		await draw({ onPrev: null, onNext: null });
		expect(screen.queryByTestId('homework-prev')).toBeNull();
		expect(screen.queryByTestId('homework-next')).toBeNull();
	});

	it('keeps the hint out of the way until asked for', async () => {
		await draw();
		expect(screen.queryByTestId('homework-hint')).toBeNull();
		await fireEvent.click(screen.getByTestId('homework-hint-toggle'));
		expect(screen.getByTestId('homework-hint')).toHaveTextContent('Landmark notes only');
		expect(screen.getByTestId('homework-hint-toggle')).toHaveAttribute('aria-expanded', 'true');
		await fireEvent.click(screen.getByTestId('homework-hint-toggle'));
		expect(screen.queryByTestId('homework-hint')).toBeNull();
	});
});

describe('ReadingDrill: answering with the note-name keys', () => {
	it('offers the seven note names and no text field', async () => {
		await draw();
		expect(screen.getByTestId('reading-answers').querySelectorAll('button')).toHaveLength(7);
		expect(['C', 'D', 'E', 'F', 'G', 'A', 'B'].map((l) => key(l).textContent?.trim())).toEqual([
			'C', 'D', 'E', 'F', 'G', 'A', 'B'
		]);
		expect(document.querySelector('input, textarea')).toBeNull();
	});

	it('starts on the first note', async () => {
		await draw();
		expect(note(0)).toHaveAttribute('data-state', 'current');
	});

	it('takes a right letter, greys the note and moves the cursor on', async () => {
		await draw();
		await fireEvent.click(key('G')); // note 0 is G4
		expect(note(0)).toHaveAttribute('data-state', 'ok');
		expect(note(1)).toHaveAttribute('data-state', 'current');
		expect(screen.getByTestId('reading-announce')).toHaveTextContent('Right');
		expect(screen.getByTestId('reading-progress').getAttribute('data-percent')).toBe('3'); // 1 of 29
	});

	it('records a wrong letter, prints the RIGHT letter under that note and moves on without a retry', async () => {
		await draw();
		await fireEvent.click(key('D')); // wrong: note 0 is G4
		expect(note(0)).toHaveAttribute('data-state', 'bad');
		expect(screen.getByTestId('reading-label-0')).toHaveTextContent('G');
		expect(note(1)).toHaveAttribute('data-state', 'current');
		expect(screen.getByTestId('reading-announce')).toHaveTextContent('Wrong, it was G4');
	});

	it('answers from a physical keyboard with A to G, in either case', async () => {
		await draw();
		await fireEvent.keyDown(window, { key: 'g' });
		expect(note(0)).toHaveAttribute('data-state', 'ok');
		await fireEvent.keyDown(window, { key: 'C' });
		expect(note(1)).toHaveAttribute('data-state', 'ok');
	});

	it('ignores other keys, shortcuts and typing into a field', async () => {
		await draw();
		await fireEvent.keyDown(window, { key: 'h' });
		await fireEvent.keyDown(window, { key: 'Enter' });
		await fireEvent.keyDown(window, { key: 'g', ctrlKey: true });
		await fireEvent.keyDown(window, { key: 'g', metaKey: true });
		const field = document.createElement('input');
		document.body.appendChild(field);
		await fireEvent.keyDown(field, { key: 'g' });
		field.remove();
		expect(note(0)).toHaveAttribute('data-state', 'current');
	});

	it('moves the cursor to a tapped note and answers from there', async () => {
		await draw();
		await fireEvent.click(key('G'));
		await fireEvent.click(screen.getByTestId('reading-hit-0'));
		expect(note(0)).toHaveAttribute('data-state', 'current');
		await fireEvent.click(key('A')); // wrong, overwrites note 0 only
		expect(note(0)).toHaveAttribute('data-state', 'bad');
	});

	it('finishes with a score, then takes Again and starts over', async () => {
		await draw({ exercise: { ...treble, staves: ['G4h C5h C4h'] } });
		await fireEvent.click(key('G'));
		await fireEvent.click(key('A')); // wrong
		await fireEvent.click(key('C'));
		expect(screen.getByTestId('reading-score')).toHaveTextContent('2 of 3 read right');
		expect(screen.getByTestId('reading-done')).toBeInTheDocument();
		expect(key('G')).toBeDisabled();
		await fireEvent.click(screen.getByTestId('reading-again'));
		expect(screen.queryByTestId('reading-done')).toBeNull();
		expect(note(0)).toHaveAttribute('data-state', 'current');
		expect(screen.getByTestId('reading-progress').getAttribute('data-percent')).toBe('0');
	});

	it('offers the next exercise and the list on the end card', async () => {
		const onNext = vi.fn();
		const { onBack } = await draw({ exercise: { ...treble, staves: ['G4h'] }, onNext });
		await fireEvent.click(key('G'));
		await fireEvent.click(screen.getByTestId('reading-next-exercise'));
		expect(onNext).toHaveBeenCalledTimes(1);
		await fireEvent.click(screen.getByTestId('reading-back-to-list'));
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	it('starts over for another exercise', async () => {
		const { rerender } = await draw();
		await fireEvent.click(key('G'));
		await rerender({ exercise: ex(20, 1), onBack: vi.fn() });
		expect(screen.getByTestId('reading-progress').getAttribute('data-percent')).toBe('0');
	});
});

describe('ReadingDrill: MIDI', () => {
	it('shows no MIDI chip where Web MIDI does not exist', async () => {
		h.state = { kind: 'unsupported' };
		await draw();
		expect(screen.queryByTestId('reading-midi-chip')).toBeNull();
		expect(h.listen).not.toHaveBeenCalled();
	});

	it('asks to connect when the chip is tapped while disconnected', async () => {
		await draw();
		await fireEvent.click(screen.getByTestId('reading-midi-chip'));
		expect(h.connect).toHaveBeenCalledTimes(1);
		expect(screen.getByTestId('reading-dock')).toHaveAttribute('data-dock', 'keys');
	});

	it('swaps the keys for a thin "play the note" strip once a keyboard is connected', async () => {
		h.state = { kind: 'connected', deviceId: 'piano-1', deviceName: 'Piano' };
		await draw();
		expect(screen.getByTestId('reading-dock')).toHaveAttribute('data-dock', 'midi');
		expect(screen.getByTestId('reading-midi-strip')).toHaveTextContent('Play the highlighted note');
		expect(screen.queryByTestId('reading-answers')).toBeNull();
		expect(h.listen).toHaveBeenCalledWith('piano-1', expect.any(Function));
	});

	it('goes back to the keys with the Keys button, and the MIDI keyboard still answers', async () => {
		h.state = { kind: 'connected', deviceId: 'piano-1', deviceName: 'Piano' };
		await draw();
		await fireEvent.click(screen.getByTestId('reading-to-keys'));
		expect(screen.getByTestId('reading-answers')).toBeInTheDocument();
		const onNote = h.listen.mock.calls[0][1] as (midi: number) => void;
		onNote(67); // G4
		await screen.findByTestId('reading-note-1');
		expect(note(0)).toHaveAttribute('data-state', 'ok');
	});

	it('takes the right letter in any octave by default', async () => {
		h.state = { kind: 'connected', deviceId: 'piano-1', deviceName: 'Piano' };
		await draw();
		const onNote = h.listen.mock.calls[0][1] as (midi: number) => void;
		onNote(55); // G3, but note 0 is G4
		await screen.findByTestId('reading-note-1');
		expect(note(0)).toHaveAttribute('data-state', 'ok');
	});

	it('needs the exact pitch when the octave rule is switched to exact', async () => {
		h.state = { kind: 'connected', deviceId: 'piano-1', deviceName: 'Piano' };
		await draw({ octaveRule: 'exact' });
		const onNote = h.listen.mock.calls[0][1] as (midi: number) => void;
		onNote(55); // G3 is the wrong octave
		await screen.findByTestId('reading-note-1');
		expect(note(0)).toHaveAttribute('data-state', 'bad');
		onNote(72); // note 1 is C5 (72): exact pitch is right
		await screen.findByTestId('reading-note-2');
		expect(note(1)).toHaveAttribute('data-state', 'ok');
	});
});
