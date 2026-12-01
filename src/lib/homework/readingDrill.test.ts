import { describe, expect, it } from 'vitest';
import { parseStaffLine } from './notation';
import {
	MIDI_OCTAVE_RULE,
	answerLetter,
	answerMidi,
	isFinished,
	jumpTo,
	newDrill,
	score
} from './readingDrill';

const notes = parseStaffLine('G4h C5h C4h');

describe('reading drill: answering with a note-name key', () => {
	it('records a right letter and moves on', () => {
		const s = answerLetter(newDrill(3), notes, 'G');
		expect(s.cursor).toBe(1);
		expect(s.results).toEqual(['ok', null, null]);
	});

	it('records a wrong letter, moves on and keeps the flow (no retry)', () => {
		let s = answerLetter(newDrill(3), notes, 'D');
		expect(s.results[0]).toBe('bad');
		expect(s.cursor).toBe(1);
		s = answerLetter(s, notes, 'C');
		expect(s.results).toEqual(['bad', 'ok', null]);
	});

	it('does not mutate the previous state', () => {
		const first = newDrill(3);
		answerLetter(first, notes, 'G');
		expect(first).toEqual({ cursor: 0, results: [null, null, null] });
	});

	it('finishes after the last note and ignores further answers', () => {
		let s = newDrill(3);
		for (const l of ['G', 'C', 'C'] as const) s = answerLetter(s, notes, l);
		expect(isFinished(s)).toBe(true);
		expect(answerLetter(s, notes, 'A')).toBe(s);
		expect(answerMidi(s, notes, 60)).toBe(s);
		expect(score(s)).toEqual({ right: 3, wrong: 0, total: 3 });
	});
});

describe('reading drill: answering with a MIDI key', () => {
	it('defaults to the octave-free rule', () => {
		expect(MIDI_OCTAVE_RULE).toBe('any');
	});

	it('accepts the right letter in any octave under the "any" rule', () => {
		// First note is G4 (67). G3 (55) and G5 (79) are still G.
		for (const midi of [55, 67, 79]) {
			expect(answerMidi(newDrill(3), notes, midi, 'any').results[0]).toBe('ok');
		}
	});

	it('needs the exact pitch under the "exact" rule', () => {
		expect(answerMidi(newDrill(3), notes, 67, 'exact').results[0]).toBe('ok');
		expect(answerMidi(newDrill(3), notes, 55, 'exact').results[0]).toBe('bad');
		expect(answerMidi(newDrill(3), notes, 79, 'exact').results[0]).toBe('bad');
	});

	it('marks the wrong letter wrong under both rules', () => {
		for (const rule of ['any', 'exact'] as const) {
			expect(answerMidi(newDrill(3), notes, 62, rule).results[0]).toBe('bad'); // D4
		}
	});

	it('never takes a black key for a natural note', () => {
		expect(answerMidi(newDrill(3), notes, 66, 'any').results[0]).toBe('bad'); // F#4 is not G
		expect(answerMidi(newDrill(3), notes, 68, 'any').results[0]).toBe('bad'); // G#4 is not G
	});

	it('uses the module default when no rule is passed', () => {
		expect(answerMidi(newDrill(3), notes, 55).results[0]).toBe(MIDI_OCTAVE_RULE === 'any' ? 'ok' : 'bad');
	});
});

describe('reading drill: moving and scoring', () => {
	it('jumps to a tapped note, keeping the results, and clamps out-of-range indexes', () => {
		let s = answerLetter(newDrill(3), notes, 'G');
		s = jumpTo(s, 0);
		expect(s.cursor).toBe(0);
		expect(s.results[0]).toBe('ok');
		expect(jumpTo(s, -4).cursor).toBe(0);
		expect(jumpTo(s, 99).cursor).toBe(3);
		expect(jumpTo(s, 0)).toBe(s);
	});

	it('answering after a jump overwrites that note only', () => {
		let s = answerLetter(newDrill(3), notes, 'D'); // bad
		s = answerLetter(s, notes, 'C');
		s = jumpTo(s, 0);
		s = answerLetter(s, notes, 'G');
		expect(s.results).toEqual(['ok', 'ok', null]);
		expect(s.cursor).toBe(1);
	});

	it('counts right and wrong', () => {
		let s = newDrill(3);
		s = answerLetter(s, notes, 'G');
		s = answerLetter(s, notes, 'A');
		expect(score(s)).toEqual({ right: 1, wrong: 1, total: 3 });
	});
});
