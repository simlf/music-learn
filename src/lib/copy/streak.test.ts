import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	activePracticedToday,
	activeNudge,
	zeroStreak,
	activePracticedTodayFr,
	activeNudgeFr,
	zeroStreakFr,
	pickStreakLine
} from './streak';
import { setLocale } from '$lib/i18n/locale.svelte';

describe('streak copy pools', () => {
	it('activePracticedToday has the exact UI-SPEC lines', () => {
		expect(activePracticedToday).toEqual([
			'{N} days running. Bravo.',
			'{N} days in a row. Done for today.',
			'{N} days in a row. Today is counted.'
		]);
	});

	it('activeNudge has the exact UI-SPEC lines', () => {
		expect(activeNudge).toEqual([
			'{N} days and counting. Play something today to keep it alive.',
			'{N} in a row so far. A few minutes today keeps it going.',
			"{N} days strong. Don't let today be the gap."
		]);
	});

	it('zeroStreak has the exact UI-SPEC lines', () => {
		expect(zeroStreak).toEqual([
			'No streak yet. Every run starts with day one.',
			'Fresh page. Play a few chords to start the count.',
			'Play one chord today to start a streak.'
		]);
	});

	it('every activePracticedToday and activeNudge line contains the {N} placeholder', () => {
		for (const line of [...activePracticedToday, ...activeNudge]) {
			expect(line).toContain('{N}');
		}
	});

	it('no pool line contains an em dash character', () => {
		for (const line of [...activePracticedToday, ...activeNudge, ...zeroStreak]) {
			expect(line).not.toContain('—');
		}
	});
});

describe('Fr streak copy pools (I18N-02)', () => {
	afterEach(() => {
		setLocale('en');
	});

	it('each Fr pool is non-empty and matches its en pool length', () => {
		expect(activePracticedTodayFr.length).toBeGreaterThan(0);
		expect(activeNudgeFr.length).toBeGreaterThan(0);
		expect(zeroStreakFr.length).toBeGreaterThan(0);
		expect(activePracticedTodayFr.length).toBe(activePracticedToday.length);
		expect(activeNudgeFr.length).toBe(activeNudge.length);
		expect(zeroStreakFr.length).toBe(zeroStreak.length);
	});

	it('preserves the {N} placeholder where the en pool has it', () => {
		for (const line of [...activePracticedTodayFr, ...activeNudgeFr]) {
			expect(line).toContain('{N}');
		}
		for (const line of zeroStreakFr) {
			expect(line).not.toContain('{N}');
		}
	});

	it('no Fr pool line contains an em dash character', () => {
		for (const line of [...activePracticedTodayFr, ...activeNudgeFr, ...zeroStreakFr]) {
			expect(line).not.toContain('—');
		}
	});

	it('pickStreakLine returns a Fr line for each kind under setLocale("fr")', () => {
		setLocale('fr');
		expect(activePracticedTodayFr).toContain(pickStreakLine('activePracticedToday'));
		expect(activeNudgeFr).toContain(pickStreakLine('activeNudge'));
		expect(zeroStreakFr).toContain(pickStreakLine('zeroStreak'));
	});
});

describe('pickStreakLine', () => {
	afterEach(() => {
		setLocale('en');
	});

	it('returns a member of the requested pool', () => {
		expect(activePracticedToday).toContain(pickStreakLine('activePracticedToday'));
		expect(activeNudge).toContain(pickStreakLine('activeNudge'));
		expect(zeroStreak).toContain(pickStreakLine('zeroStreak'));
	});

	it('does not immediately repeat across a short run, independently per pool', () => {
		for (const kind of ['activePracticedToday', 'activeNudge', 'zeroStreak'] as const) {
			const picks = Array.from({ length: 10 }, () => pickStreakLine(kind));
			for (let i = 1; i < picks.length; i++) {
				expect(picks[i]).not.toBe(picks[i - 1]);
			}
		}
	});
	/**
	 * The anti-repeat step used to be an unbounded `while` that re-rolled
	 * Math.random() until it differed from the last pick. That is a rejection
	 * loop whose termination depends on a randomness source this module does not
	 * own: a constant Math.random - the normal shape of a deterministic test -
	 * spun it forever, and because a spun vi spy also records every call, the
	 * hang arrived as a heap exhaustion in an unrelated test file rather than as
	 * an honest timeout. It is one deterministic hop now.
	 */
	it('terminates with a CONSTANT Math.random, and still never repeats', () => {
		vi.spyOn(Math, 'random').mockReturnValue(0.1);
		try {
			const first = pickStreakLine('activePracticedToday');
			const second = pickStreakLine('activePracticedToday');
			const third = pickStreakLine('activePracticedToday');
			expect(activePracticedToday).toContain(second);
			expect(second).not.toBe(first);
			expect(third).not.toBe(second);
		} finally {
			vi.restoreAllMocks();
		}
	});
});
