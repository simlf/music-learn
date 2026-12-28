/**
 * Answer pace: Flow (the default) or Step.
 *
 * Flow grades a chord the moment as many keys are down as it has notes and
 * moves on by itself after a right answer. Step is the older Check and Next
 * taps. One preference, read once when a question mounts, so a question never
 * changes pace halfway through.
 */
export type Pace = 'flow' | 'step';

export const PACE_KEY = 'music-learn:pace';

/** Long enough to read the named notes and hear the chord, short enough to keep the rhythm. */
export const FLOW_ADVANCE_MS = 1300;

/** A wrong key stays marked this long before it lifts off the board. */
export const FLOW_LIFT_MS = 700;

export function getPace(): Pace {
	try {
		return localStorage.getItem(PACE_KEY) === 'step' ? 'step' : 'flow';
	} catch {
		return 'flow';
	}
}

export function setPace(pace: Pace): void {
	try {
		localStorage.setItem(PACE_KEY, pace);
	} catch {
		// Storage disabled: the choice lasts until reload at most.
	}
}

/** Runs `advance` after FLOW_ADVANCE_MS; the returned function cancels it. */
export function scheduleFlowAdvance(advance: () => void): () => void {
	const handle = setTimeout(advance, FLOW_ADVANCE_MS);
	return () => clearTimeout(handle);
}
