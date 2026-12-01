import type { NoteMessageEvent } from 'webmidi';
import { activeInput } from './webmidi';

/**
 * The note stream of the connected MIDI keyboard: the seam `midi.svelte.ts`
 * and `webmidi.ts` have documented since the connection phase ("attach
 * noteon listeners to the active input"). Kept as a separate, tiny module so
 * the connection state machine gains no note-level code.
 *
 * `listenNotes(id, handler)` calls `handler(midiNumber)` on every note-on
 * (note-on with velocity 0 is a note-off, which webmidi.js already reports as
 * one) and returns a function that stops listening. It returns a no-op when
 * the input is not there (not connected yet, unplugged), never throws.
 */
export function listenNotes(deviceId: string, onNote: (midi: number) => void): () => void {
	const input = activeInput(deviceId);
	if (!input) return () => {};
	const handler = (e: NoteMessageEvent): void => onNote(e.note.number);
	input.addListener('noteon', handler);
	return () => {
		try {
			input.removeListener('noteon', handler);
		} catch {
			// The device went away first: nothing left to detach.
		}
	};
}
