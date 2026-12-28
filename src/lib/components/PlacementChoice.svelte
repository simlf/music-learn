<script lang="ts">
	import Button from './Button.svelte';
	import { chooseStartTier } from '$lib/practice/levelState';
	import { markTierSeen } from '$lib/practice/tierPath';
	import type { TierId } from '$lib/practice/tiers';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * The placement question: what the player already knows, three answers,
	 * each a start tier. Shared by Today and /practice so both ask the same
	 * question the same way; choosing stores the tier (the one writer of
	 * startTier outside the settings control) and tells the host.
	 */
	interface Props {
		onChosen: (tier: TierId) => void | Promise<void>;
	}

	let { onChosen }: Props = $props();

	/** The placement answers, each a start tier: nothing yet, triads, triads and sevenths. */
	const PLACEMENT_CHOICES: { key: 'nothing' | 'triads' | 'sevenths'; tier: TierId }[] = [
		{ key: 'nothing', tier: 1 },
		{ key: 'triads', tier: 3 },
		{ key: 'sevenths', tier: 4 }
	];

	async function choose(tier: TierId): Promise<void> {
		chooseStartTier(tier);
		markTierSeen(tier);
		await onChosen(tier);
	}
</script>

<div data-testid="practice-placement">
	<p class="text-heading font-bold">{t('practice.placement.heading')}</p>
	<p class="text-body mt-2">{t('practice.placement.hint')}</p>
	<div class="mt-4 flex flex-col gap-4">
		{#each PLACEMENT_CHOICES as choice (choice.key)}
			<div>
				<Button
					type="button"
					variant="ghost"
					data-testid={`practice-placement-${choice.key}`}
					onclick={() => void choose(choice.tier)}
				>
					{t(`practice.placement.${choice.key}.label`)}
				</Button>
				<p class="text-body text-muted mt-1">{t(`practice.placement.${choice.key}.body`)}</p>
			</div>
		{/each}
	</div>
</div>
