import { render, screen, fireEvent, cleanup, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PracticeChordDrill from './PracticeChordDrill.svelte';
import PracticeIntervalDrill from './PracticeIntervalDrill.svelte';
import PracticeDegreeDrill from './PracticeDegreeDrill.svelte';
import ChordScaleDrill from './ChordScaleDrill.svelte';
import { FLOW_ADVANCE_MS, FLOW_LIFT_MS, PACE_KEY, getPace, setPace } from '$lib/practice/pace';

/**
 * Flow pace (MUL-24 part faster-answers): a chord checks itself once as many
 * keys are down as it has notes, and a right answer moves on after about 1.3
 * seconds with no Next tap. Step, the approved plan's default, keeps Check and
 * Next. Cm7 = C, E♭, G, B♭.
 */

const playChordMock = vi.fn();
vi.mock('$lib/audio/audio', () => ({
	playChord: (...args: unknown[]) => playChordMock(...args),
	playNote: vi.fn(),
	ensureAudioReady: async () => {}
}));

async function tapKey(label: string) {
	await fireEvent.click(screen.getAllByRole('button', { name: new RegExp(`^${label} key`) })[0]);
}

async function tapAll(labels: string[]) {
	for (const label of labels) await tapKey(label);
}

const CM7 = ['C', 'D♯', 'G', 'A♯'];

function seePlay(onComplete = vi.fn()) {
	render(PracticeChordDrill, { props: { symbol: 'Cm7', mode: 'see-play', onComplete } });
	return onComplete;
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(Math, 'random').mockReturnValue(0);
	localStorage.removeItem(PACE_KEY);
	setPace('flow');
	playChordMock.mockClear();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('pace setting', () => {
	it('defaults to step, the approved plan\'s staged value, and reads back what settings wrote', () => {
		localStorage.removeItem(PACE_KEY);
		expect(getPace()).toBe('step');
		setPace('flow');
		expect(getPace()).toBe('flow');
	});
});

describe('Flow: see-play chord', () => {
	it('takes four taps for a four-note chord: grades at the fourth key, names the notes, sounds the chord, moves on after 1.3 s', async () => {
		const onComplete = seePlay();
		expect(screen.queryByRole('button', { name: 'Check' })).not.toBeInTheDocument();

		await tapAll(CM7.slice(0, 3));
		expect(screen.queryByTestId('chord-drill-feedback')).not.toBeInTheDocument();
		await tapKey('A♯');

		expect(screen.getByTestId('chord-drill-correct')).toBeInTheDocument();
		expect(screen.getByTestId('chord-drill-notes').textContent).toBe('C E♭ G B♭');
		expect(document.querySelector('.piano-keyboard__key--root')).toBeInTheDocument();
		expect(document.querySelector('.piano-keyboard__key--seventh')).toBeInTheDocument();
		expect(playChordMock).toHaveBeenCalledExactlyOnceWith(['C', 'E♭', 'G', 'B♭']);
		expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();

		vi.advanceTimersByTime(FLOW_ADVANCE_MS - 1);
		expect(onComplete).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
	});

	it('marks a wrong last key, lifts it while the right keys stay down, and lets the user finish the chord', async () => {
		const onComplete = seePlay();
		await tapAll(['C', 'D', 'G', 'A♯']);

		// Marked at once, still unanswered, the keyboard live, the right keys down.
		expect(screen.getByTestId('chord-drill-keys-stay')).toBeInTheDocument();
		expect(screen.queryByTestId('chord-drill-feedback')).not.toBeInTheDocument();
		expect(document.querySelectorAll('.piano-keyboard__key--wrong').length).toBeGreaterThan(0);

		vi.advanceTimersByTime(FLOW_LIFT_MS);
		await vi.advanceTimersByTimeAsync(0);
		expect(document.querySelectorAll('.piano-keyboard__key--wrong')).toHaveLength(0);
		expect(screen.getAllByRole('button', { name: 'C key, selected' }).length).toBeGreaterThan(0);
		expect(screen.getAllByRole('button', { name: 'G key, selected' }).length).toBeGreaterThan(0);
		expect(screen.getAllByRole('button', { name: 'A♯ key, selected' }).length).toBeGreaterThan(0);
		expect(screen.queryAllByRole('button', { name: 'D key, selected' })).toHaveLength(0);

		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 3);
		expect(onComplete).not.toHaveBeenCalled();

		await tapKey('D♯');
		// The finished chord shows its notes, not a second "Incorrect" or an insight line.
		expect(screen.queryByTestId('chord-drill-incorrect')).not.toBeInTheDocument();
		expect(screen.getByTestId('chord-drill-notes').textContent).toBe('C E♭ G B♭');
		expect(playChordMock).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(false);
	});

	it('Show me marks the keys, names the notes without calling it Incorrect, grades Again and waits for Next', async () => {
		const onComplete = seePlay();
		await fireEvent.click(screen.getByRole('button', { name: 'Show me' }));

		expect(screen.queryByTestId('chord-drill-incorrect')).not.toBeInTheDocument();
		expect(screen.getByTestId('chord-drill-notes').textContent).toBe('C E♭ G B♭');
		expect(document.querySelector('.piano-keyboard__key--root')).toBeInTheDocument();
		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 3);
		expect(onComplete).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(false, true);
	});

	it('reports a right answer given after the keyboard hint rung as hinted, and not after the family rung', async () => {
		const first = seePlay();
		const ladder = screen.getByTestId('hint-ladder');
		await fireEvent.click(within(ladder).getByRole('button'));
		await tapAll(CM7);
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(first).toHaveBeenCalledExactlyOnceWith(true);
		cleanup();

		const second = seePlay();
		const ladder2 = screen.getByTestId('hint-ladder');
		for (let rung = 0; rung < 3; rung++) {
			await fireEvent.click(within(ladder2).getByRole('button'));
		}
		await tapAll(CM7);
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(second).toHaveBeenCalledExactlyOnceWith(true, true);
	});

	it('ignores a keyboard rung opened after the answer was right', async () => {
		const onComplete = seePlay();
		await tapAll(CM7);
		const ladder = screen.getByTestId('hint-ladder');
		for (let rung = 0; rung < 3; rung++) {
			await fireEvent.click(within(ladder).getByRole('button'));
		}
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
	});
});

describe('Flow: multiple-choice and one-tap families', () => {
	it('moves a right chord choice on after 1.3 s with no Next, and keeps Next after a wrong choice', async () => {
		const onComplete = vi.fn();
		render(PracticeChordDrill, { props: { symbol: 'Cm7', onComplete } });
		await fireEvent.click(screen.getByRole('button', { name: 'Answer: Cm7' }));
		expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
		cleanup();

		const wrongComplete = vi.fn();
		render(PracticeChordDrill, { props: { symbol: 'Cm7', onComplete: wrongComplete } });
		const choices = within(screen.getByTestId('choice-grid')).getAllByRole('button');
		await fireEvent.click(choices.find((b) => b.textContent?.trim() !== 'Cm7')!);
		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 2);
		expect(wrongComplete).not.toHaveBeenCalled();
		expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
	});

	it('moves a right interval choice on by itself, and keeps Next after a wrong one', async () => {
		// Math.random() = 0 draws root C and the identification direction.
		const onComplete = vi.fn();
		render(PracticeIntervalDrill, { props: { short: 'm3', onComplete } });
		await fireEvent.click(screen.getByRole('button', { name: 'Answer: m3' }));
		expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
		cleanup();

		const wrongComplete = vi.fn();
		render(PracticeIntervalDrill, { props: { short: 'm3', onComplete: wrongComplete } });
		const grid = screen.getByTestId('interval-choice-grid');
		const wrong = within(grid)
			.getAllByRole('button')
			.find((b) => b.getAttribute('aria-label') !== 'Answer: m3');
		await fireEvent.click(wrong!);
		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 2);
		expect(wrongComplete).not.toHaveBeenCalled();
		expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
	});

	it('moves a right scale-degree key tap on by itself, and keeps Next after a wrong tap', async () => {
		// Degree 1 is always asked as "play the note": degree 1 of C is C.
		const onComplete = vi.fn();
		render(PracticeDegreeDrill, { props: { tonic: 'C', degree: 1, onComplete } });
		await tapKey('C');
		expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
		cleanup();

		const wrongComplete = vi.fn();
		render(PracticeDegreeDrill, { props: { tonic: 'C', degree: 1, onComplete: wrongComplete } });
		await tapKey('D');
		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 2);
		expect(wrongComplete).not.toHaveBeenCalled();
		expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
	});

	it('moves a right chord-scale tap on by itself, and keeps Next after a wrong tap', async () => {
		// Dm7 (D dorian): F♯ is outside the scale (right), D is a chord tone (wrong).
		const onComplete = vi.fn();
		render(ChordScaleDrill, { props: { symbol: 'Dm7', onComplete } });
		await tapKey('F♯');
		expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
		cleanup();

		const wrongComplete = vi.fn();
		render(ChordScaleDrill, { props: { symbol: 'Dm7', onComplete: wrongComplete } });
		await tapKey('D');
		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 2);
		expect(wrongComplete).not.toHaveBeenCalled();
		expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
	});
});

describe('Step pace keeps Check and Next', () => {
	beforeEach(() => setPace('step'));

	it('needs Check, then Next, and never advances by itself', async () => {
		const onComplete = seePlay();
		await tapAll(CM7);
		expect(screen.queryByTestId('chord-drill-feedback')).not.toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Check' }));
		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 3);
		expect(onComplete).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
	});

	it('offers Show me beside Check, and Show me grades Again', async () => {
		const onComplete = seePlay();
		expect(screen.getByRole('button', { name: 'Check' })).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
		expect(screen.queryByTestId('chord-drill-incorrect')).not.toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(false, true);
	});

	it('does not grade four wrong keys until Check', async () => {
		seePlay();
		await tapAll(['C', 'D', 'G', 'A♯']);
		expect(screen.queryByTestId('chord-drill-keys-stay')).not.toBeInTheDocument();
		expect(screen.queryByTestId('chord-drill-feedback')).not.toBeInTheDocument();
	});
});
