<script lang="ts">
	import {
		clefReferencePosition,
		ledgerPositions,
		noteName,
		parseStaffLine,
		staffPosition,
		stemUp,
		type Clef
	} from '$lib/homework/notation';
	import { GLYPHS } from '$lib/homework/smufl';

	/**
	 * The engraved staff for a note-reading exercise: one SVG per printed
	 * line, drawn from the transcribed data (never from a scan). A single
	 * treble or bass staff, or a grand staff (treble over bass) for hybrid
	 * reading, where every note says which staff it sits on. Ledger lines,
	 * note heads and stems; it is a page to read, so it has no state.
	 */
	interface Props {
		clef: Clef | 'grand';
		/** One data string per printed line (see readingData.ts). */
		staves: string[];
	}

	let { clef, staves }: Props = $props();

	const GAP = 10;
	/** Left edge of a clef, in the same units as the staff. */
	const CLEF_X = 10;
	const STEP_X = 34;
	const GROUP_GAP = 16;
	const LEFT = 62;
	const TOP = 56;
	const STAFF_H = GAP * 4;
	/** Distance between the two staves of a grand staff (bottom line of treble to top line of bass). */
	const STAFF_GAP = 92;
	const BOTTOM = 52;

	const staffTops = $derived(clef === 'grand' ? [TOP, TOP + STAFF_H + STAFF_GAP] : [TOP]);
	const staffClefs = $derived<Clef[]>(clef === 'grand' ? ['treble', 'bass'] : [clef]);
	const height = $derived(staffTops[staffTops.length - 1] + STAFF_H + BOTTOM);

	/** Y of a staff position (0 = bottom line) on the staff whose top line is at `top`. */
	function yOf(pos: number, top: number): number {
		return top + STAFF_H - (pos * GAP) / 2;
	}

	const lines = $derived(
		staves.map((line) => {
			let x = LEFT;
			let first = true;
			const notes = parseStaffLine(line).map((note) => {
				x += first ? STEP_X / 2 : note.groupStart ? STEP_X + GROUP_GAP : STEP_X;
				first = false;
				return { note, x };
			});
			return { notes, width: x + STEP_X / 2 + 16 };
		})
	);

	/** Global index of the first note of each line. */
	const offsets = $derived(
		lines.reduce<number[]>((acc, _l, i) => {
			acc.push(i === 0 ? 0 : acc[i - 1] + lines[i - 1].notes.length);
			return acc;
		}, [])
	);

	function staffIndexOf(noteClef: Clef | undefined): number {
		const i = noteClef ? staffClefs.indexOf(noteClef) : 0;
		return i < 0 ? 0 : i;
	}
</script>

<div class="flex flex-col gap-4" data-testid="reading-staff" data-clef={clef}>
	{#each lines as line, lineIndex (lineIndex)}
		<div class="overflow-x-auto">
			<svg
				viewBox="0 0 {line.width} {height}"
				style="min-width: {line.width}px; max-width: 100%; height: auto;"
				role="img"
				aria-label="{clef} staff, line {lineIndex + 1}"
				data-testid="reading-line-{lineIndex}"
			>
				{#each staffTops as top, s (s)}
					{#each [0, 2, 4, 6, 8] as pos (pos)}
						<line
							x1="4"
							x2={line.width - 8}
							y1={yOf(pos, top)}
							y2={yOf(pos, top)}
							stroke="var(--color-ink)"
							stroke-width="1.2"
						/>
					{/each}
					<!-- SMuFL outline: its origin IS the clef's reference line, so the G clef curl wraps the G
					line (2nd from the bottom, pos 2) and the F clef's dots straddle the F line (4th, pos 6). -->
					<path
						d={GLYPHS[staffClefs[s] === 'treble' ? 'gClef' : 'fClef'].d}
						transform="translate({CLEF_X} {yOf(clefReferencePosition(staffClefs[s]), top)}) scale({GAP})"
						fill="var(--color-ink)"
						data-testid="reading-clef-{staffClefs[s]}"
						aria-hidden="true"
					/>
				{/each}
				<line
					x1="4"
					x2="4"
					y1={yOf(8, staffTops[0])}
					y2={yOf(0, staffTops[staffTops.length - 1])}
					stroke="var(--color-ink)"
					stroke-width="1.6"
				/>
				<line
					x1={line.width - 8}
					x2={line.width - 8}
					y1={yOf(8, staffTops[0])}
					y2={yOf(0, staffTops[staffTops.length - 1])}
					stroke="var(--color-ink)"
					stroke-width="3"
				/>
				{#each line.notes as { note, x: cx }, column (column)}
					{@const s = staffIndexOf(note.clef)}
					{@const top = staffTops[s]}
					{@const pos = staffPosition(note, staffClefs[s])}
					{@const cy = yOf(pos, top)}
					{@const up = stemUp(pos)}
					<g
						data-testid="reading-note-{offsets[lineIndex] + column}"
						data-note={noteName(note)}
						data-staff={staffClefs[s]}
					>
						{#each ledgerPositions(pos) as lp (lp)}
							<line
								x1={cx - 11}
								x2={cx + 11}
								y1={yOf(lp, top)}
								y2={yOf(lp, top)}
								stroke="var(--color-ink)"
								stroke-width="1.2"
							/>
						{/each}
						<ellipse
							{cx}
							{cy}
							rx="6.4"
							ry="4.7"
							transform="rotate(-20 {cx} {cy})"
							fill={note.duration === 'h' || note.duration === 'w'
								? 'var(--color-paper)'
								: 'var(--color-ink)'}
							stroke="var(--color-ink)"
							stroke-width={note.duration === 'q' ? 1 : 2}
						/>
						{#if note.duration !== 'w'}
							<line
								x1={up ? cx + 6 : cx - 6}
								x2={up ? cx + 6 : cx - 6}
								y1={cy}
								y2={up ? cy - 31 : cy + 31}
								stroke="var(--color-ink)"
								stroke-width="1.4"
							/>
						{/if}
					</g>
				{/each}
			</svg>
		</div>
	{/each}
</div>
