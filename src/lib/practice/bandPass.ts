import { startBand, stopBand, type BandHandle } from '$lib/audio/audio';
import type { CardRecord } from '$lib/srs/deck';
import { bandCues, bandFeel, bandSchedule, type BandCueTag, type BandSchedule } from './band';
import { inkForChords } from './ink';
import { songBars } from './songBars';
import { TEMPO_MARKS } from './sitIn';
import type { Song } from './songs';

/**
 * Plays the band for a bar range of a saved tune: the glue between the pure
 * schedule (band.ts) and the one audio engine (audio.ts's startBand), shared
 * by the round-end pass, the sit-in and the set so no surface schedules its
 * own band.
 */

/** A cue's meaning on a surface: the band's own count and bar cues, plus a sit-in's chord windows opening and closing. */
export type PassTag = BandCueTag | { kind: 'open'; window: number } | { kind: 'close'; window: number };

/** A tune with no tempo of its own plays at medium. */
export function tuneTempo(song: Pick<Song, 'tempo'>): number {
	return song.tempo !== undefined && Number.isFinite(song.tempo) && song.tempo > 0
		? song.tempo
		: TEMPO_MARKS[1].bpm;
}

/** The schedule for bars [from, to) of `song`, bass and piano playing only the chords in ink in `cards`. */
export function songSchedule(
	song: Pick<Song, 'chordSymbols' | 'bars' | 'feel'>,
	cards: readonly CardRecord[],
	from: number,
	to: number
): BandSchedule {
	const tune = songBars(song);
	return bandSchedule({
		tune,
		from,
		to,
		feel: bandFeel(song.feel),
		inInk: inkForChords(tune, cards)
	});
}

export function startPass(options: {
	schedule: BandSchedule;
	bpm: number;
	extraCues?: { beat: number; tag: PassTag }[];
	onTag: (tag: PassTag) => void;
	onEnd?: (finished: boolean) => void;
}): Promise<BandHandle | null> {
	const { schedule } = options;
	return startBand<PassTag>({
		parts: schedule.events,
		totalBeats: schedule.totalBeats,
		bpm: options.bpm,
		cues: [
			...bandCues(schedule),
			...(options.extraCues ?? []).map((cue) => ({ ...cue, exact: true }))
		],
		onCue: options.onTag,
		onEnd: options.onEnd
	});
}

/**
 * Stops the pass, including one still waiting on Tone and the samples, which
 * has no handle yet: stopBand bumps the generation, so that start never plays.
 */
export function stopPass(): void {
	try {
		stopBand();
	} catch {
		// No engine, nothing playing.
	}
}
