<script lang="ts">
	import { t } from '$lib/i18n/locale.svelte';
	import { clefReferencePosition, noteName, type Clef } from '$lib/homework/notation';
	import {
		CAPTION_PX,
		SYSTEM_GAP_PX,
		headFor,
		layoutReading,
		type PlacedNote,
		type ReadingSystem
	} from '$lib/homework/readingLayout';
	import type { Verdict } from '$lib/homework/readingDrill';
	import { ANCHORS, ENGRAVING, GLYPHS } from '$lib/homework/smufl';

	/**
	 * The engraved page of a note-reading exercise, fitted to the room it is
	 * given ("page at a glance"). It measures itself, asks `layoutReading` for
	 * systems that fit that width and as many printed lines as fit that height,
	 * and draws them with baked Bravura outlines. Nothing here scrolls: if the
	 * exercise does not fit one page it pages by printed line, and the page
	 * follows the cursor.
	 *
	 * It is presentational. The drill owns the cursor and the verdicts and passes
	 * them in; `cursor` null means a plain page with no marker at all.
	 * Tapping a note reports it through `onNoteTap` so the drill can resume there.
	 */
	interface Props {
		clef: Clef | 'grand';
		/** One data string per printed line (see readingData.ts). */
		staves: string[];
		/** Index of the note to read now (or one past the last when finished). Null: no cursor. */
		cursor?: number | null;
		/** One verdict per note, null while unanswered. */
		results?: (Verdict | null)[];
		onNoteTap?: (index: number) => void;
	}

	let { clef, staves, cursor = null, results = [], onNoteTap }: Props = $props();

	/** Height of the page-turn strip, px, when the exercise needs more than one page. */
	const PAGER_PX = 36;

	let box = $state<HTMLDivElement | null>(null);
	let boxW = $state(0);
	let boxH = $state(0);

	// Measure the room we were given and follow it (rotation, browser bar). A guarded
	// ResizeObserver, as PianoKeyboard does: jsdom has none, and the first read below
	// is enough for it.
	$effect(() => {
		if (!box) return;
		const el = box;
		const measure = (): void => {
			boxW = el.clientWidth;
			boxH = el.clientHeight;
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	});

	const full = $derived(layoutReading({ clef, staves, width: boxW, height: boxH }));
	const layout = $derived(
		full.pages.length > 1 && boxH > PAGER_PX
			? layoutReading({ clef, staves, width: boxW, height: boxH - PAGER_PX })
			: full
	);

	/** A page the player turned to by hand; cleared whenever the cursor moves so the page follows the reading. */
	let manualPage = $state<number | null>(null);
	$effect(() => {
		void cursor;
		manualPage = null;
	});

	const lastNote = $derived(layout.notes.length - 1);
	const autoPage = $derived(
		cursor === null || lastNote < 0 ? 0 : (layout.pageOfNote[Math.min(Math.max(cursor, 0), lastNote)] ?? 0)
	);
	const pageIndex = $derived(Math.max(0, Math.min(layout.pages.length - 1, manualPage ?? autoPage)));
	const page = $derived(layout.pages[pageIndex]);
	const pageCount = $derived(layout.pages.length);

	function stateOf(i: number): 'current' | 'ok' | 'bad' | 'todo' {
		if (cursor !== null && i === cursor) return 'current';
		const r = results[i];
		return r === 'ok' ? 'ok' : r === 'bad' ? 'bad' : 'todo';
	}

	function stemX(p: PlacedNote, headWidth: number): number {
		const left = p.x - headWidth / 2;
		return p.stemUp
			? left + ANCHORS.stemUp.x - ENGRAVING.stem / 2
			: left + ANCHORS.stemDown.x + ENGRAVING.stem / 2;
	}

	function systemClass(s: ReadingSystem): string {
		return s.last ? 'last' : 'cont';
	}
</script>

<div
	class="flex h-full w-full flex-col"
	data-testid="reading-staff"
	data-clef={clef}
	data-sp={layout.sp}
	data-page={pageIndex}
	data-pages={pageCount}
>
	<div class="min-h-0 flex-1" bind:this={box}>
		{#if page}
			<div class="flex h-full flex-col">
				{#each page.lines as ln (ln.line)}
					<p
						class="text-label font-mono uppercase"
						style="height: {CAPTION_PX}px; line-height: {CAPTION_PX}px; letter-spacing: 0.12em; color: var(--color-muted);"
					>
						{t('homework.reading.line')
							.replace('{N}', String(ln.line + 1))
							.replace('{TOTAL}', String(layout.lineCount))}
					</p>
					{#each ln.systems as s (s.key)}
						{@const tops = s.staffTops}
						{@const bottom = tops[tops.length - 1] + 4}
						{@const cur = s.notes.find((p) => stateOf(p.n.index) === 'current')}
						<svg
							class="block {systemClass(s)}"
							style="margin-bottom: {SYSTEM_GAP_PX}px; overflow: visible;"
							viewBox="0 0 {s.widthSp} {s.heightSp}"
							width={s.widthSp * layout.sp}
							height={s.heightSp * layout.sp}
							role="group"
							aria-label={t('homework.reading.staff')
								.replace('{N}', String(s.line + 1))
								.replace('{TOTAL}', String(layout.lineCount))}
							data-testid="reading-system-{s.key}"
						>
							{#if cur}
								<rect
									x={cur.x - 1.55}
									y="0"
									width="3.1"
									height={s.heightSp}
									fill="var(--color-vermilion)"
									opacity="0.13"
									data-testid="reading-cursor"
								/>
							{/if}
							{#each tops as top, si (si)}
								{#each [0, 1, 2, 3, 4] as k (k)}
									<line
										x1="0.05"
										x2={s.widthSp - 0.15}
										y1={top + k}
										y2={top + k}
										stroke="var(--color-ink)"
										stroke-width={ENGRAVING.staffLine}
									/>
								{/each}
							{/each}
							<line
								x1="0.05"
								x2="0.05"
								y1={tops[0]}
								y2={bottom}
								stroke="var(--color-ink)"
								stroke-width={ENGRAVING.thinBarline}
							/>
							{#if s.last}
								<line
									x1={s.widthSp - 0.7}
									x2={s.widthSp - 0.7}
									y1={tops[0]}
									y2={bottom}
									stroke="var(--color-ink)"
									stroke-width={ENGRAVING.thinBarline}
								/>
								<line
									x1={s.widthSp - 0.29}
									x2={s.widthSp - 0.29}
									y1={tops[0]}
									y2={bottom}
									stroke="var(--color-ink)"
									stroke-width={ENGRAVING.thickBarline}
								/>
							{:else}
								<line
									x1={s.widthSp - 0.15}
									x2={s.widthSp - 0.15}
									y1={tops[0]}
									y2={bottom}
									stroke="var(--color-ink)"
									stroke-width={ENGRAVING.thinBarline}
								/>
							{/if}
							{#each layout.clefs as c, si (c)}
								<path
									d={c === 'treble' ? GLYPHS.gClef.d : GLYPHS.fClef.d}
									transform="translate(0.75 {tops[si] + 4 - clefReferencePosition(c) / 2})"
									fill="var(--color-ink)"
									data-testid="reading-clef-{c}"
								/>
							{/each}
							{#each s.notes as p (p.n.index)}
								{@const head = headFor(p.n.note.duration)}
								{@const st = stateOf(p.n.index)}
								{@const ink = st === 'current' || st === 'bad' ? 'var(--color-vermilion)' : 'var(--color-ink)'}
								<g
									data-testid="reading-note-{p.n.index}"
									data-note={noteName(p.n.note)}
									data-staff={p.n.clef}
									data-state={st}
									opacity={st === 'ok' ? 0.38 : 1}
								>
									{#each p.ledgers as lg (lg.y)}
										<line
											x1={p.x - 1}
											x2={p.x + 1}
											y1={lg.y}
											y2={lg.y}
											stroke={ink}
											stroke-width={ENGRAVING.thinBarline}
										/>
									{/each}
									<path
										d={GLYPHS[head.glyph].d}
										transform="translate({p.x - head.width / 2} {p.y})"
										fill={ink}
									/>
									{#if p.n.note.duration !== 'w'}
										<line
											x1={stemX(p, head.width)}
											x2={stemX(p, head.width)}
											y1={p.y + (p.stemUp ? ANCHORS.stemUp.y : ANCHORS.stemDown.y)}
											y2={p.y + (p.stemUp ? -ENGRAVING.stemLength : ENGRAVING.stemLength)}
											stroke={ink}
											stroke-width={ENGRAVING.stem}
										/>
									{/if}
									{#if onNoteTap}
										<rect
											x={p.x - 1.5}
											y={Math.min(p.y, tops[0]) - 1.6}
											width="3"
											height={Math.abs(p.y - tops[0]) + 3.2}
											fill="transparent"
											style="cursor: pointer;"
											role="button"
											tabindex="-1"
											aria-label={t('homework.reading.note').replace('{N}', String(p.n.index + 1))}
											onclick={() => onNoteTap(p.n.index)}
											onkeydown={(e) => {
												if (e.key === 'Enter' || e.key === ' ') onNoteTap(p.n.index);
											}}
											data-testid="reading-hit-{p.n.index}"
										/>
									{/if}
								</g>
								{#if st === 'ok' || st === 'bad'}
									<text
										x={p.x}
										y={s.labelY}
										text-anchor="middle"
										font-family="'Courier New', Courier, monospace"
										font-weight="700"
										font-size="0.95"
										fill={st === 'bad' ? 'var(--color-vermilion)' : 'var(--color-muted)'}
										data-testid="reading-label-{p.n.index}"
									>
										{p.n.note.letter}
									</text>
								{/if}
							{/each}
						</svg>
					{/each}
				{/each}
			</div>
		{/if}
	</div>
	{#if pageCount > 1}
		<div
			class="flex items-center justify-between border-t"
			style="height: {PAGER_PX}px; border-color: var(--color-faint);"
			data-testid="reading-pager"
		>
			<button
				type="button"
				class="pager-btn font-mono uppercase"
				disabled={pageIndex === 0}
				onclick={() => (manualPage = pageIndex - 1)}
				data-testid="reading-page-prev"
			>
				‹ {t('homework.reading.page.prev')}
			</button>
			<span class="text-label font-mono uppercase" style="letter-spacing: 0.1em;" data-testid="reading-page-label">
				{t('homework.reading.page')
					.replace('{N}', String(pageIndex + 1))
					.replace('{TOTAL}', String(pageCount))}
			</span>
			<button
				type="button"
				class="pager-btn font-mono uppercase"
				disabled={pageIndex === pageCount - 1}
				onclick={() => (manualPage = pageIndex + 1)}
				data-testid="reading-page-next"
			>
				{t('homework.reading.page.next')} ›
			</button>
		</div>
	{/if}
</div>

<style>
	.pager-btn {
		min-height: 36px;
		min-width: 44px;
		padding: 0 10px;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.1em;
		background: none;
		border: 0;
		color: var(--color-ink);
		cursor: pointer;
	}
	.pager-btn:disabled {
		opacity: 0.3;
		cursor: default;
	}
</style>
