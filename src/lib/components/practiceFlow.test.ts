import { render, screen, fireEvent, cleanup, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PracticeChordDrill from './PracticeChordDrill.svelte';
import PracticeIntervalDrill from './PracticeIntervalDrill.svelte';
import { FLOW_ADVANCE_MS, PACE_KEY, getPace, setPace } from '$lib/practice/pace';

/**
 * Flow pace (MUL-24 part faster-answers): a chord checks itself once as many
 * keys are down as it has notes, and a right answer moves on after about 1.3
 * seconds with no Next tap. Step keeps Check and Next. Cm7 = C, E♭, G, B♭.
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

function seePlay(onComplete = vi.fn()) {
	render(PracticeChordDrill, { props: { symbol: 'Cm7', mode: 'see-play', onComplete } });
	return onComplete;
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(Math, 'random').mockReturnValue(0);
	localStorage.removeItem(PACE_KEY);
	playChordMock.mockClear();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('pace setting', () => {
	it('defaults to flow and reads back what settings wrote', () => {
		expect(getPace()).toBe('flow');
		setPace('step');
		expect(getPace()).toBe('step');
	});
});

describe('Flow: see-play chord', () => {
	it('takes four taps for a four-note chord: grades at the fourth key, names the notes, sounds the chord, moves on after 1.3 s', async () => {
		const onComplete = seePlay();
		expect(screen.queryByRole('button', { name: 'Check' })).not.toBeInTheDocument();

		await tapKey('C');
		await tapKey('D♯');
		await tapKey('G');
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

	it('marks a wrong key, then lifts it while the right keys stay, and waits for Next', async () => {
		const onComplete = seePlay();
		await tapKey('C');
		await tapKey('D');
		await tapKey('G');
		await tapKey('A♯');

		expect(screen.getByTestId('chord-drill-incorrect')).toBeInTheDocument();
		expect(document.querySelectorAll('.piano-keyboard__key--wrong').length).toBeGreaterThan(0);

		vi.advanceTimersByTime(1000);
		expect(await screen.findByTestId('chord-drill-incorrect')).toBeInTheDocument();
		expect(document.querySelectorAll('.piano-keyboard__key--wrong')).toHaveLength(0);
		expect(document.querySelector('.piano-keyboard__key--root')).toBeInTheDocument();

		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 3);
		expect(onComplete).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(false);
	});

	it('Show me marks the keys and grades Again, reported as hinted', async () => {
		const onComplete = seePlay();
		await fireEvent.click(screen.getByRole('button', { name: 'Show me' }));

		expect(screen.getByTestId('chord-drill-incorrect')).toBeInTheDocument();
		expect(document.querySelector('.piano-keyboard__key--root')).toBeInTheDocument();
		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 3);
		expect(onComplete).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(false, true);
	});

	it('reports a right answer given after the keyboard hint rung as hinted, and not after the family rung', async () => {
		const onComplete = seePlay();
		const ladder = screen.getByTestId('hint-ladder');
		await fireEvent.click(within(ladder).getByRole('button'));
		for (const key of ['C', 'D♯', 'G', 'A♯']) await tapKey(key);
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(onComplete).toHaveBeenLastCalledWith(true);
		cleanup();

		const second = seePlay();
		const ladder2 = screen.getByTestId('hint-ladder');
		for (let rung = 0; rung < 3; rung++) {
			await fireEvent.click(within(ladder2).getByRole('button'));
		}
		for (const key of ['C', 'D♯', 'G', 'A♯']) await tapKey(key);
		vi.advanceTimersByTime(FLOW_ADVANCE_MS);
		expect(second).toHaveBeenCalledExactlyOnceWith(true, true);
	});
});

describe('Flow: multiple-choice families', () => {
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
});

describe('Step pace keeps Check and Next', () => {
	beforeEach(() => setPace('step'));

	it('needs Check, then Next, and never advances by itself', async () => {
		const onComplete = seePlay();
		for (const key of ['C', 'D♯', 'G', 'A♯']) await tapKey(key);
		expect(screen.queryByTestId('chord-drill-feedback')).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Show me' })).not.toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Check' }));
		vi.advanceTimersByTime(FLOW_ADVANCE_MS * 3);
		expect(onComplete).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
		expect(onComplete).toHaveBeenCalledExactlyOnceWith(true);
	});
});
