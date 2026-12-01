<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * The compact header of an opened homework exercise: back to the list,
	 * "p.34 · No.7" with a one-line description under it, the previous and next
	 * exercise of the book, and room for extras on the right (the note-reading
	 * drill puts its MIDI chip and hint there). 44 px tall, the whole cost of
	 * "which exercise is this and how do I leave", so the exercise itself starts
	 * right under it. Shared by the note-reading and rhythm screens.
	 */
	interface Props {
		page: number;
		number: number;
		/** One short line under the title, e.g. "Treble clef, 29 notes". */
		sub: string;
		onBack: () => void;
		onPrev?: (() => void) | null;
		onNext?: (() => void) | null;
		extras?: Snippet;
	}

	let { page, number, sub, onBack, onPrev = null, onNext = null, extras }: Props = $props();
</script>

<header
	class="drill-header bg-paper-bright border-ink flex shrink-0 items-center gap-1 border-b-2 px-1"
	data-testid="homework-drill-header"
>
	<button type="button" class="icon-btn" aria-label={t('homework.drill.back')} onclick={onBack} data-testid="homework-back">
		<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
			<path d="M20 12H5M11 5l-7 7 7 7" />
		</svg>
	</button>
	<div class="min-w-0 flex-1 leading-tight">
		<h1
			class="text-body truncate font-bold"
			aria-label={t('homework.exercise.title').replace('{PAGE}', String(page)).replace('{N}', String(number))}
			data-testid="homework-exercise-title"
		>
			{t('homework.drill.title').replace('{PAGE}', String(page)).replace('{N}', String(number))}
		</h1>
		<p
			class="text-label truncate font-mono uppercase"
			style="letter-spacing: 0.1em; color: var(--color-muted);"
			data-testid="homework-exercise-sub"
		>
			{sub}
		</p>
	</div>
	{#if onPrev}
		<button type="button" class="icon-btn" aria-label={t('homework.drill.prev')} onclick={onPrev} data-testid="homework-prev">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
		</button>
	{/if}
	{#if onNext}
		<button type="button" class="icon-btn" aria-label={t('homework.drill.next')} onclick={onNext} data-testid="homework-next">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
		</button>
	{/if}
	{@render extras?.()}
</header>

<style>
	.drill-header {
		height: 44px;
	}
	@media (orientation: landscape) and (max-height: 500px) {
		.drill-header {
			height: 36px;
		}
		.icon-btn {
			height: 36px;
			width: 40px;
		}
	}
	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		flex: none;
		background: none;
		border: 0;
		color: var(--color-ink);
		cursor: pointer;
	}
</style>
