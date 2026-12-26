<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import Button from './Button.svelte';
	import LookupPanel from './LookupPanel.svelte';
	import { closeLookup, lookupSheet } from '$lib/ui/lookupSheet.svelte';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * The Lookup sheet: the whole Lookup panel over the current page, in a
	 * native modal <dialog>, which traps focus, makes the page behind inert and
	 * closes on Escape. The backdrop and the Close button dismiss it too, as
	 * does any navigation (a back gesture must not leave it over the new page),
	 * and focus returns to whatever opened it. The panel is re-mounted per open
	 * so a new chord always starts from a clean field.
	 */
	const open = $derived(lookupSheet());

	let dialog = $state<HTMLDialogElement | null>(null);
	let opener: HTMLElement | null = null;

	afterNavigate(() => closeLookup());

	$effect(() => {
		if (open && dialog && !dialog.open) {
			opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
			dialog.showModal();
		} else if (!open && opener) {
			opener.focus();
			opener = null;
		}
	});

	function onDialogClick(event: MouseEvent): void {
		// With no padding on the dialog, only a ::backdrop tap lands on the element itself.
		if (event.target === dialog) closeLookup();
	}
</script>

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<dialog
		bind:this={dialog}
		class="sheet bg-paper text-ink"
		aria-label={t('home.title')}
		data-testid="lookup-sheet"
		onclose={closeLookup}
		onclick={onDialogClick}
	>
		<div class="sheet-body">
		<div class="sheet-head">
			<h2 class="text-heading font-bold">{t('home.title')}</h2>
			<Button type="button" variant="ghost" onclick={closeLookup}>{t('today.sheet.close')}</Button>
		</div>
		{#key open.opened}
			<LookupPanel initialSymbol={open.symbol} onLeave={closeLookup} />
		{/key}
		</div>
	</dialog>
{/if}

<style>
	.sheet {
		inset: 0;
		margin: auto 0 0 0;
		width: 100%;
		max-width: none;
		max-height: 92vh;
		overflow-y: auto;
		padding: 0;
		border: 0;
		border-top: 1px solid var(--color-ink);
		color: var(--color-ink);
	}

	.sheet::backdrop {
		background: rgb(12 12 12 / 0.45);
	}

	@media (min-width: 640px) {
		.sheet {
			margin: auto;
			width: min(44rem, 100%);
			border: 1px solid var(--color-ink);
		}
	}

	/* Padding lives here, not on the dialog, so a tap on it is never read as a backdrop tap.
	   8px sides: the inline keyboard's eight white keys must each stay 44px wide at 375px. */
	.sheet-body {
		padding: 12px 8px calc(24px + env(safe-area-inset-bottom));
	}

	@media (min-width: 640px) {
		.sheet-body {
			padding-inline: 16px;
		}
	}

	.sheet-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 8px;
	}
</style>
