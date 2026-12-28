import { describe, expect, it } from 'vitest';
import { Note } from 'tonal';
import { bandCues, bandFeel, bandSchedule, type BandEvent, type BandVoice } from './band';
import type { Bar } from './songBars';

/**
 * Intent: the approved plan's band (MUL-24, part band-and-sit-in): four stick
 * clicks, then time, a bass line and piano comping, in swing and in bossa; it
 * plays only chords in ink and lays out on pencil chords while time continues;
 * a custom tune with no feel is medium swing.
 *
 * Expected beats and pitches are worked out by hand from the chords below, not
 * read back from the module. Beats count from the first stick click, so bar
 * N of the range starts at 4 + 4 * N.
 */

const allInk = (bars: readonly Bar[]): boolean[][] => bars.map((bar) => bar.map(() => true));

const voice = (events: readonly BandEvent[], name: BandVoice): BandEvent[] =>
	events.filter((event) => event.voice === name);

const beats = (events: readonly BandEvent[]): number[] => events.map((event) => event.beat);

const pitchClasses = (event: BandEvent): string[] =>
	(event.pitches ?? []).map((pitch) => Note.pitchClass(pitch)).sort();

describe('the feel a tune plays in', () => {
	it('plays a tune with no feel, and a ballad, as swing, and a bossa as bossa', () => {
		expect(bandFeel(undefined)).toBe('swing');
		expect(bandFeel('ballad')).toBe('swing');
		expect(bandFeel('swing')).toBe('swing');
		expect(bandFeel('bossa')).toBe('bossa');
	});
});

describe('the count-in', () => {
	it('opens every schedule with four stick clicks, one a beat, in both feels', () => {
		const tune: Bar[] = [['Cm7']];
		for (const feel of ['swing', 'bossa'] as const) {
			const schedule = bandSchedule({ tune, from: 0, to: 1, feel, inInk: allInk(tune) });
			expect(beats(voice(schedule.events, 'stick'))).toEqual([0, 1, 2, 3]);
			expect(schedule.events.filter((event) => event.beat < 4).every((e) => e.voice === 'stick')).toBe(
				true
			);
		}
	});

	it('tells the screen the four clicks and then each bar as it starts', () => {
		const tune: Bar[] = [['Dm7'], ['G7'], ['Cmaj7']];
		const schedule = bandSchedule({ tune, from: 1, to: 3, feel: 'swing', inInk: allInk(tune) });
		expect(bandCues(schedule)).toEqual([
			{ beat: 0, tag: { kind: 'count', n: 1 } },
			{ beat: 1, tag: { kind: 'count', n: 2 } },
			{ beat: 2, tag: { kind: 'count', n: 3 } },
			{ beat: 3, tag: { kind: 'count', n: 4 } },
			{ beat: 4, tag: { kind: 'bar', bar: 1 } },
			{ beat: 8, tag: { kind: 'bar', bar: 2 } }
		]);
		expect(schedule.totalBeats).toBe(12);
	});
});

describe('swing', () => {
	const tune: Bar[] = [['Dm7'], ['G7'], ['Cmaj7']];
	const schedule = bandSchedule({ tune, from: 0, to: 2, feel: 'swing', inInk: allInk(tune) });

	it('rides quarter notes with the swung skip, and the hi-hat foot on 2 and 4', () => {
		expect(beats(voice(schedule.events, 'ride')).slice(0, 6)).toEqual([4, 5, 5.67, 6, 7, 7.67]);
		expect(beats(voice(schedule.events, 'hat'))).toEqual([5, 7, 9, 11]);
		expect(voice(schedule.events, 'shaker')).toEqual([]);
		expect(voice(schedule.events, 'rim')).toEqual([]);
	});

	it('walks the bass: root, third, fifth, then a half step under the next root', () => {
		const bass = voice(schedule.events, 'bass');
		// Dm7 then G7: D3 F2 A2, F#2 under G; G7 then Cmaj7: G2 B2 D3, B2 under C.
		expect(bass.map((event) => [event.beat, event.pitches?.[0]])).toEqual([
			[4, 'D3'],
			[5, 'F2'],
			[6, 'A2'],
			[7, 'F#2'],
			[8, 'G2'],
			[9, 'B2'],
			[10, 'D3'],
			[11, 'B2']
		]);
	});

	it('approaches the first bar after the range, wrapping to the top of the tune at its end', () => {
		const wrapped = bandSchedule({ tune, from: 2, to: 3, feel: 'swing', inInk: allInk(tune) });
		// Cmaj7 last in the tune: the next root is Dm7's D, so the approach is C#3.
		expect(voice(wrapped.events, 'bass').map((event) => event.pitches?.[0])).toEqual([
			'C3',
			'E2',
			'G2',
			'C#3'
		]);
	});

	it('comps the guide tones, never the root the bass has, on the first beat and the swung skip', () => {
		const piano = voice(schedule.events, 'piano').filter((event) => event.beat < 8);
		expect(beats(piano)).toEqual([4, 5.67]);
		// Dm7's third and seventh: F and C.
		expect(pitchClasses(piano[0])).toEqual(['C', 'F']);
	});

	it('walks a half-bar chord as root then approach', () => {
		const split: Bar[] = [['Dm7', 'G7']];
		const half = bandSchedule({ tune: split, from: 0, to: 1, feel: 'swing', inInk: allInk(split) });
		expect(
			voice(half.events, 'bass').map((event) => [event.beat, event.pitches?.[0]])
		).toEqual([
			[4, 'D3'],
			[5, 'F#2'],
			[6, 'G2'],
			// G7 is last in the tune: the approach is to Dm7's root, C#.
			[7, 'C#3']
		]);
	});
});

describe('bossa', () => {
	const tune: Bar[] = [['Cm7'], ['Fm7']];
	const schedule = bandSchedule({ tune, from: 0, to: 2, feel: 'bossa', inInk: allInk(tune) });

	it('shakes eighth notes and plays the rim clave across two bars', () => {
		expect(beats(voice(schedule.events, 'shaker')).slice(0, 8)).toEqual([4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5]);
		expect(beats(voice(schedule.events, 'rim'))).toEqual([4, 5.5, 7, 9, 10]);
		expect(voice(schedule.events, 'ride')).toEqual([]);
		expect(voice(schedule.events, 'hat')).toEqual([]);
	});

	it('plays root and fifth on the bass', () => {
		expect(
			voice(schedule.events, 'bass').map((event) => [event.beat, event.pitches?.[0]])
		).toEqual([
			[4, 'C3'],
			[5.5, 'G2'],
			[6, 'C3'],
			[7.5, 'G2'],
			[8, 'F2'],
			[9.5, 'C3'],
			[10, 'F2'],
			[11.5, 'C3']
		]);
	});

	it('comps on the clave beats, the two bars alternating', () => {
		expect(beats(voice(schedule.events, 'piano'))).toEqual([4, 5.5, 7, 9, 10.5]);
	});
});

describe('laying out on pencil chords', () => {
	it('plays no bass or piano in a chord still in pencil, while the drums carry on', () => {
		const tune: Bar[] = [['Dm7', 'G7'], ['Cmaj7']];
		const schedule = bandSchedule({
			tune,
			from: 0,
			to: 2,
			feel: 'swing',
			inInk: [[true, false], [true]]
		});
		const inPencil = (event: BandEvent): boolean => event.beat >= 6 && event.beat < 8;
		const pitched = schedule.events.filter((e) => e.voice === 'bass' || e.voice === 'piano');
		expect(pitched.filter(inPencil)).toEqual([]);
		expect(pitched.some((event) => event.beat < 6)).toBe(true);
		expect(pitched.some((event) => event.beat >= 8)).toBe(true);
		expect(voice(schedule.events, 'ride').filter(inPencil).length).toBeGreaterThan(0);
		expect(schedule.bars[0].chords.map((chord) => chord.played)).toEqual([true, false]);
	});

	it('keeps only time when every chord is in pencil', () => {
		const tune: Bar[] = [['Dm7'], ['G7']];
		const schedule = bandSchedule({
			tune,
			from: 0,
			to: 2,
			feel: 'bossa',
			inInk: [[false], [false]]
		});
		expect(voice(schedule.events, 'bass')).toEqual([]);
		expect(voice(schedule.events, 'piano')).toEqual([]);
		expect(voice(schedule.events, 'shaker')).toHaveLength(16);
		expect(schedule.totalBeats).toBe(12);
	});

	it('lays out on a symbol it cannot voice rather than playing a wrong chord', () => {
		const tune: Bar[] = [['Cm7'], ['N.C.']];
		const schedule = bandSchedule({ tune, from: 0, to: 2, feel: 'swing', inInk: allInk(tune) });
		expect(schedule.bars[1].chords[0].played).toBe(false);
		expect(voice(schedule.events, 'bass').filter((event) => event.beat >= 8)).toEqual([]);
	});
});

describe('the range', () => {
	it('clamps a range past the end of the tune and gives only a count-in for an empty one', () => {
		const tune: Bar[] = [['Cm7'], ['Fm7']];
		expect(bandSchedule({ tune, from: 0, to: 9, feel: 'swing', inInk: allInk(tune) }).bars).toHaveLength(2);
		const empty = bandSchedule({ tune, from: 2, to: 2, feel: 'swing', inInk: allInk(tune) });
		expect(empty.bars).toEqual([]);
		expect(empty.totalBeats).toBe(4);
	});
});
