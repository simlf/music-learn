import type { Letter, StaffNote } from './notation';

/**
 * The note-reading drill's answer logic: a cursor over the exercise's notes
 * and one verdict per note. Pure functions over an immutable state, so the
 * rules are testable without a component.
 *
 * Product rules (captain's answers on the design review board):
 *  - A wrong answer is RECORDED, the right letter is shown under that note,
 *    and the cursor moves on. A reading drill must keep its flow; nothing
 *    waits for a retry.
 *  - On the note-name keys only the letter counts (the staff already fixes the
 *    octave). On a MIDI keyboard the octave rule is `MIDI_OCTAVE_RULE` below.
 */

/** How a MIDI key is matched: `any` takes the right letter in any octave, `exact` needs the exact pitch. */
export type MidiOctaveRule = 'any' | 'exact';

/**
 * The octave rule for MIDI answers. ONE constant on purpose: the owner had not
 * decided between the two when this shipped, so the default is `any` (reading
 * the note name is the skill; the staff fixes the octave) and switching to
 * `exact` is a one-word change that the tests cover for both values.
 */
export const MIDI_OCTAVE_RULE: MidiOctaveRule = 'any';

export type Verdict = 'ok' | 'bad';

export interface DrillState {
	/** Index of the note to read now; equals the note count once the exercise is finished. */
	cursor: number;
	/** One entry per note: null until answered. */
	results: (Verdict | null)[];
}

export function newDrill(count: number): DrillState {
	return { cursor: 0, results: new Array<Verdict | null>(count).fill(null) };
}

export function isFinished(state: DrillState): boolean {
	return state.cursor >= state.results.length;
}

function record(state: DrillState, verdict: Verdict): DrillState {
	const results = state.results.slice();
	results[state.cursor] = verdict;
	return { cursor: state.cursor + 1, results };
}

/** An answer from a note-name key. Only the letter counts. No-op when the exercise is finished. */
export function answerLetter(
	state: DrillState,
	notes: readonly Pick<StaffNote, 'letter'>[],
	letter: Letter
): DrillState {
	if (isFinished(state)) return state;
	return record(state, notes[state.cursor].letter === letter ? 'ok' : 'bad');
}

const PITCH_CLASS_LETTER: Record<number, Letter> = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };

/**
 * An answer from a MIDI key (note number, C4 = 60). With the `any` rule the key
 * is right when it is the note's letter in any octave; with `exact` it must be
 * the note's own MIDI number. A black key is never the letter of a natural note.
 */
export function answerMidi(
	state: DrillState,
	notes: readonly Pick<StaffNote, 'letter' | 'midi'>[],
	midi: number,
	rule: MidiOctaveRule = MIDI_OCTAVE_RULE
): DrillState {
	if (isFinished(state)) return state;
	const note = notes[state.cursor];
	const right =
		rule === 'exact' ? note.midi === midi : PITCH_CLASS_LETTER[((midi % 12) + 12) % 12] === note.letter;
	return record(state, right ? 'ok' : 'bad');
}

/** Moves the cursor to a note (tap a note to resume from it). Results are kept. Out of range clamps. */
export function jumpTo(state: DrillState, index: number): DrillState {
	const clamped = Math.max(0, Math.min(state.results.length, Math.trunc(index)));
	return clamped === state.cursor ? state : { ...state, cursor: clamped };
}

export function score(state: DrillState): { right: number; wrong: number; total: number } {
	let right = 0;
	let wrong = 0;
	for (const r of state.results) {
		if (r === 'ok') right++;
		else if (r === 'bad') wrong++;
	}
	return { right, wrong, total: state.results.length };
}
