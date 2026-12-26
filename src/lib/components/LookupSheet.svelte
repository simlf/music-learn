<script lang="ts">
	import { onMount } from 'svelte';
	import LookupPanel from './LookupPanel.svelte';
	import { closeLookup, lookupSheet } from '$lib/ui/lookupSheet.svelte';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * The Lookup sheet: the whole Lookup panel over the current page. Escape,
	 * the backdrop and the Close button all dismiss it, and the page beneath
	 * keeps its place. The panel is re-mounted per open so a new chord always
	 * starts from a clean field.
	 */
	const open = $derived(lookupSheet());

	onMount(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key === 'Escape' && lookupSheet() !== null) closeLookup();
		};
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	});
</script>

{#if open}
	<div class="sheet-backdrop" data-testid="lookup-backdrop" role="presentation" onclick={closeLookup}></div>
	<div
		class="sheet bg-paper text-ink"
		role="dialog"
		aria-modal="true"
		aria-label={t('home.title')}
		data-testid="lookup-sheet"
	>
		<div class="sheet-head">
			<h2 class="text-heading font-bold">{t('home.title')}</h2>
			<button type="button" class="sheet-close" onclick={closeLookup}>{t('today.sheet.close')}</button>
		</div>
		{#key open.opened}
			<LookupPanel initialSymbol={open.symbol} onLeave={closeLookup} />
		{/key}
	</div>
{/if}

<style>
	.sheet-backdrop {
		position: fixed;
		inset: 0;
		z-index: 60;
		background: rgb(12 12 12 / 0.45);
	}

	.sheet {
		position: fixed;
		z-index: 61;
		left: 0;
		right: 0;
		bottom: 0;
		max-height: 92vh;
		overflow-y: auto;
		padding: 12px 16px calc(24px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--color-ink);
	}

	@media (min-width: 640px) {
		.sheet {
			left: 50%;
			right: auto;
			width: min(44rem, 100%);
			transform: translateX(-50%);
			border: 1px solid var(--color-ink);
		}
	}

	.sheet-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 8px;
	}

	.sheet-close {
		min-height: 44px;
		min-width: 44px;
		padding: 0 12px;
		border: 1px solid var(--color-ink);
		background: transparent;
		font-weight: 700;
		cursor: pointer;
	}
</style>
