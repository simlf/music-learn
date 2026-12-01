/**
 * Where a metronome beat falls in an exercise, for the drill's beat dots and
 * its (opt-in) correction cursor. The metronome is endless, so the exercise
 * simply repeats: beat N after the count-in is beat `N mod totalBeats` of the
 * written rhythm.
 */
import type { ParsedRhythm } from './rhythmParse';

export interface Pulse {
	/** Beat counted from the start of the exercise, 0 <= passBeat < totalBeats. */
	passBeat: number;
	/** Index of the bar this beat falls in. */
	measure: number;
	/** How many beats that bar has (the dots to show). */
	barBeats: number;
	/** Beat inside the bar, 0 for the downbeat. */
	beatInBar: number;
}

/** `beat` is counted from the first beat after the count-in. */
export function pulseAt(rhythm: ParsedRhythm, beat: number): Pulse {
	const total = Math.max(1, Math.round(rhythm.totalBeats));
	const passBeat = ((Math.floor(beat) % total) + total) % total;
	let measure = rhythm.measures.findIndex((m) => passBeat < m.startBeat + m.beats);
	if (measure < 0) measure = rhythm.measures.length - 1;
	const bar = rhythm.measures[measure];
	return {
		passBeat,
		measure,
		barBeats: bar ? Math.max(1, Math.round(bar.beats)) : 4,
		beatInBar: bar ? Math.min(Math.floor(passBeat - bar.startBeat), Math.round(bar.beats) - 1) : 0
	};
}
