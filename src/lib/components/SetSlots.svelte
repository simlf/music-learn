<script lang="ts">
	import Button from '$lib/components/Button.svelte';
	import { SET_SLOTS } from '$lib/practice/songSet';
	import type { Song } from '$lib/practice/songs';
	import { tuneColour } from '$lib/ui/tuneColour';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * The set: three slots, filled in the order tunes joined (a tune joins once
	 * every bar is in ink). With all three filled the band can play them
	 * straight through.
	 */
	interface Props {
		tunes: readonly Song[];
	}

	let { tunes }: Props = $props();

	const slots = $derived(Array.from({ length: SET_SLOTS }, (_, index) => tunes[index]));
</script>

<section class="set" aria-labelledby="set-heading" data-testid="set-slots">
	<h2 id="set-heading" class="text-heading font-bold">{t('set.heading')}</h2>
	<p class="text-body text-muted mt-1">{t('set.hint')}</p>
	<ul class="mt-3 grid list-none grid-cols-3 gap-2 p-0">
		{#each slots as tune, index (index)}
			<li
				class="slot"
				class:slot--filled={tune !== undefined}
				data-testid="set-slot"
				data-filled={tune !== undefined}
				style:--color-tune={tune === undefined ? undefined : tuneColour(tune.presetId ?? tune.id)}
			>
				{#if tune !== undefined}
					<span class="font-display slot-name">{tune.name}</span>
				{:else}
					<span class="text-label text-muted">{t('set.slot').replace('{N}', String(index + 1))}</span>
				{/if}
			</li>
		{/each}
	</ul>
	{#if tunes.length === SET_SLOTS}
		<div class="mt-3">
			<Button href="/set" variant="primary" data-testid="set-play">{t('set.play')}</Button>
		</div>
	{/if}
</section>

<style>
	.set {
		margin-top: 24px;
	}

	.slot {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 8px;
		min-height: 88px;
		padding: 10px;
		border: 1px dashed var(--color-pencil);
	}

	.slot--filled {
		border: 1px solid var(--color-ink);
		border-top: 4px solid var(--color-tune);
		background: var(--color-paper-bright);
	}

	.slot-name {
		font-size: 1.25rem;
		line-height: 1.05;
		text-transform: uppercase;
		overflow-wrap: anywhere;
	}
</style>
