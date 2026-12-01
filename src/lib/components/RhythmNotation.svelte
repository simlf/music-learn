<script lang="ts">
	import { GLYPHS, ENGRAVING } from '$lib/homework/smufl';
	import { TIE_DEPTH, TIE_Y, type RhythmLayout } from '$lib/homework/rhythmLayout';

	/**
	 * The written rhythm of an exercise, drawn from `layoutRhythm`'s geometry
	 * with baked Bravura outlines (no font, so it looks the same on every
	 * device). One SVG whose viewBox is in staff spaces, so it scales to its
	 * container: a 360px phone gets small notation that wraps into systems, a
	 * desktop gets it larger, and neither scrolls sideways.
	 *
	 * `cursorBeat` is the reveal mode and nothing else: while it is null the
	 * markup carries no hint of where the pulse is. When it is a beat number
	 * (from the start of the exercise) a vertical cursor and the notes struck
	 * on that beat are drawn in the accent colour.
	 */
	interface Props {
		layout: RhythmLayout;
		cursorBeat?: number | null;
		label: string;
	}

	let { layout, cursorBeat = null, label }: Props = $props();

	const cursor = $derived(cursorBeat === null ? null : layout.beatPosition(cursorBeat));

	function lit(startBeat: number, onset: boolean): boolean {
		return (
			cursorBeat !== null &&
			onset &&
			startBeat >= cursorBeat - 1e-9 &&
			startBeat < cursorBeat + 1 - 1e-9
		);
	}

	function tiePath(x1: number, x2: number): string {
		const mid = (x1 + x2) / 2;
		const bottom = TIE_Y + TIE_DEPTH;
		return `M${x1} ${TIE_Y} Q${mid} ${bottom + 0.35} ${x2} ${TIE_Y} Q${mid} ${bottom - 0.2} ${x1} ${TIE_Y}Z`;
	}
</script>

<svg
	viewBox="0 0 {layout.width} {layout.height}"
	class="block w-full"
	style="max-width: 44rem;"
	role="img"
	aria-label={label}
	data-testid="rhythm-notation"
>
	{#each layout.systems as system (system.index)}
		<g transform="translate(0 {system.y})" data-testid="rhythm-system-{system.index}">
			<line
				x1={system.x0}
				x2={system.x1}
				y1="0"
				y2="0"
				stroke="var(--color-ink)"
				stroke-width={ENGRAVING.staffLine}
			/>
			{#each system.barlines as bar, b (b)}
				{#if bar.final}
					<rect
						x={bar.x - ENGRAVING.thickBarline - ENGRAVING.barlineSeparation - ENGRAVING.thinBarline}
						y="-1.3"
						width={ENGRAVING.thinBarline}
						height="2.6"
						fill="var(--color-ink)"
					/>
					<rect
						x={bar.x - ENGRAVING.thickBarline}
						y="-1.3"
						width={ENGRAVING.thickBarline}
						height="2.6"
						fill="var(--color-ink)"
					/>
				{:else}
					<rect
						x={bar.x - ENGRAVING.thinBarline}
						y="-1.3"
						width={ENGRAVING.thinBarline}
						height="2.6"
						fill="var(--color-ink)"
					/>
				{/if}
			{/each}
			{#each system.timeSignatures as sig, s (s)}
				{#each [...sig.numerator, ...sig.denominator] as g, k (k)}
					<path
						d={GLYPHS[g.glyph].d}
						transform="translate({g.x} {g.y})"
						fill="var(--color-ink)"
						data-testid="rhythm-timesig"
					/>
				{/each}
			{/each}
		</g>
	{/each}

	{#each layout.beams as beam, b (b)}
		<rect
			x={beam.x1}
			y={layout.systems[beam.system].y + beam.y}
			width={beam.x2 - beam.x1}
			height={beam.height}
			fill="var(--color-ink)"
		/>
	{/each}

	{#each layout.ties as tie, t (t)}
		<path
			d={tiePath(tie.x1, tie.x2)}
			transform="translate(0 {layout.systems[tie.system].y})"
			fill="var(--color-ink)"
			data-testid="rhythm-tie"
		/>
	{/each}

	{#each layout.notes as note (note.index)}
		{@const y = layout.systems[note.system].y}
		{@const color = lit(note.startBeat, note.onset) ? 'var(--color-vermilion)' : 'var(--color-ink)'}
		<g
			transform="translate(0 {y})"
			fill={color}
			stroke="none"
			data-testid="rhythm-note-{note.index}"
			data-rest={note.rest}
			data-lit={cursorBeat === null ? undefined : lit(note.startBeat, note.onset)}
		>
			<path d={GLYPHS[note.head.glyph].d} transform="translate({note.head.x} {note.head.y})" />
			{#if note.dot}
				<path d={GLYPHS[note.dot.glyph].d} transform="translate({note.dot.x} {note.dot.y})" />
			{/if}
			{#if note.stem}
				<rect
					x={note.stem.x - ENGRAVING.stem / 2}
					y={note.stem.y2}
					width={ENGRAVING.stem}
					height={note.stem.y1 - note.stem.y2}
				/>
			{/if}
			{#if note.flag}
				<path d={GLYPHS[note.flag.glyph].d} transform="translate({note.flag.x} {note.flag.y})" />
			{/if}
		</g>
	{/each}

	{#if cursor}
		{@const system = layout.systems[cursor.system]}
		<rect
			x={cursor.x - 0.09}
			y={system.top}
			width="0.18"
			height={system.height}
			fill="var(--color-vermilion)"
			data-testid="rhythm-playhead"
			data-system={cursor.system}
		/>
	{/if}
</svg>
