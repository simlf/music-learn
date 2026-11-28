import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RhythmExercise } from '$lib/homework/data/rhythmData';
import { setLocale } from '$lib/i18n/locale.svelte';

vi.mock('$lib/audio/audio', () => ({
	playClick: vi.fn(),
	ensureAudioReady: vi.fn(async () => {}),
	soundEnabled: () => true
}));

const { default: RhythmDrill } = await import('./RhythmDrill.svelte');

/** 120 BPM = 500 ms per beat. A 3/4 exercise: the bar length is all the drill reads from it. */
const exercise: RhythmExercise = {
	book: 'etude-du-rythme-1',
	page: 12,
	number: 64,
	timeSignature: '3/4',
	measures: ['e e e e e s s', 'q q q']
};

let clicks: boolean[];

function setPrefs(bpm: number, countInBars: number) {
	localStorage.setItem('music-learn:homework-prefs', JSON.stringify({ bpm, countInBars }));
}

function mount() {
	return render(RhythmDrill, { exercise, deps: { click: (a: boolean) => clicks.push(a) } });
}

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
	vi.useFakeTimers();
	clicks = [];
	localStorage.clear();
	setPrefs(120, 1);
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
	setLocale('en');
});

describe('RhythmDrill: the metronome', () => {
	it('is idle until Start, with nothing clicking', async () => {
		mount();
		expect(screen.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'false');
		await advance(2000);
		expect(clicks).toEqual([]);
	});

	it('counts in one bar of the exercise signature, then keeps clicking by the bar', async () => {
		mount();
		await fireEvent.click(screen.getByTestId('rhythm-start'));
		expect(clicks).toEqual([true]);
		expect(screen.getByTestId('rhythm-countin')).toHaveTextContent('3');
		await advance(500);
		expect(screen.getByTestId('rhythm-countin')).toHaveTextContent('2');
		await advance(1000);
		// Count-in over: the countdown is gone and the bars carry on, accent on each downbeat.
		expect(screen.queryByTestId('rhythm-countin')).toBeNull();
		await advance(3000);
		expect(clicks.slice(0, 9)).toEqual([true, false, false, true, false, false, true, false, false]);
		expect(screen.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'true');
	});

	it('never ends by itself, and Stop silences it', async () => {
		mount();
		await fireEvent.click(screen.getByTestId('rhythm-start'));
		await advance(60000);
		expect(screen.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'true');
		await fireEvent.click(screen.getByTestId('rhythm-stop'));
		const n = clicks.length;
		await advance(5000);
		expect(clicks.length).toBe(n);
		expect(screen.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'false');
		expect(screen.getByTestId('rhythm-start')).toBeInTheDocument();
	});

	it('starts straight on the bars with no count-in when asked', async () => {
		setPrefs(120, 0);
		mount();
		await fireEvent.click(screen.getByTestId('rhythm-start'));
		expect(screen.queryByTestId('rhythm-countin')).toBeNull();
		expect(clicks).toEqual([true]);
	});

	it('shows the pulse with one dot per beat of the bar and lights the current one', async () => {
		mount();
		await fireEvent.click(screen.getByTestId('rhythm-start'));
		expect(screen.getAllByTestId(/^beat-dot-/)).toHaveLength(3);
		expect(screen.getByTestId('beat-dot-0')).toHaveAttribute('data-active', 'true');
		await advance(500);
		expect(screen.getByTestId('beat-dot-1')).toHaveAttribute('data-active', 'true');
	});

	it('changes tempo while running and remembers the tempo and count-in', async () => {
		mount();
		await fireEvent.click(screen.getByTestId('rhythm-start'));
		await fireEvent.click(screen.getByRole('button', { name: 'Faster' }));
		expect(screen.getByTestId('metronome-bpm')).toHaveTextContent('125');
		expect(screen.getByRole('button', { name: '2 bars' })).toBeDisabled();
		await fireEvent.click(screen.getByTestId('rhythm-stop'));
		await fireEvent.click(screen.getByRole('button', { name: '2 bars' }));
		await advance(0);
		expect(JSON.parse(localStorage.getItem('music-learn:homework-prefs')!)).toEqual({
			bpm: 125,
			countInBars: 2
		});
	});

	it('stops clicking when the drill is closed', async () => {
		const view = mount();
		await fireEvent.click(screen.getByTestId('rhythm-start'));
		view.unmount();
		const n = clicks.length;
		await advance(5000);
		expect(clicks.length).toBe(n);
	});
});

describe('RhythmDrill: the rhythm stays hidden', () => {
	it('shows no notation, no tap pad and no score, idle or running', async () => {
		mount();
		const check = () => {
			expect(screen.queryByTestId('rhythm-notation')).toBeNull();
			expect(screen.queryByTestId('rhythm-tap')).toBeNull();
			expect(screen.queryByTestId('rhythm-result')).toBeNull();
			expect(screen.queryByTestId('rhythm-playhead')).toBeNull();
			expect(screen.getByTestId('rhythm-drill').querySelector('svg')).toBeNull();
		};
		check();
		await fireEvent.click(screen.getByTestId('rhythm-start'));
		await advance(1000);
		check();
	});

	it('tells the user to play it from the book, naming only the bar signature', () => {
		mount();
		const text = screen.getByTestId('rhythm-instruction').textContent ?? '';
		expect(text).toContain('book');
		expect(text).toContain('3/4');
		expect(text).not.toMatch(/eighth|sixteenth|quarter/i);
	});
});
