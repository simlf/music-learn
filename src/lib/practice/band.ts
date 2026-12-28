import { Note } from 'tonal';
import { chromaOf } from '$lib/theory/interval';
import { spellChord } from '$lib/theory/chord';
import { compVoicing } from './compLoop';
import { BEATS_PER_BAR } from '$lib/audio/loopTiming';
import type { Bar, Feel } from './songBars';

/**
 * The band: the rhythm section's schedule for a bar range of a tune.
 *
 * Pure: this module says WHAT the band plays and WHEN, in beats, and owns no
 * clock and no sound (`$lib/audio/audio.ts`'s `startBand` plays it). Nothing
 * here grades or records anything.
 *
 * Every schedule opens with COUNT_IN_BEATS stick clicks, then one entry per
 * bar. Time (the drums) never stops. Bass and piano play only the chords the
 * player has in ink; on a chord still in pencil they lay out, which is also
 * what keeps the band from naming a chord the player was never asked.
 *
 * Feels: `swing` (ride and hi-hat foot, a walking bass that ends each chord on
 * an approach note a half step under the next root, piano stabs) and `bossa`
 * (shaker and a two-bar rim clave, root and fifth bass, piano on the same
 * pattern). A tune's `ballad` feel plays as swing, only slower. A tune with no
 * feel is medium swing.
 */

export const COUNT_IN_BEATS = 4;

export type BandFeel = 'swing' | 'bossa';

export type BandVoice = 'stick' | 'ride' | 'hat' | 'shaker' | 'rim' | 'bass' | 'piano';

export interface BandEvent {
	/** Beats from the first stick click. */
	beat: number;
	voice: BandVoice;
	/** How long the sound lasts, in beats. */
	beats: number;
	/** NormalRange 0..1. */
	velocity: number;
	/** Tone-ready ASCII pitches; bass and piano only. */
	pitches?: string[];
}

export interface BandChordSpan {
	symbol: string;
	startBeat: number;
	endBeat: number;
	/** Whether bass and piano play this chord (it is in ink and the band can voice it). */
	played: boolean;
}

export interface BandBar {
	/** Index in the tune. */
	bar: number;
	startBeat: number;
	endBeat: number;
	chords: BandChordSpan[];
}

export interface BandSchedule {
	feel: BandFeel;
	events: BandEvent[];
	bars: BandBar[];
	totalBeats: number;
}

/** The feel the band plays a tune in; a tune with none set is medium swing. */
export function bandFeel(feel: Feel | undefined): BandFeel {
	return feel === 'bossa' ? 'bossa' : 'swing';
}

/** The tempo a tune with no tempo of its own plays at: medium swing. */
export const DEFAULT_TUNE_BPM = 108;

export interface BandOptions {
	/** The whole tune's bars: the bass approaches the root of the bar after the range. */
	tune: readonly Bar[];
	/** First bar played (inclusive) and one past the last (exclusive). */
	from: number;
	to: number;
	feel: BandFeel;
	/** For each bar of the tune, whether each of its chords is in ink. */
	inInk: readonly (readonly boolean[])[];
}

interface ChordFacts {
	root: number;
	third: number;
	fifth: number;
}

/** Lowest bass note is E2 (MIDI 40), so every root lands between E2 and D#3. */
const BASS_LOW_MIDI = 40;

function bassPitch(chroma: number): string {
	const midi = BASS_LOW_MIDI + ((((chroma - 4) % 12) + 12) % 12);
	return Note.fromMidiSharps(midi);
}

function chordFacts(symbol: string): ChordFacts | null {
	const chord = spellChord(symbol);
	if (!chord.recognized) return null;
	const root = chromaOf(chord.root);
	if (root === undefined) return null;
	const chromaFor = (role: string, fallback: number): number => {
		const note = chord.notes.find((n) => n.role === role);
		return (note === undefined ? undefined : chromaOf(note.letter)) ?? (root + fallback) % 12;
	};
	return { root, third: chromaFor('third', 4), fifth: chromaFor('fifth', 7) };
}

function drums(feel: BandFeel, barIndex: number, startBeat: number): BandEvent[] {
	const events: BandEvent[] = [];
	if (feel === 'swing') {
		// Ride: quarter notes with the swung skip after beats 2 and 4; hi-hat foot on 2 and 4.
		for (const beat of [0, 1, 1.67, 2, 3, 3.67]) {
			events.push({
				beat: startBeat + beat,
				voice: 'ride',
				beats: 0.5,
				velocity: Number.isInteger(beat) ? 0.7 : 0.35
			});
		}
		for (const beat of [1, 3]) {
			events.push({ beat: startBeat + beat, voice: 'hat', beats: 0.15, velocity: 0.6 });
		}
		return events;
	}
	for (let step = 0; step < 8; step += 1) {
		events.push({
			beat: startBeat + step / 2,
			voice: 'shaker',
			beats: 0.2,
			velocity: step % 2 === 0 ? 0.5 : 0.28
		});
	}
	// The rim plays the son clave over two bars: 1, 2-and, 4 then 2, 3.
	for (const beat of barIndex % 2 === 0 ? [0, 1.5, 3] : [1, 2]) {
		events.push({ beat: startBeat + beat, voice: 'rim', beats: 0.12, velocity: 0.7 });
	}
	return events;
}

/**
 * Bass for one chord that lasts `length` beats from `start`: walking in swing
 * (root, third, fifth, then a note a half step under the next root; a
 * half-bar chord plays root then the approach), root and fifth in bossa.
 */
function bassLine(
	feel: BandFeel,
	facts: ChordFacts,
	nextRoot: number | undefined,
	start: number,
	length: number
): BandEvent[] {
	const note = (beat: number, chroma: number, beats: number): BandEvent => ({
		beat: start + beat,
		voice: 'bass',
		beats,
		velocity: 0.8,
		pitches: [bassPitch(chroma)]
	});
	if (feel === 'swing') {
		const approach = ((nextRoot ?? facts.root) + 11) % 12;
		return length > 2
			? [
					note(0, facts.root, 1),
					note(1, facts.third, 1),
					note(2, facts.fifth, 1),
					note(3, approach, 1)
				]
			: [note(0, facts.root, 1), note(1, approach, 1)];
	}
	return length > 2
		? [
				note(0, facts.root, 1.5),
				note(1.5, facts.fifth, 0.5),
				note(2, facts.root, 1.5),
				note(3.5, facts.fifth, 0.5)
			]
		: [note(0, facts.root, 1.5), note(1.5, facts.fifth, 0.5)];
}

function pianoBeats(feel: BandFeel, barIndex: number, length: number): number[] {
	if (feel === 'swing') return length > 2 ? [0, 1.67] : [0];
	if (length > 2) return barIndex % 2 === 0 ? [0, 1.5, 3] : [1, 2.5];
	return [0, 1.5];
}

/** The band's schedule for bars [from, to) of the tune. An empty or inverted range gives only the count-in. */
export function bandSchedule(options: BandOptions): BandSchedule {
	const { tune, feel } = options;
	const from = Math.max(0, Math.floor(options.from));
	const to = Math.min(tune.length, Math.floor(options.to));
	const events: BandEvent[] = [];
	for (let click = 0; click < COUNT_IN_BEATS; click += 1) {
		events.push({ beat: click, voice: 'stick', beats: 0.05, velocity: click === 0 ? 1 : 0.75 });
	}

	const bars: BandBar[] = [];
	let upper: string[] = [];
	for (let index = from; index < to; index += 1) {
		const startBeat = COUNT_IN_BEATS + (index - from) * BEATS_PER_BAR;
		const bar = tune[index];
		const length = BEATS_PER_BAR / bar.length;
		events.push(...drums(feel, index, startBeat));

		const chords: BandChordSpan[] = bar.map((symbol, position) => {
			const chordStart = startBeat + position * length;
			const facts = chordFacts(symbol);
			const voicing = compVoicing(symbol, upper);
			const played = options.inInk[index]?.[position] === true && facts !== null && voicing !== null;
			if (played && facts !== null && voicing !== null) {
				const next =
					bar[position + 1] ?? tune[(index + 1) % tune.length]?.[0] ?? symbol;
				events.push(...bassLine(feel, facts, chordFacts(next)?.root, chordStart, length));
				const stab = voicing.pitches.slice(1);
				upper = stab;
				for (const beat of pianoBeats(feel, index, length)) {
					events.push({
						beat: chordStart + beat,
						voice: 'piano',
						beats: feel === 'swing' ? 0.6 : 0.5,
						velocity: 0.5,
						pitches: stab
					});
				}
			}
			return { symbol, startBeat: chordStart, endBeat: chordStart + length, played };
		});
		bars.push({ bar: index, startBeat, endBeat: startBeat + BEATS_PER_BAR, chords });
	}

	events.sort((a, b) => a.beat - b.beat);
	return {
		feel,
		events,
		bars,
		totalBeats: COUNT_IN_BEATS + bars.length * BEATS_PER_BAR
	};
}

/** What the screen is told, beat by beat, while the band plays. */
export type BandCueTag = { kind: 'count'; n: number } | { kind: 'bar'; bar: number };

/** A cue for each stick click (n = 1 to 4) and for the start of each bar. */
export function bandCues(schedule: BandSchedule): { beat: number; tag: BandCueTag }[] {
	const cues: { beat: number; tag: BandCueTag }[] = [];
	for (let click = 0; click < COUNT_IN_BEATS; click += 1) {
		cues.push({ beat: click, tag: { kind: 'count', n: click + 1 } });
	}
	for (const bar of schedule.bars) cues.push({ beat: bar.startBeat, tag: { kind: 'bar', bar: bar.bar } });
	return cues;
}
