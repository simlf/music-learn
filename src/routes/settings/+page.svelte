<script lang="ts">
	import ProgressStats from '$lib/components/ProgressStats.svelte';
	import RecallPanel from '$lib/components/RecallPanel.svelte';
	import TierSettings from '$lib/components/TierSettings.svelte';
	import LocaleToggle from '$lib/components/LocaleToggle.svelte';
	import MidiStatus from '$lib/components/MidiStatus.svelte';
	import Button from '$lib/components/Button.svelte';
	import { getPace, setPace, type Pace } from '$lib/practice/pace';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * Settings, behind the one button in the header: the level (tier ladder and
	 * its Change control), language, MIDI, and the progress views (stats with
	 * the sound toggle and the sync key, and the recall review and map). Only the active section is mounted, which keeps the recall review
	 * dock's fixed-bottom coupling correct: it must never stay visible over
	 * another section.
	 */
	type Section = 'stats' | 'recall' | 'level';
	let section = $state<Section>('stats');
	let pace = $state<Pace>(getPace());

	function choosePace(next: Pace): void {
		pace = next;
		setPace(next);
	}
	let recallMode = $state<'review' | 'map'>('review');
</script>

<main
	class="bg-paper text-ink min-h-screen px-2 py-8 font-sans sm:px-8"
	data-review-dock={section === 'recall' && recallMode === 'review' ? '' : undefined}
>
	<h1 class="text-heading font-bold">{t('settings.title')}</h1>

	<div class="mt-6 flex flex-wrap items-center gap-4" data-testid="settings-device">
		<div>
			<p class="text-label text-muted mb-1">{t('settings.language')}</p>
			<LocaleToggle />
		</div>
		<div>
			<p class="text-label text-muted mb-1">{t('settings.midi')}</p>
			<MidiStatus />
		</div>
		<div data-testid="settings-pace">
			<p class="text-label text-muted mb-1">{t('settings.pace')}</p>
			<div class="flex gap-2" role="group" aria-label={t('settings.pace')}>
				<Button
					type="button"
					variant={pace === 'flow' ? 'primary' : 'ghost'}
					aria-pressed={pace === 'flow'}
					onclick={() => choosePace('flow')}
				>
					{t('settings.pace.flow')}
				</Button>
				<Button
					type="button"
					variant={pace === 'step' ? 'primary' : 'ghost'}
					aria-pressed={pace === 'step'}
					onclick={() => choosePace('step')}
				>
					{t('settings.pace.step')}
				</Button>
			</div>
			<p class="text-label text-muted mt-1 max-w-xs">{t('settings.pace.hint')}</p>
		</div>
	</div>

	<div class="mt-8 flex flex-wrap gap-2" data-testid="settings-tabs" role="group" aria-label={t('settings.aria.sections')}>
		<Button
			type="button"
			variant={section === 'stats' ? 'primary' : 'ghost'}
			aria-pressed={section === 'stats'}
			onclick={() => (section = 'stats')}
		>
			{t('progress-hub.tab.stats')}
		</Button>
		<Button
			type="button"
			variant={section === 'recall' ? 'primary' : 'ghost'}
			aria-pressed={section === 'recall'}
			onclick={() => (section = 'recall')}
		>
			{t('progress-hub.tab.recall')}
		</Button>
		<Button
			type="button"
			variant={section === 'level' ? 'primary' : 'ghost'}
			aria-pressed={section === 'level'}
			onclick={() => (section = 'level')}
		>
			{t('settings.section.level')}
		</Button>
	</div>

	<div class="mt-4">
		{#if section === 'level'}
			<div class="border-ink bg-paper-bright border px-2 py-6 sm:px-6">
				<TierSettings />
			</div>
		{:else if section === 'stats'}
			<div class="border-ink bg-paper-bright border px-2 py-6 sm:px-6">
				<ProgressStats />
			</div>
		{:else}
			<RecallPanel bind:mode={recallMode} />
		{/if}
	</div>
</main>
