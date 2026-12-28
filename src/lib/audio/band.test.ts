import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Intent: the approved plan's band engine (MUL-24, part band-and-sit-in): built
 * in the single audio engine, a generation token so a second start cancels the
 * first, the sound toggle honoured, the Strudel engine stopped first, and with
 * sound off the cues still fire in time.
 *
 * Against a mocked 'tone' (the convention of compLoopTransport.test.ts): no
 * AudioContext. What this proves is control flow (which start wins, what stops
 * what, what fires when); it cannot prove the band sounds right.
 */

type Fake = {
	triggerAttackRelease: ReturnType<typeof vi.fn>;
	releaseAll: ReturnType<typeof vi.fn>;
	toDestination: () => Fake;
	connect: () => Fake;
};

const mockTone = vi.hoisted(() => {
	const transport = {
		bpm: { value: 120 },
		position: 0 as unknown,
		start: vi.fn(),
		stop: vi.fn(),
		cancel: vi.fn(),
		clear: vi.fn(),
		scheduled: [] as { id: number; time: number; callback: (time: number) => void }[],
		nextId: 1,
		schedule: vi.fn()
	};
	const draw = {
		queued: [] as { callback: () => void; time: number }[],
		schedule: vi.fn(),
		cancel: vi.fn()
	};
	return {
		start: vi.fn(async () => {}),
		context: { lookAhead: 0.1, currentTime: 0 },
		transport,
		draw,
		drums: [] as Fake[],
		basses: [] as Fake[],
		samplers: [] as (Fake & { options: { onload: () => void } })[],
		polys: [] as Fake[]
	};
});

vi.mock('tone', () => {
	const make = (): Fake => {
		const fake: Fake = {
			triggerAttackRelease: vi.fn(),
			releaseAll: vi.fn(),
			toDestination: () => fake,
			connect: () => fake
		};
		return fake;
	};
	mockTone.transport.schedule.mockImplementation((callback: (time: number) => void, time: number) => {
		const id = mockTone.transport.nextId++;
		mockTone.transport.scheduled.push({ id, time, callback });
		return id;
	});
	mockTone.draw.schedule.mockImplementation((callback: () => void, time: number) => {
		mockTone.draw.queued.push({ callback, time });
	});
	return {
		start: () => mockTone.start(),
		getContext: () => mockTone.context,
		getTransport: () => mockTone.transport,
		getDraw: () => mockTone.draw,
		Filter: class {
			constructor() {
				return make();
			}
		},
		NoiseSynth: class {
			constructor() {
				const fake = make();
				mockTone.drums.push(fake);
				return fake;
			}
		},
		Synth: class {
			constructor() {
				const fake = make();
				mockTone.basses.push(fake);
				return fake;
			}
		},
		PolySynth: class {
			constructor() {
				const fake = make();
				mockTone.polys.push(fake);
				return fake;
			}
		},
		Sampler: class {
			constructor(options: { onload: () => void }) {
				const fake = Object.assign(make(), { options });
				mockTone.samplers.push(fake);
				return fake;
			}
		}
	};
});

import {
	_resetForTests,
	bandRunning,
	onAppAudioStart,
	setSoundEnabled,
	startBand,
	stopBand,
	type BandPart
} from './audio';

const PARTS: BandPart[] = [
	{ beat: 0, voice: 'stick', beats: 0.05, velocity: 1 },
	{ beat: 4, voice: 'ride', beats: 0.5, velocity: 0.7 },
	{ beat: 4, voice: 'bass', beats: 1, velocity: 0.8, pitches: ['D3'] },
	{ beat: 4, voice: 'piano', beats: 0.6, velocity: 0.5, pitches: ['F4', 'C5'] }
];

function flush(): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Resolves the sampler's load the moment loading begins, so an awaited start proceeds. */
async function start<T>(play: Parameters<typeof startBand<T>>[0]) {
	const promise = startBand(play);
	await flush();
	for (const sampler of mockTone.samplers) sampler.options.onload();
	return promise;
}

beforeEach(() => {
	_resetForTests();
	localStorage.clear();
	mockTone.transport.scheduled.length = 0;
	mockTone.transport.nextId = 1;
	mockTone.draw.queued.length = 0;
	mockTone.drums.length = 0;
	mockTone.basses.length = 0;
	mockTone.samplers.length = 0;
	mockTone.polys.length = 0;
	vi.clearAllMocks();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('the band with sound on', () => {
	it('schedules every part and cue on the Transport at its beat, never on a timer', async () => {
		const handle = await start({
			parts: PARTS,
			totalBeats: 8,
			bpm: 120,
			cues: [{ beat: 4, tag: 'bar' }]
		});
		expect(handle?.isRunning()).toBe(true);
		expect(mockTone.transport.bpm.value).toBe(120);
		// 120 bpm is half a second a beat: parts at 0 s and 2 s, the cue at 2 s, the end 0.25 s after 4 s.
		expect(mockTone.transport.scheduled.map((entry) => entry.time)).toEqual([0, 2, 2, 2, 2, 4.25]);
		expect(mockTone.transport.start).toHaveBeenCalledTimes(1);
	});

	it('strikes the voice a part names when its beat sounds', async () => {
		await start({ parts: PARTS, totalBeats: 8, bpm: 120 });
		for (const entry of mockTone.transport.scheduled) entry.callback(10);
		const piano = mockTone.samplers[0];
		expect(piano.triggerAttackRelease).toHaveBeenCalledWith(['F4', 'C5'], 0.3, 10, 0.5);
		expect(mockTone.basses[0].triggerAttackRelease).toHaveBeenCalledWith('D3', 0.45, 10, 0.8);
		const struck = mockTone.drums.filter((d) => d.triggerAttackRelease.mock.calls.length > 0);
		expect(struck).toHaveLength(2);
	});

	it('fires a cue through Draw as its beat sounds, and ends from the Transport after the last bar rings out', async () => {
		const seen: string[] = [];
		const ended: boolean[] = [];
		await start({
			parts: PARTS,
			totalBeats: 8,
			bpm: 120,
			cues: [{ beat: 4, tag: 'bar-1' }],
			onCue: (tag: string) => seen.push(tag),
			onEnd: (finished) => ended.push(finished)
		});
		vi.useFakeTimers();
		for (const entry of mockTone.transport.scheduled) entry.callback(4.25);
		expect(seen).toEqual([]);
		for (const queued of mockTone.draw.queued) queued.callback();
		expect(seen).toEqual(['bar-1']);
		// The end is 4.25 s of audio time away: not a Draw callback.
		expect(ended).toEqual([]);
		vi.advanceTimersByTime(4250);
		expect(ended).toEqual([true]);
		expect(bandRunning()).toBe(false);
	});

	it('still ends and fires exact cues when Draw drops every callback (a hidden page)', async () => {
		const seen: string[] = [];
		const ended: boolean[] = [];
		await start({
			parts: PARTS,
			totalBeats: 8,
			bpm: 120,
			cues: [
				{ beat: 2, tag: 'open', exact: true },
				{ beat: 4, tag: 'bar' }
			],
			onCue: (tag: string) => seen.push(tag),
			onEnd: (finished) => ended.push(finished)
		});
		vi.useFakeTimers();
		// Draw never runs a callback; the Transport callbacks still arrive at their audio times.
		for (const entry of mockTone.transport.scheduled) entry.callback(entry.time);
		vi.advanceTimersByTime(1000);
		expect(seen).toEqual(['open']);
		vi.advanceTimersByTime(3250);
		expect(ended).toEqual([true]);
		expect(bandRunning()).toBe(false);
	});

	it('tells the Strudel engine to stop before anything sounds', async () => {
		const order: string[] = [];
		onAppAudioStart(() => order.push('strudel stop'));
		mockTone.start.mockImplementationOnce(async () => {
			order.push('tone start');
		});
		await start({ parts: PARTS, totalBeats: 8, bpm: 120 });
		expect(order).toEqual(['strudel stop', 'tone start']);
	});
});

describe('a second start', () => {
	it('cancels the first: its handle stops, it is told it did not finish, the Transport is cleared', async () => {
		const ended: string[] = [];
		const first = await start({
			parts: PARTS,
			totalBeats: 8,
			bpm: 120,
			onEnd: (finished) => ended.push(`first ${finished}`)
		});
		const firstIds = mockTone.transport.scheduled.map((entry) => entry.id);
		const second = await start({ parts: PARTS, totalBeats: 8, bpm: 100 });
		expect(first?.isRunning()).toBe(false);
		expect(second?.isRunning()).toBe(true);
		expect(ended).toEqual(['first false']);
		for (const id of firstIds) expect(mockTone.transport.clear).toHaveBeenCalledWith(id);
		expect(mockTone.transport.bpm.value).toBe(100);
	});

	it('wins over a first start still waiting for the piano samples, which then never schedules', async () => {
		const first = startBand({ parts: PARTS, totalBeats: 8, bpm: 120 });
		await flush();
		const second = startBand({ parts: PARTS, totalBeats: 8, bpm: 90 });
		await flush();
		for (const sampler of mockTone.samplers) sampler.options.onload();
		expect(await first).toBeNull();
		expect((await second)?.isRunning()).toBe(true);
		expect(mockTone.transport.bpm.value).toBe(90);
	});
});

describe('stopping', () => {
	it('stopBand while the samples still load cancels that start: nothing is scheduled', async () => {
		const pending = startBand({ parts: PARTS, totalBeats: 8, bpm: 120 });
		await flush();
		stopBand();
		for (const sampler of mockTone.samplers) sampler.options.onload();
		expect(await pending).toBeNull();
		expect(mockTone.transport.scheduled).toHaveLength(0);
		expect(bandRunning()).toBe(false);
	});

	it('is idempotent on the handle and does not call onEnd for the caller that stopped it', async () => {
		const ended: boolean[] = [];
		const handle = await start({
			parts: PARTS,
			totalBeats: 8,
			bpm: 120,
			onEnd: (finished) => ended.push(finished)
		});
		handle?.stop();
		handle?.stop();
		expect(handle?.isRunning()).toBe(false);
		expect(ended).toEqual([]);
		expect(mockTone.transport.stop).toHaveBeenCalled();
	});

	it('turning sound off mid-band stops it and tells it, so the screen can settle', async () => {
		const ended: boolean[] = [];
		await start({
			parts: PARTS,
			totalBeats: 8,
			bpm: 120,
			onEnd: (finished) => ended.push(finished)
		});
		setSoundEnabled(false);
		expect(bandRunning()).toBe(false);
		expect(ended).toEqual([false]);
	});

	it('stopBand with nothing playing does nothing', () => {
		expect(() => stopBand()).not.toThrow();
	});
});

describe('the band with sound off', () => {
	it('loads and plays nothing, but fires its cues and its end on time', async () => {
		vi.useFakeTimers();
		setSoundEnabled(false);
		const seen: string[] = [];
		const ended: boolean[] = [];
		const handle = await startBand({
			parts: PARTS,
			totalBeats: 8,
			bpm: 120,
			cues: [
				{ beat: 0, tag: 'one' },
				{ beat: 4, tag: 'bar' }
			],
			onCue: (tag: string) => seen.push(tag),
			onEnd: (finished) => ended.push(finished)
		});
		expect(handle?.isRunning()).toBe(true);
		expect(mockTone.start).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(seen).toEqual(['one']);
		vi.advanceTimersByTime(1998);
		expect(seen).toEqual(['one']);
		vi.advanceTimersByTime(2);
		expect(seen).toEqual(['one', 'bar']);
		expect(ended).toEqual([]);
		vi.advanceTimersByTime(2000);
		expect(ended).toEqual([true]);
		expect(bandRunning()).toBe(false);
	});

	it('a second start cancels the first silent pass: no stale cue fires', async () => {
		vi.useFakeTimers();
		setSoundEnabled(false);
		const seen: string[] = [];
		await startBand({ parts: PARTS, totalBeats: 8, bpm: 120, cues: [{ beat: 4, tag: 'old' }], onCue: (tag: string) => seen.push(tag) });
		await startBand({ parts: PARTS, totalBeats: 8, bpm: 120, cues: [{ beat: 4, tag: 'new' }], onCue: (tag: string) => seen.push(tag) });
		vi.advanceTimersByTime(2001);
		expect(seen).toEqual(['new']);
	});
});
