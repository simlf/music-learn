/**
 * Engraves a parsed rhythm (`rhythmParse.ts`) as written rhythmic notation:
 * note values, rests, dots, ties, beams, barlines and the time signature, on a
 * one-line staff (the convention for pitch-less rhythm), wrapped into systems.
 *
 * PURE GEOMETRY, no DOM: it returns positions, and `RhythmNotation.svelte`
 * only draws them. Everything is in STAFF SPACES (the gap between two staff
 * lines) with y pointing down, so the same numbers line up with the baked
 * Bravura outlines of `smufl.ts` and the output scales to any screen with one
 * `viewBox`.
 *
 * FITTING A PHONE WITHOUT SCROLLING: the layout never measures the screen.
 * It lays the bars out in a fixed width (`DEFAULT_WIDTH` staff spaces, about
 * 8px per staff space on a 360px phone), breaks them into systems greedily at
 * barlines, and stretches each full system to the edge. If one bar is wider
 * than that width the whole sheet gets wider (so smaller on screen) rather
 * than overflowing; the SVG just scales with its container.
 */
import { ENGRAVING, GLYPHS, type GlyphName } from './smufl';
import type { NoteValue, ParsedRhythm, RhythmNote } from './rhythmParse';

/** Default sheet width, in staff spaces. */
export const DEFAULT_WIDTH = 40;

const EDGE = 0.5;
/** Room taken by a time signature (digits plus the gap after them). */
const SIG_WIDTH = 3;
/** Space between a barline (or the system start) and the first note. */
const LEAD = 1.2;
/** Space between the last note and the closing barline. */
const TRAIL = 0.8;
/** A system may stretch to this multiple of its natural note spacing, no more. */
const MAX_STRETCH = 2.2;
/** A last, short system is only stretched when it is at least this full. */
const LAST_JUSTIFY_FROM = 0.75;
/** Height above the staff line (stems, beams, flags) and below it (ties). */
const ABOVE = 5.4;
const BELOW = 2.8;
const SYSTEM_GAP = 1.4;
/** How far a beam stub (a lone sixteenth in an eighth group) reaches. */
const STUB = 1.1;
/** Where a stem leaves the head and where the dot sits (staff spaces from the line, y down). */
const STEM_START_Y = -0.168;
const DOT_Y = -0.5;
const TIE_Y = 0.75;
const TIE_DEPTH = 0.7;

const HEAD: Record<NoteValue, GlyphName> = {
	w: 'noteheadWhole',
	h: 'noteheadHalf',
	q: 'noteheadBlack',
	e: 'noteheadBlack',
	s: 'noteheadBlack'
};
const REST: Record<NoteValue, GlyphName> = {
	w: 'restWhole',
	h: 'restHalf',
	q: 'restQuarter',
	e: 'rest8th',
	s: 'rest16th'
};
const DIGIT: GlyphName[] = [
	'timeSig0',
	'timeSig1',
	'timeSig2',
	'timeSig3',
	'timeSig4',
	'timeSig5',
	'timeSig6',
	'timeSig7',
	'timeSig8',
	'timeSig9'
];

export interface LaidGlyph {
	glyph: GlyphName;
	x: number;
	/** Relative to the staff line of its system. */
	y: number;
}

export interface LaidNote {
	index: number;
	system: number;
	measure: number;
	/** Beats from the start of the exercise, as in `RhythmNote`. */
	startBeat: number;
	beats: number;
	rest: boolean;
	/** True when the player strikes here (a real note that is not a tie continuation). */
	onset: boolean;
	/** The head or rest glyph. */
	head: LaidGlyph;
	/** Horizontal centre of the head, where a cursor or a tie points. */
	cx: number;
	dot: LaidGlyph | null;
	stem: { x: number; y1: number; y2: number } | null;
	/** A flag, only for a lone eighth or sixteenth (a beamed one has none). */
	flag: LaidGlyph | null;
}

export interface LaidBeam {
	system: number;
	x1: number;
	x2: number;
	y: number;
	height: number;
}

export interface LaidTie {
	system: number;
	x1: number;
	x2: number;
	/** The tie runs off the end of the system (it is finished on the next one). */
	openRight: boolean;
	/** The tie arrives from the previous system. */
	openLeft: boolean;
}

export interface LaidBarline {
	x: number;
	/** The closing barline of the exercise: thin then thick. */
	final: boolean;
}

export interface LaidSystem {
	index: number;
	/** Y of the staff line in the sheet. */
	y: number;
	/** Top of this system's box and its height, for a cursor to span. */
	top: number;
	height: number;
	x0: number;
	x1: number;
	barlines: LaidBarline[];
	/** Time signature digits to draw at the start of a bar. */
	timeSignatures: { numerator: LaidGlyph[]; denominator: LaidGlyph[] }[];
}

export interface RhythmLayout {
	width: number;
	height: number;
	systems: LaidSystem[];
	notes: LaidNote[];
	beams: LaidBeam[];
	ties: LaidTie[];
	totalBeats: number;
	/** Where a beat (fractional, from the start of the exercise) falls on the sheet. */
	beatPosition: (beat: number) => { system: number; x: number } | null;
}

/** Room a note takes on the line, before any stretching. Grows with duration, but not in proportion. */
export function slotWidth(note: Pick<RhythmNote, 'beats' | 'rest' | 'value' | 'dotted'>): number {
	const glyph = GLYPHS[note.rest ? REST[note.value] : HEAD[note.value]];
	const spaced = 1.2 + 2 * note.beats ** 0.6;
	const needed = glyph.width + (note.dotted ? 1.5 : 0.7);
	return Math.max(spaced, needed);
}

/** The glyphs of one digit string, left to right from `x`, centred on `y`. */
function digits(text: string, x: number, y: number): LaidGlyph[] {
	let cursor = x;
	return [...text].map((c) => {
		const glyph = DIGIT[Number(c)];
		const g = { glyph, x: cursor, y };
		cursor += GLYPHS[glyph].width;
		return g;
	});
}

function signatureDigits(signature: string): { numerator: string; denominator: string } {
	const [numerator, denominator] = signature.split('/');
	return { numerator, denominator };
}

function signatureWidth(signature: string): number {
	const { numerator, denominator } = signatureDigits(signature);
	const w = (s: string) => [...s].reduce((sum, c) => sum + GLYPHS[DIGIT[Number(c)]].width, 0);
	return Math.max(w(numerator), w(denominator));
}

/** Beams: consecutive struck-or-rested eighths and sixteenths inside one beat, broken by a rest. */
function beamGroups(rhythm: ParsedRhythm): RhythmNote[][] {
	const groups: RhythmNote[][] = [];
	let current: RhythmNote[] = [];
	let cell = -1;
	const flush = (): void => {
		if (current.length >= 2) groups.push(current);
		current = [];
		cell = -1;
	};
	for (const note of rhythm.notes) {
		const beamable = !note.rest && (note.value === 'e' || note.value === 's');
		if (!beamable) {
			flush();
			continue;
		}
		const measureStart = rhythm.measures[note.measure].startBeat;
		const noteCell = note.measure * 1000 + Math.floor(note.startBeat - measureStart + 1e-9);
		if (current.length > 0 && noteCell !== cell) flush();
		cell = noteCell;
		current.push(note);
	}
	flush();
	return groups;
}

export function layoutRhythm(rhythm: ParsedRhythm, requestedWidth = DEFAULT_WIDTH): RhythmLayout {
	const slots = rhythm.notes.map(slotWidth);
	const measureSlots = rhythm.measures.map((m) => m.noteIndexes.reduce((s, i) => s + slots[i], 0));
	const measureFixed = rhythm.measures.map(
		(m) => LEAD + TRAIL + (m.showTimeSignature ? SIG_WIDTH : 0)
	);
	const natural = rhythm.measures.map((_, i) => measureFixed[i] + measureSlots[i]);

	// A bar that cannot fit widens the sheet (everything shrinks on screen) instead of overflowing.
	const width = Math.max(requestedWidth, 2 * EDGE + Math.max(0, ...natural));
	const available = width - 2 * EDGE;

	// Greedy line breaking at barlines.
	const breaks: number[][] = [];
	let row: number[] = [];
	let used = 0;
	rhythm.measures.forEach((_, i) => {
		if (row.length > 0 && used + natural[i] > available + 1e-9) {
			breaks.push(row);
			row = [];
			used = 0;
		}
		row.push(i);
		used += natural[i];
	});
	if (row.length > 0) breaks.push(row);

	const systems: LaidSystem[] = [];
	const notes: LaidNote[] = new Array(rhythm.notes.length);
	const pitch = ABOVE + BELOW + SYSTEM_GAP;

	breaks.forEach((measureIndexes, systemIndex) => {
		const isLast = systemIndex === breaks.length - 1;
		const fixed = measureIndexes.reduce((s, i) => s + measureFixed[i], 0);
		const slotSum = measureIndexes.reduce((s, i) => s + measureSlots[i], 0);
		let stretch = Math.min(MAX_STRETCH, Math.max(1, (available - fixed) / slotSum));
		if (isLast && fixed + slotSum < LAST_JUSTIFY_FROM * available) stretch = 1;

		const y = ABOVE + systemIndex * pitch;
		const system: LaidSystem = {
			index: systemIndex,
			y,
			top: y - ABOVE,
			height: ABOVE + BELOW,
			x0: EDGE,
			x1: EDGE,
			barlines: [],
			timeSignatures: []
		};
		let x = EDGE;
		for (const mi of measureIndexes) {
			const measure = rhythm.measures[mi];
			if (measure.showTimeSignature) {
				const sig = signatureDigits(measure.timeSignature);
				const room = SIG_WIDTH - 1;
				const wide = signatureWidth(measure.timeSignature);
				const left = x + 0.5 + (room - wide) / 2;
				system.timeSignatures.push({
					numerator: digits(sig.numerator, left, -1),
					denominator: digits(sig.denominator, left, 1)
				});
				x += SIG_WIDTH;
			}
			x += LEAD;
			for (const ni of measure.noteIndexes) {
				const n = rhythm.notes[ni];
				const glyph = n.rest ? REST[n.value] : HEAD[n.value];
				const gw = GLYPHS[glyph].width;
				const head: LaidGlyph = { glyph, x, y: 0 };
				const dot: LaidGlyph | null = n.dotted
					? { glyph: 'augmentationDot', x: x + gw + 0.4, y: DOT_Y }
					: null;
				const hasStem = !n.rest && n.value !== 'w';
				notes[ni] = {
					index: n.index,
					system: systemIndex,
					measure: n.measure,
					startBeat: n.startBeat,
					beats: n.beats,
					rest: n.rest,
					onset: n.isOnset,
					head,
					cx: x + gw / 2,
					dot,
					stem: hasStem
						? { x: x + 1.18 - ENGRAVING.stem / 2, y1: STEM_START_Y, y2: -ENGRAVING.stemLength }
						: null,
					flag: null
				};
				x += slots[ni] * stretch;
			}
			x += TRAIL;
			system.barlines.push({ x, final: mi === rhythm.measures.length - 1 });
		}
		system.x1 = x;
		systems.push(system);
	});

	// Beams (and flags for the lone eighths and sixteenths).
	const beams: LaidBeam[] = [];
	const beamed = new Set<number>();
	for (const group of beamGroups(rhythm)) {
		const hasSixteenth = group.some((n) => n.value === 's');
		const stemLength = ENGRAVING.stemLength + (hasSixteenth ? 0.75 : 0);
		const top = -stemLength;
		const laid = group.map((n) => notes[n.index]);
		const system = laid[0].system;
		// A system break inside a beat cannot happen (breaks fall on barlines), but guard it anyway.
		if (laid.some((n) => n.system !== system)) continue;
		for (const n of laid) {
			beamed.add(n.index);
			n.stem = { ...n.stem!, y2: top };
		}
		const half = ENGRAVING.stem / 2;
		beams.push({
			system,
			x1: laid[0].stem!.x - half,
			x2: laid[laid.length - 1].stem!.x + half,
			y: top,
			height: ENGRAVING.beam
		});
		const second = top + ENGRAVING.beam + ENGRAVING.beamSpacing;
		group.forEach((n, i) => {
			if (n.value !== 's') return;
			const here = laid[i].stem!.x;
			const next = group[i + 1];
			if (next && next.value === 's') {
				beams.push({
					system,
					x1: here - half,
					x2: laid[i + 1].stem!.x + half,
					y: second,
					height: ENGRAVING.beam
				});
			} else if (!(group[i - 1] && group[i - 1].value === 's')) {
				// Alone at this depth: a stub, towards the right at the start of the group, else to the left.
				const toRight = i === 0;
				beams.push({
					system,
					x1: toRight ? here - half : here - STUB,
					x2: toRight ? here + STUB : here + half,
					y: second,
					height: ENGRAVING.beam
				});
			}
		});
	}
	for (const n of notes) {
		if (!n.stem || beamed.has(n.index)) continue;
		const value = rhythm.notes[n.index].value;
		if (value !== 'e' && value !== 's') continue;
		const glyph: GlyphName = value === 'e' ? 'flag8thUp' : 'flag16thUp';
		const length = ENGRAVING.stemLength + (value === 's' ? 0.75 : 0);
		n.stem = { ...n.stem, y2: -length };
		n.flag = { glyph, x: n.stem.x - ENGRAVING.stem / 2, y: -length };
	}

	// Ties, in two halves when they straddle a system break.
	const ties: LaidTie[] = [];
	for (const n of rhythm.notes) {
		if (!n.tiedToNext) continue;
		const from = notes[n.index];
		const to = notes[n.index + 1];
		if (from.system === to.system) {
			ties.push({ system: from.system, x1: from.cx + 0.2, x2: to.cx - 0.2, openLeft: false, openRight: false });
		} else {
			ties.push({
				system: from.system,
				x1: from.cx + 0.2,
				x2: systems[from.system].x1 - 0.3,
				openLeft: false,
				openRight: true
			});
			ties.push({
				system: to.system,
				x1: systems[to.system].x0 + 0.3,
				x2: to.cx - 0.2,
				openLeft: true,
				openRight: false
			});
		}
	}

	function beatPosition(beat: number): { system: number; x: number } | null {
		if (notes.length === 0 || beat < 0 || beat >= rhythm.totalBeats) return null;
		let index = notes.findIndex((n) => beat < n.startBeat + n.beats - 1e-9);
		if (index < 0) index = notes.length - 1;
		const note = notes[index];
		const next = notes[index + 1];
		const fraction = Math.min(1, Math.max(0, (beat - note.startBeat) / note.beats));
		const end = next && next.system === note.system ? next.cx : systems[note.system].x1;
		return { system: note.system, x: note.cx + fraction * (end - note.cx) };
	}

	return {
		width,
		height: systems.length * pitch - SYSTEM_GAP,
		systems,
		notes,
		beams,
		ties,
		totalBeats: rhythm.totalBeats,
		beatPosition
	};
}

export { TIE_Y, TIE_DEPTH };
