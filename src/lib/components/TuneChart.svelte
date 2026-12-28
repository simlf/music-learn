<script lang="ts">
	import { chordText } from '$lib/theory/chord';
	import { barRows, BARS_PER_ROW, type Bar, type SongSection } from '$lib/practice/songBars';
	import type { BarInk } from '$lib/practice/ink';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * A tune's chart, four bars to a row. A bar is ink once its chord is known
	 * and pencil until then: its chord is set in ink or in the readable muted
	 * grey (the pencil colour sits under the text floor, so it never carries a
	 * chord). Today's bars carry a tune-colour rule above them; `inked` marks bars that turned to ink this
	 * round. Every chord is a button that opens Lookup.
	 */
	interface Props {
		bars: readonly Bar[];
		ink: readonly BarInk[];
		sections?: readonly SongSection[];
		/** Bars the next round plays, half-open [start, end). */
		today?: { start: number; end: number } | null;
		/** Bar indexes that turned to ink this round. */
		inked?: ReadonlySet<number>;
		/** The bar the band is playing right now (a tune bar index), or null. */
		lit?: number | null;
		/**
		 * Tune index of the first bar of `bars`, when the chart shows a range.
		 * `bars` and `ink` are the range's own; `sections`, `today`, `inked` and
		 * `lit` stay in tune bar indexes.
		 */
		offset?: number;
		onChord?: (symbol: string) => void;
	}

	let {
		bars,
		ink,
		sections = [],
		today = null,
		inked = new Set<number>(),
		lit = null,
		offset = 0,
		onChord
	}: Props = $props();

	const rows = $derived(barRows(bars));
	const sectionAt = $derived(new Map(sections.map((section) => [section.bar, section.letter])));

	function isToday(index: number): boolean {
		return today !== null && index >= today.start && index < today.end;
	}
</script>

<div class="chart" data-testid="tune-chart" role="list">
	{#each rows as row, rowIndex (rowIndex)}
		<div class="row" role="presentation">
			{#each row as bar, column (column)}
				{@const index = offset + rowIndex * BARS_PER_ROW + column}
				{@const position = rowIndex * BARS_PER_ROW + column}
				{@const letter = sectionAt.get(index)}
				<div
					class="bar"
					data-barline
					class:bar--ink={ink[position] === 'ink'}
					class:bar--today={isToday(index)}
					class:bar--new={inked.has(index)}
					class:bar--lit={lit === index}
					data-testid="chart-bar"
					data-bar={index}
					data-ink={ink[position]}
					data-today={isToday(index) ? '' : undefined}
					data-new={inked.has(index) ? '' : undefined}
					data-lit={lit === index ? '' : undefined}
					role="listitem"
				>
					{#if letter !== undefined}
						<span class="letter" data-testid="chart-section">{letter}</span>
					{/if}
					<span class="chords">
						{#each bar as symbol, position (position)}
							<button
								type="button"
								class="chord font-chord"
								data-testid="chart-chord"
								aria-label={t('today.chart.chordAria').replace('{SYMBOL}', symbol)}
								onclick={() => onChord?.(symbol)}
							>
								{chordText(symbol)}
							</button>
						{/each}
					</span>
					<span class="state">
						{ink[position] === 'ink' ? t('today.chart.ink') : t('today.chart.pencil')}
						{#if inked.has(index)}· {t('today.chart.newInk')}{/if}
					</span>
				</div>
			{/each}
		</div>
	{/each}
</div>

<style>
	.chart {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.row {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0;
	}

	/* A lead sheet's barlines: one on each bar's left, one closing the row. The
	   chart ends on a double barline. */
	.bar {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		min-height: 56px;
		padding: 4px;
		border-left: 2px solid var(--color-ink);
		color: var(--color-muted);
	}

	.bar:last-child {
		border-right: 2px solid var(--color-ink);
	}

	.row:last-child .bar:last-child {
		border-right: 5px double var(--color-ink);
	}

	.bar--ink {
		color: var(--color-ink);
	}

	.bar--today {
		border-top: 4px solid var(--color-tune);
		background: var(--color-tint);
	}

	.bar--new {
		background: var(--color-tint);
		outline: 2px solid var(--color-tune);
		outline-offset: -3px;
	}

	.bar--lit {
		outline: 3px solid var(--color-ink);
		outline-offset: -3px;
	}

	.letter {
		position: absolute;
		top: -9px;
		left: 6px;
		min-width: 20px;
		height: 20px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: 1px solid var(--color-ink);
		background: var(--color-paper);
		color: var(--color-ink);
		font-size: 12px;
		font-weight: 700;
		line-height: 1;
	}

	.chords {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0 2px;
	}

	.chord {
		min-height: 44px;
		min-width: 44px;
		padding: 0 2px;
		background: none;
		border: none;
		color: inherit;
		font-size: 1.35rem;
		line-height: 1;
		cursor: pointer;
	}

	.chord:hover,
	.chord:focus-visible {
		text-decoration: underline;
		text-underline-offset: 4px;
	}

	/* The state word is for screen readers: ink and pencil are drawn, not written. */
	.state {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
