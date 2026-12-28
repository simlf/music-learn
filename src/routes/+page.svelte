<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import Button from '$lib/components/Button.svelte';
	import PlacementChoice from '$lib/components/PlacementChoice.svelte';
	import TuneChart from '$lib/components/TuneChart.svelte';
	import SprintChallenge from '$lib/components/SprintChallenge.svelte';
	import EarDuelChallenge from '$lib/components/EarDuelChallenge.svelte';
	import KeyClimbChallenge from '$lib/components/KeyClimbChallenge.svelte';
	import { getLevelState } from '$lib/practice/levelState';
	import type { TierId } from '$lib/practice/tiers';
	import { getAllCards } from '$lib/srs/deck';
	import { localDateString } from '$lib/api/progress';
	import { challengeOrder, challengePool, keyClimbQuality, type ChallengeId } from '$lib/practice/challenges';
	import { setSongPlaythrough } from '$lib/practice/songPlaythrough';
	import { setStand } from '$lib/practice/phraseState';
	import { joinSetFromDeck } from '$lib/practice/joinSet';
	import { songFromPreset } from '$lib/practice/presets';
	import { findSongByPresetId, listSongs, saveSong } from '$lib/practice/songs';
	import { songBars } from '$lib/practice/songBars';
	import { buildToday, nextTune, shelfForLevel, type ShelfEntry, type TodayView } from '$lib/practice/today';
	import { takeUnlockMoment } from '$lib/practice/tierPath';
	import { tuneColour } from '$lib/ui/tuneColour';
	import { openLookup } from '$lib/ui/lookupSheet.svelte';
	import { t, type MessageKey } from '$lib/i18n/locale.svelte';

	/**
	 * Today: the front door. One tune on the stand, its chart in ink and
	 * pencil, and one button that plays the next phrase as the day's round.
	 * The round itself runs on /practice (the button arrives there with ?go,
	 * so no second card stands between the button and the first chord).
	 *
	 * A first run asks the placement question, then offers the preset shelf:
	 * picking a tune is the first tap, Play is the second.
	 */

	type View = 'loading' | 'placement' | 'shelf' | 'tune' | 'error';

	let view = $state<View>('loading');
	let today = $state<TodayView | null>(null);
	let shelf = $state<ShelfEntry[]>([]);
	let unlocked = $state<TierId | null>(null);
	let activeGame = $state<ChallengeId | null>(null);
	let gameRun = $state(0);
	let gamePool = $state<string[]>([]);

	const day = localDateString();
	const order = challengeOrder(day);
	const climbQuality = keyClimbQuality(day, getLevelState());

	const GAME_NAME: Record<ChallengeId, MessageKey> = {
		sprint: 'practice.challenge.sprint.name',
		'ear-duel': 'practice.challenge.earDuel.name',
		'key-climb': 'practice.challenge.keyClimb.name'
	};

	async function load(): Promise<void> {
		view = 'loading';
		try {
			const level = getLevelState();
			if (level.startTier === undefined) {
				const cards = await getAllCards();
				if (Array.isArray(cards) && cards.length === 0) {
					view = 'placement';
					return;
				}
			}
			today = await buildToday();
			if (today === null) {
				shelf = shelfForLevel(getLevelState().startTier ?? getLevelState().currentTier);
				view = 'shelf';
				return;
			}
			unlocked = takeUnlockMoment(level.currentTier);
			view = 'tune';
			void joinSetFromDeck();
		} catch {
			view = 'error';
		}
	}

	async function placed(): Promise<void> {
		await load();
	}

	/** Copies the preset into the saved tunes (or wakes the copy already there), puts it on the stand, and shows its chart. */
	async function pick(entry: ShelfEntry): Promise<void> {
		const existing = findSongByPresetId(listSongs(), entry.preset.presetId);
		const song = existing ?? songFromPreset(entry.preset);
		saveSong({ ...song, active: true });
		setStand(song.id);
		await load();
	}

	function playGame(id: ChallengeId): void {
		gamePool = challengePool(getLevelState());
		gameRun += 1;
		activeGame = id;
	}

	function playWhole(): void {
		if (today === null) return;
		setSongPlaythrough(today.song.name, today.song.chordSymbols);
		void goto('/practice');
	}

	async function putNextOnStand(): Promise<void> {
		if (today === null) return;
		const next = nextTune(today.song);
		if (next === undefined) return;
		saveSong({ ...next, active: true });
		setStand(next.id);
		await load();
	}

	onMount(() => {
		void load();
	});

	const nextSong = $derived(today === null ? undefined : nextTune(today.song));
	const complete = $derived(
		today !== null && today.bars.length > 0 && today.inkCount === today.bars.length
	);

	/** Bars are numbered from 1 on the button: the phrase covers startBar + 1 to endBar. */
	const goLabel = $derived.by((): string => {
		if (today === null) return '';
		if (today.phrase === null) return t('today.cta.reviews');
		return t('today.cta.play')
			.replace('{FROM}', String(today.phrase.startBar + 1))
			.replace('{TO}', String(today.phrase.endBar));
	});

	const thenLine = $derived.by((): string => {
		if (today === null) return '';
		const reviews =
			today.reviews === 0
				? t('today.reviews.none')
				: today.reviews === 1
					? t('today.reviews.one')
					: t('today.reviews.many').replace('{N}', String(today.reviews));
		if (today.phrase === null) return reviews;
		const chords =
			today.phrase.chords === 1
				? t('today.chords.one')
				: t('today.chords.many').replace('{N}', String(today.phrase.chords));
		return t('today.then').replace('{CHORDS}', chords).replace('{REVIEWS}', reviews);
	});

	/** Sit in on the tune so far: bar 1 to the last bar in ink, the whole chorus once every bar is. */
	const sitInHref = $derived.by((): string | null => {
		if (today === null || today.inkCount === 0) return null;
		const last = today.ink.lastIndexOf('ink');
		return `/sit-in?song=${encodeURIComponent(today.song.id)}&from=0&to=${last + 1}`;
	});

	const goHref = $derived(today?.extra ? '/practice?go=extra' : '/practice?go=1');
	const todayRange = $derived(
		today?.phrase ? { start: today.phrase.startBar, end: today.phrase.endBar } : null
	);
</script>

<main
	class="today bg-paper text-ink min-h-screen font-sans"
	style:--color-tune={today !== null && view === 'tune' ? tuneColour(today.song.presetId ?? today.song.id) : undefined}
>
	{#if activeGame !== null}
		<div class="px-2 py-6 sm:px-8" data-testid="today-game">
			<div class="mb-4">
				<Button type="button" variant="ghost" onclick={() => (activeGame = null)}>
					{t('today.game.back')}
				</Button>
			</div>
			{#key gameRun}
				{#if activeGame === 'sprint'}
					<SprintChallenge pool={gamePool} onAgain={() => playGame('sprint')} />
				{:else if activeGame === 'ear-duel'}
					<EarDuelChallenge pool={gamePool} onAgain={() => playGame('ear-duel')} />
				{:else}
					<KeyClimbChallenge quality={climbQuality} onAgain={() => playGame('key-climb')} />
				{/if}
			{/key}
		</div>
	{:else if view === 'loading'}
		<p class="px-2 py-8 sm:px-8" data-testid="today-loading">{t('today.loading')}</p>
	{:else if view === 'error'}
		<div class="px-2 py-8 sm:px-8" data-testid="today-error">
			<p class="text-body">{t('practice.error.body')}</p>
			<div class="mt-6">
				<Button type="button" variant="ghost" onclick={() => void load()}>
					{t('recall.cta.try-again')}
				</Button>
			</div>
		</div>
	{:else if view === 'placement'}
		<div class="px-2 py-8 sm:px-8" data-testid="today-placement">
			<PlacementChoice onChosen={placed} />
		</div>
	{:else if view === 'shelf'}
		<div class="mx-auto max-w-[42rem] px-2 py-8 sm:px-8" data-testid="today-shelf">
			<h1 class="text-heading font-bold">{t('today.shelf.heading')}</h1>
			<p class="text-body text-muted mt-2">{t('today.shelf.hint')}</p>
			<ul class="mt-4 flex flex-col gap-2">
				{#each shelf as entry (entry.preset.presetId)}
					<li>
						<button
							type="button"
							class="shelf-card"
							data-testid="today-shelf-tune"
							onclick={() => void pick(entry)}
						>
							<span class="font-display shelf-name">{entry.preset.name}</span>
							<span class="text-body text-muted marks">
								{#if entry.preset.style}<span>{entry.preset.style}</span>{/if}
								{#if entry.preset.composer}<span>{entry.preset.composer}</span>{/if}
							</span>
							<span class="text-body font-bold" data-testid="today-shelf-fit">
								{t('today.shelf.fit')
									.replace('{N}', String(entry.withinLevel))
									.replace('{M}', String(entry.chords))}
							</span>
						</button>
					</li>
				{/each}
			</ul>
		</div>
	{:else if today !== null}
		<header class="tune-head" data-testid="today-header">
			<p class="text-label">{t('today.onStand')}</p>
			<h1 class="font-display tune-title" data-testid="today-title">{today.song.name}</h1>
			<p class="text-body" data-testid="today-ink-count">
				{t('today.barsInInk')
					.replace('{N}', String(today.inkCount))
					.replace('{M}', String(today.bars.length))}
			</p>
			{#if today.song.style || today.song.composer}
				<p class="text-body marks" data-testid="today-marks">
					{#if today.song.style}<span>{today.song.style}</span>{/if}
					{#if today.song.composer}<span>{today.song.composer}</span>{/if}
				</p>
			{/if}
		</header>

		<div class="mx-auto max-w-[42rem] px-2 py-6 sm:px-8">
			{#if unlocked !== null}
				<p class="text-body mb-4 font-bold" data-testid="today-unlocked">
					{t('practice.path.unlocked').replace('{NAME}', t(`progress.tier.${unlocked}.name`))}
				</p>
			{/if}

			<TuneChart
				bars={songBars(today.song)}
				ink={today.ink}
				sections={today.song.sections ?? []}
				today={todayRange}
				onChord={openLookup}
			/>

			{#if complete}
				<div class="mt-6" data-testid="today-complete">
					<p class="text-heading font-bold">{t('today.complete.heading')}</p>
					<p class="text-body text-muted mt-1">{t('today.complete.body')}</p>
					<div class="mt-4 flex flex-wrap gap-2">
						<Button type="button" variant="primary" data-testid="today-whole" onclick={playWhole}>
							{t('today.complete.whole')}
						</Button>
						{#if sitInHref !== null}
							<Button href={sitInHref} variant="ghost" data-testid="today-sit-in">
								{t('sitin.row.whole')}
							</Button>
						{/if}
						{#if nextSong !== undefined}
							<Button type="button" variant="ghost" data-testid="today-next" onclick={() => void putNextOnStand()}>
								{t('today.complete.next').replace('{TUNE}', nextSong.name)}
							</Button>
						{:else}
							<Button href="/tunes" variant="ghost" data-testid="today-next">
								{t('today.complete.another')}
							</Button>
						{/if}
					</div>
				</div>
			{:else}
				<div class="cta">
					<Button href={goHref} variant="primary" data-testid="today-play">{goLabel}</Button>
					<p class="text-body text-muted mt-2" data-testid="today-then">{thenLine}</p>
					{#if today.extra}
						<p class="text-body text-muted" data-testid="today-extra">{t('today.extra')}</p>
					{/if}
				</div>
			{/if}

			<ul class="mt-6 flex flex-col gap-2">
				{#if sitInHref !== null && !complete}
					<li>
						<a class="row" href={sitInHref} data-testid="today-sit-in">
							<span class="font-bold">{t('sitin.row')}</span>
						</a>
					</li>
				{/if}
				<li>
					<a class="row" href="/homework" data-testid="today-homework">
						<span class="font-bold">{t('today.row.homework')}</span>
					</a>
				</li>
				<li>
					<button type="button" class="row" data-testid="today-game-row" onclick={() => playGame(order[0])}>
						<span class="font-bold">{t('today.row.game')}</span>
						<span class="text-muted">{t(GAME_NAME[order[0]])}</span>
					</button>
				</li>
			</ul>
		</div>
	{/if}
</main>

<style>
	.marks {
		display: flex;
		flex-wrap: wrap;
		gap: 0 12px;
	}

	.tune-head {
		background: var(--color-tune);
		color: var(--color-on-tune);
		padding: 20px 16px 24px;
	}

	.tune-title {
		font-size: 3rem;
		line-height: 1;
		letter-spacing: 0.01em;
		text-transform: uppercase;
		margin: 4px 0 8px;
	}

	/* Stays in reach while a long chart scrolls: sticks just above the phone
	   tab bar, or to the bottom edge where there is none. */
	.cta {
		position: sticky;
		bottom: var(--tab-bar-clearance, 0px);
		z-index: 5;
		margin-top: 16px;
		padding: 12px 0;
		background: var(--color-paper);
		border-top: 1px solid var(--color-hairline);
	}

	@media (min-width: 640px) {
		.cta {
			bottom: 0;
		}
	}

	.cta :global(a) {
		width: 100%;
		min-height: 56px;
		font-size: 1.125rem;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		width: 100%;
		min-height: 56px;
		padding: 0 16px;
		border: 1px solid var(--color-ink);
		background: var(--color-paper-bright);
		color: var(--color-ink);
		text-align: left;
		text-decoration: none;
		cursor: pointer;
	}

	.shelf-card {
		display: flex;
		flex-direction: column;
		gap: 2px;
		width: 100%;
		min-height: 44px;
		padding: 12px 16px;
		border: 1px solid var(--color-ink);
		background: var(--color-paper-bright);
		text-align: left;
		cursor: pointer;
	}

	.shelf-name {
		font-size: 1.75rem;
		line-height: 1.1;
		text-transform: uppercase;
	}
</style>
