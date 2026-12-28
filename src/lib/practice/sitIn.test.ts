import { describe, expect, it } from 'vitest';
import { bandSchedule } from './band';
import {
	TEMPO_MARKS,
	earnsMark,
	sitInCues,
	sitInStep,
	sitInWindows,
	startSitIn,
	type SitInEvent
} from './sitIn';
import type { Bar } from './songBars';

/**
 * Intent: the approved plan's sit-in (MUL-24, part band-and-sit-in): a timed
 * pass where each chord in ink must be down before its bars end, the result
 * reads "N of M chords in time", a whole chorus with every chord in time on a
 * tune fully in ink earns the tempo mark, and a miss loses nothing.
 */

const allInk = (bars: readonly Bar[]): boolean[][] => bars.map((bar) => bar.map(() => true));

/** Blue Bossa's first eight bars: Cm7 for two, Fm7 for two, Dm7b5 and G7 for one each, Cm7 for two. */
const BLUE: Bar[] = [['Cm7'], ['Cm7'], ['Fm7'], ['Fm7'], ['Dm7b5'], ['G7'], ['Cm7'], ['Cm7']];

describe('the tempo marks', () => {
	it('are Ballad 80, Medium 108 and Up 144 beats a minute', () => {
		expect(TEMPO_MARKS.map((mark) => [mark.id, mark.bpm])).toEqual([
			['ballad', 80],
			['medium', 108],
			['up', 144]
		]);
	});
});

describe('the chords a sit-in asks', () => {
	it('joins a chord repeated across adjacent bars into one window that ends with its last bar', () => {
		const schedule = bandSchedule({ tune: BLUE, from: 0, to: 8, feel: 'swing', inInk: allInk(BLUE) });
		expect(
			sitInWindows(schedule).map((w) => [w.symbol, w.fromBar, w.toBar, w.startBeat, w.endBeat])
		).toEqual([
			['Cm7', 0, 1, 4, 12],
			['Fm7', 2, 3, 12, 20],
			['Dm7b5', 4, 4, 20, 24],
			['G7', 5, 5, 24, 28],
			['Cm7', 6, 7, 28, 36]
		]);
	});

	it('splits a bar of two chords into two half-bar windows', () => {
		const tune: Bar[] = [['Dm7', 'G7']];
		const schedule = bandSchedule({ tune, from: 0, to: 1, feel: 'swing', inInk: allInk(tune) });
		expect(sitInWindows(schedule).map((w) => [w.symbol, w.startBeat, w.endBeat])).toEqual([
			['Dm7', 4, 6],
			['G7', 6, 8]
		]);
	});

	it('does not ask a chord still in pencil, because the band lays out on it, nor join across it', () => {
		const schedule = bandSchedule({
			tune: BLUE,
			from: 0,
			to: 8,
			feel: 'swing',
			inInk: BLUE.map((bar, index) => bar.map(() => index !== 4))
		});
		const windows = sitInWindows(schedule);
		expect(windows.map((w) => w.symbol)).toEqual(['Cm7', 'Fm7', 'G7', 'Cm7']);
	});

	it('tells the screen when each window opens and, unless the next one opens on that beat, when it closes', () => {
		const tune: Bar[] = [['Cm7'], ['N.C.'], ['Fm7']];
		const schedule = bandSchedule({
			tune,
			from: 0,
			to: 3,
			feel: 'swing',
			inInk: [[true], [true], [true]]
		});
		const windows = sitInWindows(schedule);
		expect(sitInCues(windows)).toEqual([
			{ beat: 4, kind: 'open', window: 0 },
			{ beat: 8, kind: 'close', window: 0 },
			{ beat: 12, kind: 'open', window: 1 },
			{ beat: 16, kind: 'close', window: 1 }
		]);
		const joined = sitInWindows(
			bandSchedule({ tune: BLUE, from: 0, to: 4, feel: 'swing', inInk: allInk(BLUE) })
		);
		expect(sitInCues(joined)).toEqual([
			{ beat: 4, kind: 'open', window: 0 },
			{ beat: 12, kind: 'open', window: 1 },
			{ beat: 20, kind: 'close', window: 1 }
		]);
	});
});

describe('counting chords in time', () => {
	const run = (events: SitInEvent[], asked = 3) =>
		events.reduce(sitInStep, startSitIn(asked));

	it('counts a chord that goes down while its window is open', () => {
		const result = run([
			{ kind: 'open', window: 0 },
			{ kind: 'down' },
			{ kind: 'close' },
			{ kind: 'open', window: 1 },
			{ kind: 'down' },
			{ kind: 'open', window: 2 },
			{ kind: 'close' }
		]);
		expect(result.inTime).toBe(2);
		expect(result.asked).toBe(3);
	});

	it('does not count a chord that is down after its window closed, or before any opened', () => {
		const result = run([
			{ kind: 'down' },
			{ kind: 'open', window: 0 },
			{ kind: 'close' },
			{ kind: 'down' }
		]);
		expect(result.inTime).toBe(0);
	});

	it('counts a window once however often its chord is played again', () => {
		const result = run([
			{ kind: 'open', window: 0 },
			{ kind: 'down' },
			{ kind: 'down' },
			{ kind: 'down' }
		]);
		expect(result.inTime).toBe(1);
	});

	it('counts the late chord as late and nothing more: the others keep their count', () => {
		const result = run([
			{ kind: 'open', window: 0 },
			{ kind: 'down' },
			{ kind: 'open', window: 1 },
			{ kind: 'close' },
			{ kind: 'open', window: 2 },
			{ kind: 'down' }
		]);
		expect([result.inTime, result.asked]).toEqual([2, 3]);
	});
});

describe('earning a tempo mark', () => {
	const perfect = { asked: 5, inTime: 5 };

	it('is earned by a whole chorus with every chord in time on a tune fully in ink', () => {
		expect(earnsMark({ tuneFullyInk: true, wholeChorus: true, run: perfect })).toBe(true);
	});

	it('is not earned by a phrase or a part of the tune, however clean', () => {
		expect(earnsMark({ tuneFullyInk: true, wholeChorus: false, run: perfect })).toBe(false);
	});

	it('is not earned while a bar is still in pencil', () => {
		expect(earnsMark({ tuneFullyInk: false, wholeChorus: true, run: perfect })).toBe(false);
	});

	it('is not earned with one chord late', () => {
		expect(
			earnsMark({ tuneFullyInk: true, wholeChorus: true, run: { asked: 5, inTime: 4 } })
		).toBe(false);
	});

	it('is not earned by a pass that asked no chord', () => {
		expect(
			earnsMark({ tuneFullyInk: true, wholeChorus: true, run: { asked: 0, inTime: 0 } })
		).toBe(false);
	});
});
