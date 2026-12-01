import {
	ledgerPositions,
	parseStaffLine,
	staffPosition,
	stemUp,
	type Clef,
	type StaffNote
} from './notation';
import { ANCHORS, ENGRAVING, GLYPHS } from './smufl';

/**
 * Width-driven layout of the note-reading page ("page at a glance").
 *
 * The old page drew every printed line at a fixed size and let it overflow
 * sideways. This does the opposite: given the width and height of the area the
 * staff may use, it splits each printed line into balanced SYSTEMS that fit the
 * width, picks the largest staff space that still shows the whole exercise on
 * one page (or one printed line per page when it cannot), and returns plain
 * geometry. Nothing scrolls, nothing slides: the notes stay where they were
 * drawn while the cursor moves over them.
 *
 * Units: all geometry is in STAFF SPACES (one gap between two staff lines), y
 * down, so a component draws it with a viewBox in staff spaces and sizes the
 * SVG in px. `sp` converts staff spaces to px. The glyph outlines in
 * `smufl.ts` use the same unit.
 */

/** Size candidates, biggest first, in px per staff space (printed music is about 11). */
export const SP_CANDIDATES = [13, 12.5, 12, 11.5, 11, 10.5, 10, 9.5, 9, 8.5, 8] as const;
/** Below this the whole exercise is not forced onto one page: paging is preferred to tiny notes. */
export const MIN_SP_FOR_ONE_PAGE = 10;
/** Fewest staff spaces still read as a staff once paging is needed. */
export const MIN_SP_FOR_PAGING = 9.5;

/** Where the first note area starts, after the clef (staff spaces). */
export const FIRST_NOTE_X = 4.7;
/** Margin between the first note area and the first note's centre, and between the last centre and the end. */
const EDGE = 1.2;
/** Right margin before the final barline (staff spaces). */
const RIGHT_PAD = 1.1;
/**
 * Least distance between the centres of two consecutive notes. Two notes on the
 * same staff need room for a head and a stem; on a grand staff two consecutive
 * notes on DIFFERENT staves sit a whole gap apart vertically, so they can be
 * much closer in time without touching (the hybrid exercises alternate hands).
 */
export const MIN_STEP = { same: 3.1, sameGrand: 2.3, cross: 1.4 } as const;
/** Extra room before a group (grand staff, "|" in the data), staff spaces. */
const GROUP_EXTRA = 0.8;
/** A system is never stretched beyond this multiple of its minimum spacing: a short last system stays short. */
const MAX_STRETCH = 1.5;
/** Distance between the two staves of a grand staff, bottom line of the upper to top line of the lower. */
export const GRAND_STAFF_GAP = 7;
/** Room under the lowest staff for the letter printed under an answered note. */
export const LABEL_ROW = 1.5;
/** Air above the top and below the bottom of a system (staff spaces). */
const V_PAD = 0.9;
/** Px reserved above every printed line for its "line n of N" caption, and between systems. */
export const CAPTION_PX = 16;
export const SYSTEM_GAP_PX = 2;

/** One note of the exercise, numbered across all printed lines. */
export interface ReadingNote {
	index: number;
	/** Printed line it belongs to (0-based). */
	line: number;
	note: StaffNote;
	/** The staff it sits on. */
	clef: Clef;
	/** Staff position on that staff (0 = bottom line). */
	pos: number;
}

export interface PlacedNote {
	n: ReadingNote;
	/** Centre x, staff spaces from the system's left edge. */
	x: number;
	/** Centre y, staff spaces from the system's top. */
	y: number;
	/** 0 for the upper staff of the system, 1 for the lower staff of a grand staff. */
	staff: 0 | 1;
	stemUp: boolean;
	ledgers: { y: number }[];
}

export interface ReadingSystem {
	/** Stable key, unique across the exercise. */
	key: string;
	line: number;
	first: boolean;
	last: boolean;
	widthSp: number;
	heightSp: number;
	/** y of the top line of each staff, staff spaces. */
	staffTops: number[];
	/** Baseline y for the letters printed under answered notes. */
	labelY: number;
	notes: PlacedNote[];
}

export interface ReadingPage {
	index: number;
	/** The systems of one printed line, kept together on a page when they fit. */
	lines: { line: number; systems: ReadingSystem[] }[];
}

export interface ReadingLayout {
	/** Px per staff space. */
	sp: number;
	clefs: Clef[];
	notes: ReadingNote[];
	pages: ReadingPage[];
	/** For each note index, the page it is drawn on. */
	pageOfNote: number[];
	/** Most notes in any one system, for diagnostics and tests. */
	perSystem: number;
	/** Number of printed lines in the exercise. */
	lineCount: number;
}

export interface ReadingLayoutOptions {
	clef: Clef | 'grand';
	/** One data string per printed line (see readingData.ts). */
	staves: string[];
	/** Width of the area the staff may use, px. */
	width: number;
	/** Height of the area the staff may use, px. */
	height: number;
}

/** Flattens the printed lines into numbered notes, each knowing its line and the staff it sits on. */
export function readingNotes(clef: Clef | 'grand', staves: string[]): ReadingNote[] {
	const out: ReadingNote[] = [];
	staves.forEach((line, li) => {
		for (const note of parseStaffLine(line)) {
			const staff: Clef = clef === 'grand' ? (note.clef ?? 'treble') : clef;
			out.push({ index: out.length, line: li, note, clef: staff, pos: staffPosition(note, staff) });
		}
	});
	return out;
}

const clefsOf = (clef: Clef | 'grand'): Clef[] => (clef === 'grand' ? ['treble', 'bass'] : [clef]);

/** Vertical room each staff needs above its top line and below its bottom line, for these notes. */
function extents(notes: ReadingNote[], clefs: Clef[]): { min: number; max: number }[] {
	const out = clefs.map(() => ({ min: 0, max: 4 }));
	for (const n of notes) {
		const si = clefs.indexOf(n.clef);
		if (si < 0) continue;
		const y = 4 - n.pos / 2; // relative to that staff's top line
		const up = stemUp(n.pos);
		const stem = n.note.duration === 'w' ? 0 : ENGRAVING.stemLength;
		out[si].min = Math.min(out[si].min, y - 0.55 - (up ? stem : 0));
		out[si].max = Math.max(out[si].max, y + 0.55 + (up ? 0 : stem));
	}
	return out;
}

interface Geometry {
	staffTops: number[];
	height: number;
	labelY: number;
}

/**
 * The shape every system of an exercise shares: computed from ALL the exercise's
 * notes, so the staff pitch is the same on every system and page. On a grand
 * staff the gap widens only if a low treble note and a high bass note would
 * otherwise meet.
 */
function geometryFor(all: ReadingNote[], clefs: Clef[]): Geometry {
	const ext = extents(all, clefs);
	const tops: number[] = [V_PAD - Math.min(0, ext[0].min)];
	if (clefs.length === 2) {
		const need = Math.max(ext[0].max - 4, 0) + Math.max(-ext[1].min, 0) + 1.1;
		tops.push(tops[0] + 4 + Math.max(GRAND_STAFF_GAP, need));
	}
	const last = clefs.length - 1;
	const bottom = tops[last] + Math.max(ext[last].max, 4) + V_PAD;
	return { staffTops: tops, height: bottom + LABEL_ROW, labelY: bottom + 0.2 + LABEL_ROW * 0.78 };
}

/** Minimum distance from the previous note's centre to this one, in staff spaces. */
function stepBefore(prev: ReadingNote, cur: ReadingNote, grand: boolean): number {
	const base = !grand ? MIN_STEP.same : prev.clef === cur.clef ? MIN_STEP.sameGrand : MIN_STEP.cross;
	return base + (grand && cur.note.groupStart ? GROUP_EXTRA : 0);
}

/**
 * x positions (staff spaces) for one system's notes, justified between the clef
 * and the final barline: each gap keeps its proportion of its minimum (so a pair
 * on the same staff stays further apart than a pair across staves) and the whole
 * is stretched to fill the width, up to `MAX_STRETCH`.
 */
export function placeX(notes: ReadingNote[], widthSp: number, grand: boolean): number[] {
	if (notes.length === 0) return [];
	const first = FIRST_NOTE_X + EDGE;
	const last = widthSp - RIGHT_PAD - EDGE;
	const gaps = notes.map((n, i) => (i === 0 ? 0 : stepBefore(notes[i - 1], n, grand)));
	const total = gaps.reduce((a, b) => a + b, 0);
	const stretch = total > 0 ? Math.min(MAX_STRETCH, Math.max(1, (last - first) / total)) : 1;
	let x = first;
	return gaps.map((g) => {
		x += g * stretch;
		return +x.toFixed(3);
	});
}

/** The smallest width a system of these notes needs, staff spaces. */
export function minWidth(notes: ReadingNote[], grand: boolean): number {
	let total = 0;
	for (let i = 1; i < notes.length; i++) total += stepBefore(notes[i - 1], notes[i], grand);
	return FIRST_NOTE_X + EDGE + total + EDGE + RIGHT_PAD;
}

/** The units a line may be split between: a group on the grand staff (never split), a single note otherwise. */
function unitsOf(notes: ReadingNote[], grand: boolean): ReadingNote[][] {
	if (!grand) return notes.map((n) => [n]);
	const groups: ReadingNote[][] = [];
	for (const n of notes) {
		if (n.note.groupStart || groups.length === 0) groups.push([n]);
		else groups[groups.length - 1].push(n);
	}
	return groups;
}

function fillGreedy(units: ReadingNote[][], widthSp: number, grand: boolean): ReadingNote[][] {
	const out: ReadingNote[][] = [];
	let cur: ReadingNote[] = [];
	for (const u of units) {
		const joined = cur.concat(u);
		if (cur.length > 0 && minWidth(joined, grand) > widthSp) {
			out.push(cur);
			cur = u.slice();
		} else cur = joined;
	}
	if (cur.length > 0) out.push(cur);
	return out;
}

/**
 * Splits one printed line into the fewest systems that fit `widthSp`, then
 * balances them (a line of 17 becomes 9 + 8, not 15 + 2). Never splits a group.
 */
export function splitLine(notes: ReadingNote[], widthSp: number, grand: boolean): ReadingNote[][] {
	const units = unitsOf(notes, grand);
	const base = fillGreedy(units, widthSp, grand);
	const k = base.length;
	if (k <= 1) return base;
	let lo = 0;
	let hi = widthSp;
	for (let i = 0; i < 24; i++) {
		const mid = (lo + hi) / 2;
		if (fillGreedy(units, mid, grand).length <= k) hi = mid;
		else lo = mid;
	}
	return fillGreedy(units, hi, grand);
}

function buildSystem(
	key: string,
	notes: ReadingNote[],
	geo: Geometry,
	clefs: Clef[],
	wSp: number,
	first: boolean,
	last: boolean
): ReadingSystem {
	const grand = clefs.length === 2;
	const xs = placeX(notes, wSp, grand);
	const placed: PlacedNote[] = notes.map((n, k) => {
		const staff = (clefs.indexOf(n.clef) === 1 ? 1 : 0) as 0 | 1;
		const top = geo.staffTops[staff];
		return {
			n,
			x: xs[k],
			y: top + 4 - n.pos / 2,
			staff,
			stemUp: stemUp(n.pos),
			ledgers: ledgerPositions(n.pos).map((lp) => ({ y: top + 4 - lp / 2 }))
		};
	});
	return {
		key,
		line: notes[0]?.line ?? 0,
		first,
		last,
		widthSp: wSp,
		heightSp: geo.height,
		staffTops: geo.staffTops,
		labelY: geo.labelY,
		notes: placed
	};
}

/** Packs printed lines (each a list of systems) into pages no taller than `height` px. */
function packPages(
	lines: { line: number; systems: ReadingSystem[] }[],
	sysPx: number,
	height: number
): ReadingPage['lines'][] {
	const linePx = (n: number) => CAPTION_PX + n * sysPx;
	const pages: ReadingPage['lines'][] = [];
	let cur: ReadingPage['lines'] = [];
	let used = 0;
	for (const ln of lines) {
		const need = linePx(ln.systems.length);
		if (need > height) {
			// A printed line taller than the stage: split it by system across pages.
			if (cur.length > 0) pages.push(cur);
			cur = [];
			used = 0;
			let acc: ReadingSystem[] = [];
			let u = CAPTION_PX;
			for (const s of ln.systems) {
				if (acc.length > 0 && u + sysPx > height) {
					pages.push([{ line: ln.line, systems: acc }]);
					acc = [];
					u = CAPTION_PX;
				}
				acc.push(s);
				u += sysPx;
			}
			if (acc.length > 0) {
				cur.push({ line: ln.line, systems: acc });
				used = u;
			}
			continue;
		}
		if (cur.length > 0 && used + need > height) {
			pages.push(cur);
			cur = [];
			used = 0;
		}
		cur.push(ln);
		used += need;
	}
	if (cur.length > 0) pages.push(cur);
	return pages;
}

function pageHeightPx(page: ReadingPage['lines'], sysPx: number): number {
	return page.reduce((a, l) => a + CAPTION_PX + l.systems.length * sysPx, 0);
}

interface Candidate {
	sp: number;
	perSystem: number;
	pages: ReadingPage['lines'][];
	oversize: boolean;
}

/**
 * Lays an exercise out for a width and a height. Picks the biggest staff space
 * (from `SP_CANDIDATES`) such that the whole exercise fits one page and is at
 * least `MIN_SP_FOR_ONE_PAGE`; failing that the biggest (at least
 * `MIN_SP_FOR_PAGING`) that needs no more than one page per printed line;
 * failing that the biggest that fits at all; failing that the smallest.
 */
export function layoutReading(opts: ReadingLayoutOptions): ReadingLayout {
	const clefs = clefsOf(opts.clef);
	const grand = clefs.length === 2;
	const notes = readingNotes(opts.clef, opts.staves);
	const lineCount = opts.staves.length;
	const empty: ReadingLayout = {
		sp: SP_CANDIDATES[SP_CANDIDATES.length - 1],
		clefs,
		notes,
		pages: [],
		pageOfNote: [],
		perSystem: 0,
		lineCount
	};
	if (!(opts.width > 0 && opts.height > 0) || notes.length === 0) return empty;

	const geo = geometryFor(notes, clefs);
	const byLine: ReadingNote[][] = Array.from({ length: lineCount }, (_, li) =>
		notes.filter((n) => n.line === li)
	);

	let best: Candidate | null = null;
	let fallback: Candidate | null = null;
	let firstFit: Candidate | null = null;
	let last: Candidate | null = null;
	for (const sp of SP_CANDIDATES) {
		const wSp = opts.width / sp;
		const sysPx = geo.height * sp + SYSTEM_GAP_PX;
		const lines = byLine.map((ln, li) => {
			const parts = splitLine(ln, wSp, grand);
			return {
				line: li,
				systems: parts.map((p, si) =>
					buildSystem(`${li}.${si}`, p, geo, clefs, wSp, si === 0, si === parts.length - 1)
				)
			};
		});
		const pages = packPages(lines, sysPx, opts.height);
		const oversize = pages.some((p) => pageHeightPx(p, sysPx) > opts.height + 1);
		const per = Math.max(0, ...lines.flatMap((l) => l.systems.map((sy) => sy.notes.length)));
		const cand: Candidate = { sp, perSystem: per, pages, oversize };
		last = cand;
		if (!oversize && pages.length === 1 && sp >= MIN_SP_FOR_ONE_PAGE) {
			best = cand;
			break;
		}
		if (!oversize && pages.length <= lineCount && sp >= MIN_SP_FOR_PAGING && !fallback) fallback = cand;
		if (!oversize && !firstFit) firstFit = cand;
	}
	const chosen = best ?? fallback ?? firstFit ?? last!;
	const pages: ReadingPage[] = chosen.pages.map((lines, index) => ({ index, lines }));
	const pageOfNote: number[] = new Array<number>(notes.length).fill(0);
	for (const p of pages) {
		for (const l of p.lines) for (const s of l.systems) for (const pn of s.notes) pageOfNote[pn.n.index] = p.index;
	}
	return { sp: chosen.sp, clefs, notes, pages, pageOfNote, perSystem: chosen.perSystem, lineCount };
}

/** Head glyph and width for a note value, for the component. */
export function headFor(duration: StaffNote['duration']): { glyph: keyof typeof GLYPHS; width: number } {
	if (duration === 'w') return { glyph: 'noteheadWhole', width: ANCHORS.noteheadWholeWidth };
	if (duration === 'h') return { glyph: 'noteheadHalf', width: ANCHORS.noteheadBlackWidth };
	return { glyph: 'noteheadBlack', width: ANCHORS.noteheadBlackWidth };
}
