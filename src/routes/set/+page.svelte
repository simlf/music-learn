<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import Button from '$lib/components/Button.svelte';
	import TuneChart from '$lib/components/TuneChart.svelte';
	import type { BandHandle } from '$lib/audio/audio';
	import { songSchedule, startPass, type PassTag } from '$lib/practice/bandPass';
	import { inkForBars } from '$lib/practice/ink';
	import { TEMPO_MARKS } from '$lib/practice/sitIn';
	import { SET_SLOTS, marksFor, readSet } from '$lib/practice/songSet';
	import { songBars } from '$lib/practice/songBars';
	import { listSongs, type Song } from '$lib/practice/songs';
	import { getAllCards, type CardRecord } from '$lib/srs/deck';
	import { tuneColour } from '$lib/ui/tuneColour';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * The set: the band plays the tunes in the set straight through, each whole
	 * chorus once, at the tempo of its best mark (medium when it has none). The
	 * player plays along on their own instrument; nothing here is asked, graded
	 * or scheduled. Offered on Tunes once the set holds all three.
	 */

	type View = 'loading' | 'missing' | 'ready' | 'playing' | 'finished';

	let view = $state<View>('loading');
	let tunes = $state<Song[]>([]);
	let cards: CardRecord[] = [];
	let index = $state(0);
	let litBar = $state<number | null>(null);
	let countNumber = $state<number | null>(null);
	let handle: BandHandle | null = null;
	let alive = true;

	onMount(async () => {
		const songs = listSongs();
		const ids = readSet(songs);
		tunes = ids.flatMap((id) => songs.find((song) => song.id === id) ?? []);
		try {
			cards = await getAllCards();
		} catch {
			cards = [];
		}
		view = tunes.length === SET_SLOTS ? 'ready' : 'missing';
	});

	function tempoOf(song: Song): number {
		const earned = marksFor(song.id);
		const best = TEMPO_MARKS.filter((mark) => earned.includes(mark.id)).at(-1);
		return (best ?? TEMPO_MARKS[1]).bpm;
	}

	async function playTune(at: number): Promise<void> {
		const song = tunes[at];
		if (song === undefined || !alive) return;
		index = at;
		litBar = null;
		countNumber = null;
		view = 'playing';
		const schedule = songSchedule(song, cards, 0, songBars(song).length);
		handle = await startPass({
			schedule,
			bpm: tempoOf(song),
			onTag: (tag: PassTag) => {
				if (tag.kind === 'count') countNumber = tag.n;
				else if (tag.kind === 'bar') {
					countNumber = null;
					litBar = tag.bar;
				}
			},
			onEnd: (finished) => {
				handle = null;
				litBar = null;
				if (!finished || !alive) {
					if (view === 'playing') view = 'ready';
					return;
				}
				if (at + 1 < tunes.length) void playTune(at + 1);
				else view = 'finished';
			}
		});
	}

	function stop(): void {
		handle?.stop();
		handle = null;
		litBar = null;
		countNumber = null;
		view = 'ready';
	}

	onDestroy(() => {
		alive = false;
		handle?.stop();
	});

	const song = $derived(tunes[index]);
	const bars = $derived(song === undefined ? [] : songBars(song));
	const ink = $derived(inkForBars(bars, cards));
</script>

<main
	class="bg-paper text-ink min-h-screen px-2 py-6 font-sans sm:px-8"
	style:--color-tune={song === undefined ? undefined : tuneColour(song.presetId ?? song.id)}
	data-testid="set-page"
>
	<div class="mx-auto max-w-[42rem]">
		<h1 class="text-heading font-bold">{t('set.heading')}</h1>
		{#if view === 'loading'}
			<p data-testid="set-loading">{t('today.loading')}</p>
		{:else if view === 'missing'}
			<p class="text-body mt-2" data-testid="set-missing">{t('set.missing')}</p>
			<div class="mt-4"><Button href="/tunes" variant="primary">{t('set.back')}</Button></div>
		{:else if view === 'ready' || view === 'finished'}
			<p class="text-body text-muted mt-2">
				{view === 'finished' ? t('set.finished') : t('set.playHint')}
			</p>
			<ol class="mt-4 flex flex-col gap-1" data-testid="set-list">
				{#each tunes as tune (tune.id)}
					<li class="font-display text-heading uppercase">{tune.name}</li>
				{/each}
			</ol>
			<div class="mt-4 flex flex-wrap gap-2">
				<Button type="button" variant="primary" data-testid="set-start" onclick={() => void playTune(0)}>
					{view === 'finished' ? t('set.again') : t('set.start')}
				</Button>
				<Button href="/tunes" variant="ghost">{t('set.back')}</Button>
			</div>
		{:else if song !== undefined}
			<p class="font-display tune-title mt-2" data-testid="set-now">{song.name}</p>
			<p class="text-body text-muted" data-testid="set-progress">
				{t('set.position').replace('{N}', String(index + 1)).replace('{M}', String(tunes.length))}
				{#if countNumber !== null}· {countNumber}{/if}
			</p>
			<div class="mt-4">
				<TuneChart {bars} {ink} sections={song.sections ?? []} lit={litBar} />
			</div>
			<div class="mt-4">
				<Button type="button" variant="ghost" data-testid="set-stop" onclick={stop}>{t('set.stop')}</Button>
			</div>
		{/if}
	</div>
</main>

<style>
	.tune-title {
		font-size: 2.5rem;
		line-height: 1;
		text-transform: uppercase;
	}
</style>
