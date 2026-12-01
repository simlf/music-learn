/**
 * A drift-free metronome scheduler with an injectable clock, so the whole
 * timing contract is unit-tested with fake time and no audio.
 *
 * Beats sit on an IDEAL grid (`startMs + n * beatMs`). Each tick is a timer
 * aimed at the next grid point, and the beat handed to `onBeat` carries its
 * IDEAL time, not the time the timer happened to fire, so timer jitter never
 * accumulates. Only the audible click can be a few ms late.
 *
 * The metronome is endless: an optional count-in, then `beatsPerBar` beats per
 * bar (accent on the first) until `stop()`. It knows nothing about any
 * exercise, so nothing it reports can give a rhythm away.
 *
 * Sound is not this module's business: `click` is injected (the app wires it
 * to the single audio engine's `playClick`).
 */

export interface MetronomeBeatEvent {
	/** 0-based beat number since start, count-in included. */
	index: number;
	accent: boolean;
	/** The ideal time of this beat on the clock's timeline (ms). */
	timeMs: number;
	/** True while the beat belongs to the count-in. */
	countIn: boolean;
}

export interface MetronomeDeps {
	now: () => number;
	setTimer: (fn: () => void, ms: number) => unknown;
	clearTimer: (handle: unknown) => void;
	click: (accent: boolean) => void;
	onBeat?: (event: MetronomeBeatEvent) => void;
}

export interface StartOptions {
	bpm: number;
	/** Beats per bar, accent on the first. Default 4. */
	beatsPerBar?: number;
	/** Count-in clicks before the bars start. Accented every `beatsPerBar` beats. */
	countInBeats?: number;
	/**
	 * Bar lengths, in beats, that the bars cycle through after the count-in
	 * (an exercise that changes time signature: 3, 4, 3, 2...). The accent then
	 * follows these bars instead of a fixed `beatsPerBar`, and the cycle's total
	 * is how long a pass through the exercise lasts.
	 */
	barPattern?: number[];
}

export interface Metronome {
	start: (options: StartOptions) => void;
	stop: () => void;
	/** Changes tempo from the next beat on, keeping the grid continuous. */
	setBpm: (bpm: number) => void;
	isRunning: () => boolean;
}

export function createMetronome(deps: MetronomeDeps): Metronome {
	let running = false;
	let timer: unknown = null;
	let token = 0;

	let anchorMs = 0;
	let anchorIndex = 0;
	let beatMs = 0;
	let nextIndex = 0;
	let beatsPerBar = 4;
	let countIn = 0;
	/** Downbeat flags over one cycle of the bar pattern, or null for a fixed bar length. */
	let downbeats: boolean[] | null = null;

	function timeOf(index: number): number {
		return anchorMs + (index - anchorIndex) * beatMs;
	}

	function scheduleNext(myToken: number): void {
		const wait = Math.max(0, timeOf(nextIndex) - deps.now());
		timer = deps.setTimer(() => tick(myToken), wait);
	}

	function tick(myToken: number): void {
		if (myToken !== token || !running) return;
		const inCountIn = nextIndex < countIn;
		const position = inCountIn ? nextIndex : nextIndex - countIn;
		const accent = inCountIn || !downbeats ? position % beatsPerBar === 0 : downbeats[position % downbeats.length];
		deps.click(accent);
		deps.onBeat?.({ index: nextIndex, accent, timeMs: timeOf(nextIndex), countIn: inCountIn });
		if (myToken !== token || !running) return;
		nextIndex += 1;
		scheduleNext(myToken);
	}

	function stop(): void {
		token += 1;
		running = false;
		if (timer !== null) deps.clearTimer(timer);
		timer = null;
	}

	return {
		start(opts) {
			stop();
			if (!Number.isFinite(opts.bpm) || opts.bpm <= 0) return;
			beatMs = 60000 / opts.bpm;
			beatsPerBar = Math.max(1, Math.floor(opts.beatsPerBar ?? 4));
			countIn = Math.max(0, Math.floor(opts.countInBeats ?? 0));
			const bars = (opts.barPattern ?? []).map((n) => Math.floor(n)).filter((n) => n >= 1);
			downbeats = bars.length > 0 ? bars.flatMap((n) => Array.from({ length: n }, (_, i) => i === 0)) : null;
			running = true;
			token += 1;
			anchorMs = deps.now();
			anchorIndex = 0;
			nextIndex = 0;
			tick(token);
		},
		stop,
		setBpm(bpm) {
			if (!running || nextIndex === 0) return;
			if (!Number.isFinite(bpm) || bpm <= 0) return;
			// Re-anchor at the beat just played so the grid stays continuous, then
			// re-aim the pending timer: the new tempo applies from the NEXT beat.
			const last = nextIndex - 1;
			anchorMs = timeOf(last);
			anchorIndex = last;
			beatMs = 60000 / bpm;
			if (timer !== null) deps.clearTimer(timer);
			scheduleNext(token);
		},
		isRunning: () => running
	};
}
