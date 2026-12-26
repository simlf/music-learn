<script lang="ts">
	import { onMount } from 'svelte';
	import Button from './Button.svelte';
	import TierPath from './TierPath.svelte';
	import { chooseStartTier, getLevelState } from '$lib/practice/levelState';
	import { loadDueWithIntroduction } from '$lib/practice/reviewLoad';
	import { availableTierIds, type TierId } from '$lib/practice/tiers';
	import { markTierSeen, tierPath, type TierPath as TierPathData } from '$lib/practice/tierPath';
	import { remainingIntroBudget, trickleSpentToday } from '$lib/srs/introBudget';
	import { getAllCards } from '$lib/srs/deck';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * The tier ladder and its Change control, which used to sit on Practice's
	 * pre-start card and now live in settings. Changing the tier applies at
	 * once with no confirmation; the round is re-planned the next time Today
	 * starts one.
	 */

	let currentTier = $state<TierId>(getLevelState().currentTier);
	let path = $state<TierPathData | null>(null);
	let open = $state(false);
	let notice = $state<string | null>(null);

	async function refreshPath(): Promise<void> {
		const level = getLevelState();
		currentTier = level.currentTier;
		try {
			const cards = await getAllCards();
			path = tierPath(level, Array.isArray(cards) ? cards : []);
		} catch {
			// The ladder is decoration on the control; the plain tier line stands in.
			path = null;
		}
	}

	async function changeTier(tier: TierId): Promise<void> {
		chooseStartTier(tier);
		markTierSeen(tier);
		const budgetBefore = remainingIntroBudget(new Date());
		await loadDueWithIntroduction();
		// Only when the reload introduced nothing AND today's intake is spent
		// (budget used up, or an over-backlog deck whose daily trickle is
		// used). A tier with nothing left to teach, with budget remaining,
		// says nothing: tomorrow would not change it.
		const now = new Date();
		const remaining = remainingIntroBudget(now);
		notice =
			remaining === budgetBefore && (remaining <= 0 || trickleSpentToday(now))
				? t('practice.tier.startsTomorrow')
				: null;
		await refreshPath();
	}

	onMount(() => {
		void refreshPath();
	});
</script>

<div data-testid="tier-settings">
	{#if path !== null}
		<TierPath {path} {currentTier} />
	{:else}
		<p class="text-label text-muted" data-testid="practice-tier-line">
			{t('progress.settings.tierPrefix')} {currentTier} · {t(`progress.tier.${currentTier}.name`)}
		</p>
	{/if}
	<div class="mt-2">
		<Button
			type="button"
			variant="ghost"
			data-testid="practice-tier-change"
			aria-expanded={open}
			onclick={() => (open = !open)}
		>
			{t('practice.tier.change')}
		</Button>
	</div>
	{#if open}
		<div class="mt-2" data-testid="practice-tier-control">
			<p class="text-label font-bold">{t('practice.tier.label')}</p>
			<div class="mt-2 flex flex-wrap gap-2">
				{#each availableTierIds() as id (id)}
					<Button
						type="button"
						variant={id === currentTier ? 'primary' : 'ghost'}
						aria-label={t('progress.settings.setTierAria').replace('{N}', String(id))}
						aria-pressed={id === currentTier}
						onclick={() => void changeTier(id)}
					>
						{id}
					</Button>
				{/each}
			</div>
			<p class="text-body mt-2 font-bold">{t(`progress.tier.${currentTier}.name`)}</p>
			<p class="text-body text-muted">{t(`progress.tier.${currentTier}.blurb`)}</p>
			{#if notice}
				<p class="text-body mt-1" data-testid="practice-tier-notice">{notice}</p>
			{/if}
		</div>
	{/if}
</div>
