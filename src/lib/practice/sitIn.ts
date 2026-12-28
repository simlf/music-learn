import type { BandSchedule } from './band';

/**
 * Sit in: a timed pass with the band. Each chord in ink must be down before
 * its bars end; the result is how many were. Writes no review grade and is
 * never scheduled, like the comping loop (the practice cards are not read or
 * written here). A miss loses nothing: the only consequence of a late chord is
 * the count.
 *
 * Only chords in ink are asked. A chord in pencil is one the band lays out on,
 * so asking it would test a chord the player has not learned.
 */

/** The tempo marks a tune can earn, slowest first. */
export const TEMPO_MARKS = [
	{ id: 'ballad', bpm: 80 },
	{ id: 'medium', bpm: 108 },
	{ id: 'up', bpm: 144 }
] as const;

export type TempoMarkId = (typeof TEMPO_MARKS)[number]['id'];

export function tempoMark(id: TempoMarkId): (typeof TEMPO_MARKS)[number] {
	return TEMPO_MARKS.find((mark) => mark.id === id) ?? TEMPO_MARKS[1];
}

/** One chord the player has to play: the span of bars it holds, in beats from the first stick click (the band's own clock). */
export interface SitInWindow {
	symbol: string;
	/** Index in the tune of the first and last bar this chord sounds in. */
	fromBar: number;
	toBar: number;
	startBeat: number;
	endBeat: number;
}

/**
 * The chords asked over a schedule: every played chord, a chord repeated
 * across adjacent bars joined into one window that ends when its last bar
 * does. The window opens when its first bar does.
 */
export function sitInWindows(schedule: BandSchedule): SitInWindow[] {
	const windows: SitInWindow[] = [];
	let previous: SitInWindow | undefined;
	for (const bar of schedule.bars) {
		for (const chord of bar.chords) {
			if (!chord.played) {
				previous = undefined;
				continue;
			}
			if (previous !== undefined && previous.symbol === chord.symbol && previous.endBeat === chord.startBeat) {
				previous.toBar = bar.bar;
				previous.endBeat = chord.endBeat;
				continue;
			}
			previous = {
				symbol: chord.symbol,
				fromBar: bar.bar,
				toBar: bar.bar,
				startBeat: chord.startBeat,
				endBeat: chord.endBeat
			};
			windows.push(previous);
		}
	}
	return windows;
}

export interface SitInCue {
	/** Beats from the first stick click. */
	beat: number;
	kind: 'open' | 'close';
	window: number;
}

/**
 * The cues the surface is told about, in order: each window opens at its
 * first bar. It closes at its last bar's end, except where the next window
 * opens on that very beat, where the opening closes it (two cues on one beat
 * would race).
 */
export function sitInCues(windows: readonly SitInWindow[]): SitInCue[] {
	return windows.flatMap((window, index) => {
		const cues: SitInCue[] = [{ beat: window.startBeat, kind: 'open', window: index }];
		if (windows[index + 1]?.startBeat !== window.endBeat) {
			cues.push({ beat: window.endBeat, kind: 'close', window: index });
		}
		return cues;
	});
}

export interface SitInRun {
	asked: number;
	inTime: number;
	/** The window open right now, or null between chords. */
	open: number | null;
	/** Whether the open window's chord is already down. */
	down: boolean;
}

export type SitInEvent = { kind: 'open'; window: number } | { kind: 'down' } | { kind: 'close' };

export function startSitIn(asked: number): SitInRun {
	return { asked, inTime: 0, open: null, down: false };
}

/**
 * Advances the run. A chord counts only when it goes down while its window is
 * open, and only once; a chord played after its window closed, or before any
 * opened, changes nothing.
 */
export function sitInStep(run: SitInRun, event: SitInEvent): SitInRun {
	switch (event.kind) {
		case 'open':
			return { ...run, open: event.window, down: false };
		case 'down':
			return run.open === null || run.down ? run : { ...run, inTime: run.inTime + 1, down: true };
		case 'close':
			return { ...run, open: null, down: false };
	}
}

export interface MarkAttempt {
	/** Every bar of the tune is in ink. */
	tuneFullyInk: boolean;
	/** The pass covered the whole chorus: bar 0 through the last bar. */
	wholeChorus: boolean;
	run: Pick<SitInRun, 'asked' | 'inTime'>;
}

/**
 * A whole chorus with every chord in time, on a tune fully in ink, earns the
 * tempo mark. Anything less earns nothing and takes nothing away.
 */
export function earnsMark(attempt: MarkAttempt): boolean {
	return (
		attempt.tuneFullyInk &&
		attempt.wholeChorus &&
		attempt.run.asked > 0 &&
		attempt.run.inTime === attempt.run.asked
	);
}
