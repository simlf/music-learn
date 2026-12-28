<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { Note } from 'tonal';
	import Button from '$lib/components/Button.svelte';
	import ChordGlyph from '$lib/components/ChordGlyph.svelte';
	import PianoKeyboard from '$lib/components/PianoKeyboard.svelte';
	import TuneChart from '$lib/components/TuneChart.svelte';
	import { matchChord } from '$lib/drills/matchChord';
	import { songSchedule, startPass, stopPass, tuneTempo, type PassTag } from '$lib/practice/bandPass';
	import { inkForBars, type BarInk } from '$lib/practice/ink';
	import { standSong } from '$lib/practice/phraseState';
	import {
		TEMPO_MARKS,
		earnsMark,
		sitInCues,
		sitInStep,
		sitInWindows,
		startSitIn,
		tempoMark,
		type SitInRun,
		type SitInWindow,
		type TempoMarkId
	} from '$lib/practice/sitIn';
	import { earnTempoMark, nextMarkToPlayFor } from '$lib/practice/songSet';
	import { BARS_PER_ROW, songBars, type Bar } from '$lib/practice/songBars';
	import { listSongs, type Song } from '$lib/practice/songs';
	import { getAllCards, type CardRecord } from '$lib/srs/deck';
	import { spellChord, chordText } from '$lib/theory/chord';
	import { toAsciiAccidentals } from '$lib/theory/interval';
	import { tuneColour } from '$lib/ui/tuneColour';
	import { TEMPO_MARK_KEY } from '$lib/ui/tempoMarkKey';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * Sit in: a timed pass with the band over a bar range of a tune. Each chord
	 * in ink has to be down before its bars end; the result is how many were.
	 * It reads the review cards and never writes one, and nothing here is
	 * scheduled: it is the comping loop's kind of surface, not a review. A late
	 * chord loses nothing.
	 *
	 * The range arrives as ?song=&from=&to= (bars from 0, `to` exclusive); with
	 * none, the tune on the stand from its first bar to the last bar in ink.
	 */

	type View = 'loading' | 'missing' | 'ready' | 'playing' | 'result';

	let view = $state<View>('loading');
	let song = $state<Song | null>(null);
	let cards: CardRecord[] = [];
	let bars = $state<Bar[]>([]);
	let ink = $state<BarInk[]>([]);
	let from = $state(0);
	let to = $state(0);
	let mark = $state<TempoMarkId>('ballad');

	let windows: SitInWindow[] = [];
	let run = $state<SitInRun>(startSitIn(0));
	let countNumber = $state<number | null>(null);
	// False from Start until the band's first cue: Tone and the samples may still be loading.
	let heard = $state(false);
	let litBar = $state<number | null>(null);
	let current = $state<SitInWindow | null>(null);
	let upcoming = $state<SitInWindow | null>(null);
	let down = $state(false);
	let selected = $state<Set<string>>(new Set());
	let result = $state<{ inTime: number; asked: number; earned: boolean; wholeTune: boolean; laidOut: number } | null>(null);

	function lastInkBar(states: readonly BarInk[]): number {
		return states.lastIndexOf('ink');
	}

	async function load(): Promise<void> {
		const params = new URLSearchParams(window.location.search);
		const songs = listSongs();
		const id = params.get('song');
		const found = (id === null ? undefined : songs.find((entry) => entry.id === id)) ?? standSong(songs);
		if (found === undefined) {
			view = 'missing';
			return;
		}
		song = found;
		try {
			cards = await getAllCards();
		} catch {
			cards = [];
		}
		bars = songBars(found);
		ink = inkForBars(bars, cards);
		const last = lastInkBar(ink);
		const wantedFrom = Number(params.get('from'));
		const wantedTo = Number(params.get('to'));
		from = Number.isInteger(wantedFrom) && params.has('from') ? Math.min(Math.max(0, wantedFrom), bars.length - 1) : 0;
		to =
			Number.isInteger(wantedTo) && params.has('to')
				? Math.min(Math.max(from + 1, wantedTo), bars.length)
				: Math.max(from + 1, last + 1);
		mark = nextMarkToPlayFor(found.id);
		view = 'ready';
	}

	const inkCountInRange = $derived(ink.slice(from, to).filter((state) => state === 'ink').length);
	const nothingInInk = $derived(ink.slice(from, to).every((state) => state !== 'ink'));
	const wholeTune = $derived(from === 0 && to === bars.length);
	const tuneFullyInk = $derived(ink.length > 0 && ink.every((state) => state === 'ink'));

	function chromas(letters: Set<string>): Set<number> {
		return new Set([...letters].map((letter) => Note.chroma(toAsciiAccidentals(letter))));
	}

	function onTag(tag: PassTag): void {
		heard = true;
		if (tag.kind === 'count') {
			countNumber = tag.n;
			return;
		}
		if (tag.kind === 'bar') {
			countNumber = null;
			litBar = tag.bar;
			return;
		}
		run = sitInStep(run, tag.kind === 'open' ? { kind: 'open', window: tag.window } : { kind: 'close' });
		if (tag.kind === 'open') {
			current = windows[tag.window] ?? null;
			upcoming = windows[tag.window + 1] ?? null;
			down = false;
			selected = new Set();
		} else {
			current = null;
			down = false;
		}
	}

	function finish(finished: boolean): void {
		litBar = null;
		countNumber = null;
		current = null;
		if (!finished) {
			view = 'ready';
			return;
		}
		const earned = earnsMark({ tuneFullyInk, wholeChorus: wholeTune, run });
		if (earned && song !== null) earnTempoMark(song.id, mark);
		const laidOut = ink.slice(from, to).filter((state) => state !== 'ink').length;
		result = { inTime: run.inTime, asked: run.asked, earned, wholeTune, laidOut };
		view = 'result';
	}

	async function start(): Promise<void> {
		if (song === null) return;
		const schedule = songSchedule(song, cards, from, to);
		windows = sitInWindows(schedule);
		if (windows.length === 0) return;
		run = startSitIn(windows.length);
		current = null;
		upcoming = windows[0] ?? null;
		down = false;
		selected = new Set();
		countNumber = null;
		litBar = null;
		heard = false;
		result = null;
		view = 'playing';
		await startPass({
			schedule,
			bpm: tempoMark(mark).bpm,
			extraCues: sitInCues(windows).map((cue) => ({
				beat: cue.beat,
				tag: { kind: cue.kind, window: cue.window } as PassTag
			})),
			onTag,
			onEnd: finish
		});
	}

	function stop(): void {
		stopPass();
		litBar = null;
		countNumber = null;
		current = null;
		view = 'ready';
	}

	function toggleKey(letter: string): void {
		if (current === null || down) return;
		const next = new Set(selected);
		if (next.has(letter)) next.delete(letter);
		else next.add(letter);
		selected = next;
		const target = spellChord(current.symbol);
		if (next.size !== target.notes.length) return;
		const match = matchChord(chromas(next), target);
		if (match.correct) {
			run = sitInStep(run, { kind: 'down' });
			down = true;
			return;
		}
		// A wrong key lifts and the right ones stay down, so the chord can still be finished in time.
		const extra = new Set(match.extra);
		selected = new Set([...next].filter((key) => !extra.has(Note.chroma(toAsciiAccidentals(key)))));
	}

	onMount(() => {
		void load();
	});
	onDestroy(stopPass);

	const currentChord = $derived(current === null ? null : spellChord(current.symbol));
	const rangeBars = $derived(bars.slice(from, to));
	const rangeInk = $derived(ink.slice(from, to));
	// While playing, the chart shows only the row being played and the one after, so the keys stay in reach.
	const viewStart = $derived(Math.floor(Math.max(0, (litBar ?? from) - from) / BARS_PER_ROW) * BARS_PER_ROW);
	const viewEnd = $derived(viewStart + 2 * BARS_PER_ROW);
	const pageTune = $derived(song === null ? undefined : tuneColour(song.presetId ?? song.id));
	const resultMark = $derived(t(TEMPO_MARK_KEY[mark]));
</script>

<main
	class="bg-paper text-ink min-h-screen px-2 py-6 font-sans sm:px-8"
	style:--color-tune={pageTune}
	data-testid="sit-in"
>
	{#if view === 'loading'}
		<p data-testid="sit-in-loading">{t('today.loading')}</p>
	{:else if view === 'missing' || song === null}
		<div class="mx-auto max-w-[42rem]" data-testid="sit-in-missing">
			<p class="text-body">{t('sitin.missing')}</p>
			<div class="mt-4"><Button href="/" variant="primary">{t('sitin.done')}</Button></div>
		</div>
	{:else}
		<div class="mx-auto max-w-[42rem]">
			<p class="text-label">{t('sitin.title')}</p>
			<h1 class="font-display tune-title" data-testid="sit-in-title">{song.name}</h1>
			<p class="text-body text-muted" data-testid="sit-in-range">
				{t('sitin.bars').replace('{FROM}', String(from + 1)).replace('{TO}', String(to))}
			</p>

			{#if view === 'ready'}
				{#if nothingInInk}
					<p class="text-body mt-4" data-testid="sit-in-nothing">{t('sitin.nothing')}</p>
					<div class="mt-4"><Button href="/" variant="primary">{t('sitin.done')}</Button></div>
				{:else}
					<fieldset class="mt-4" data-testid="sit-in-tempo">
						<legend class="text-body font-bold">{t('sitin.tempo')}</legend>
						<div class="mt-2 flex flex-wrap gap-2">
							{#each TEMPO_MARKS as option (option.id)}
								<Button
									type="button"
									variant={mark === option.id ? 'primary' : 'ghost'}
									aria-pressed={mark === option.id}
									data-testid={`sit-in-tempo-${option.id}`}
									onclick={() => (mark = option.id)}
								>
									{t(TEMPO_MARK_KEY[option.id])} {option.bpm}
								</Button>
							{/each}
						</div>
					</fieldset>
					<div class="mt-4">
						<TuneChart
							bars={rangeBars}
							ink={rangeInk}
							sections={song.sections ?? []}
							offset={from}
						/>
					</div>
					<div class="mt-4 flex flex-wrap gap-2">
						<Button type="button" variant="primary" data-testid="sit-in-start" onclick={() => void start()}>
							{t('sitin.start')}
						</Button>
						<Button href="/" variant="ghost" data-testid="sit-in-done">{t('sitin.done')}</Button>
					</div>
					<p class="text-body text-muted mt-2">
						{inkCountInRange === rangeInk.length ? '' : t('sitin.layOutNote')}
					</p>
				{/if}
			{:else if view === 'playing'}
				<div class="stage mt-4" data-testid="sit-in-stage">
					{#if !heard || countNumber !== null}
						{#if countNumber !== null}
							<p class="font-display count" data-testid="sit-in-count">{countNumber}</p>
						{/if}
						<p class="text-body text-muted">{t('sitin.counting')}</p>
					{:else if currentChord !== null && current !== null}
						<div data-testid="sit-in-chord" data-symbol={current.symbol}>
							<ChordGlyph root={currentChord.root} quality={currentChord.symbol.slice(currentChord.root.length)} />
						</div>
						<p class="text-body text-muted" data-testid="sit-in-state">
							{down ? t('sitin.down') : t('sitin.play')}
						</p>
						{#if upcoming !== null}
							<p class="text-body text-muted" data-testid="sit-in-next">
								{t('sitin.next').replace('{SYMBOL}', chordText(upcoming.symbol))}
							</p>
						{/if}
					{:else}
						<p class="text-body" data-testid="sit-in-layout">{t('sitin.layOut')}</p>
						{#if upcoming !== null}
							<p class="text-body text-muted">
								{t('sitin.next').replace('{SYMBOL}', chordText(upcoming.symbol))}
							</p>
						{/if}
					{/if}
				</div>
				<div class="mt-4">
					<TuneChart
						bars={rangeBars.slice(viewStart, viewEnd)}
						ink={rangeInk.slice(viewStart, viewEnd)}
						sections={song.sections ?? []}
						offset={from + viewStart}
						lit={litBar}
					/>
				</div>
				<div class="mt-4">
					<PianoKeyboard notes={[]} interactive {selected} onToggle={toggleKey} />
				</div>
				<div class="mt-4">
					<Button type="button" variant="ghost" data-testid="sit-in-stop" onclick={stop}>
						{t('sitin.stop')}
					</Button>
				</div>
			{:else if result !== null}
				<div class="mt-4" data-testid="sit-in-result">
					<p class="font-display result" data-testid="sit-in-score">
						{t('sitin.result')
							.replace('{N}', String(result.inTime))
							.replace('{M}', String(result.asked))}
					</p>
					{#if result.earned}
						<p class="text-body mt-2 font-bold" data-testid="sit-in-mark-earned">
							{t('sitin.mark.earned').replace('{TUNE}', song.name).replace('{MARK}', resultMark)}
						</p>
					{:else if result.inTime === result.asked}
						<p class="text-body mt-2" data-testid="sit-in-mark-hint">
							{t('sitin.mark.hint').replace('{MARK}', resultMark)}
						</p>
					{:else}
						<p class="text-body mt-2" data-testid="sit-in-late">{t('sitin.late')}</p>
					{/if}
					{#if result.laidOut > 0}
						<p class="text-body text-muted mt-1">
							{t('sitin.laidOut').replace('{N}', String(result.laidOut))}
						</p>
					{/if}
					<div class="mt-4">
						<TuneChart bars={rangeBars} ink={rangeInk} sections={song.sections ?? []} offset={from} />
					</div>
					<div class="mt-4 flex flex-wrap gap-2">
						<Button type="button" variant="primary" data-testid="sit-in-again" onclick={() => (view = 'ready')}>
							{t('sitin.again')}
						</Button>
						<Button href="/" variant="ghost" data-testid="sit-in-finish">{t('sitin.done')}</Button>
					</div>
				</div>
			{/if}
		</div>
	{/if}
</main>

<style>
	.tune-title {
		font-size: 2.5rem;
		line-height: 1;
		text-transform: uppercase;
		margin: 4px 0 4px;
	}

	.stage {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 4px;
		min-height: 96px;
		padding: 12px 16px;
		border: 1px solid var(--color-ink);
		background: var(--color-paper-bright);
	}

	.count {
		font-size: 4rem;
		line-height: 1;
	}

	.result {
		font-size: 2.5rem;
		line-height: 1.05;
	}
</style>
