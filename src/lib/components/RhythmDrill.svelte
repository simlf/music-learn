<script lang="ts">
	import { onDestroy } from 'svelte';
	import Button from './Button.svelte';
	import MetronomeControls from './MetronomeControls.svelte';
	import RhythmNotation from './RhythmNotation.svelte';
	import { ensureAudioReady, playClick } from '$lib/audio/audio';
	import { t } from '$lib/i18n/locale.svelte';
	import type { RhythmExercise } from '$lib/homework/data/rhythmData';
	import { createMetronome, type Metronome } from '$lib/homework/metronome';
	import { parseRhythm } from '$lib/homework/rhythmParse';
	import { layoutRhythm } from '$lib/homework/rhythmLayout';
	import { pulseAt } from '$lib/homework/pulse';
	import {
		clampHwTempo,
		loadHomeworkPrefs,
		saveHomeworkPrefs
	} from '$lib/homework/tempo';

	/**
	 * The rhythm drill is a self-practice loop. The written rhythm of the
	 * exercise is on screen before and during the run, as real notation; Start
	 * runs a count-in and then an endless pulse (click plus beat dots) at the
	 * chosen tempo, and the player performs the rhythm on top of it.
	 *
	 * While it runs NOTHING shows where the pulse is in the rhythm: no cursor,
	 * no lit note, and the rhythm is never played back, because a screen that
	 * moves along with the rhythm lets the brain copy it instead of reading it.
	 * The beat dots only count the beat inside the bar, the same in every bar.
	 *
	 * The correction control is the one exception and is OFF by default. Turned
	 * on (after a try, to check), a cursor and the notes struck on the current
	 * beat follow the pulse through the notation. It lives in this component's
	 * state and the page re-creates the drill for each exercise, so it is off
	 * again whenever a new exercise opens.
	 *
	 * Everything timing-related is injectable for tests.
	 */
	interface Deps {
		now: () => number;
		setTimer: (fn: () => void, ms: number) => unknown;
		clearTimer: (handle: unknown) => void;
		click: (accent: boolean) => void;
	}
	interface Props {
		exercise: RhythmExercise;
		deps?: Partial<Deps>;
	}

	let { exercise, deps = {} }: Props = $props();

	// Read lazily so a changed prop is honoured and nothing is captured at init.
	const clock: Deps = {
		now: () => (deps.now ?? (() => performance.now()))(),
		setTimer: (fn, ms) => (deps.setTimer ?? ((f, m) => setTimeout(f, m)))(fn, ms),
		clearTimer: (h) =>
			(deps.clearTimer ?? ((x) => clearTimeout(x as ReturnType<typeof setTimeout>)))(h),
		click: (accent) => (deps.click ?? playClick)(accent)
	};

	const parsed = $derived(parseRhythm(exercise.timeSignature, exercise.measures));
	const layout = $derived(layoutRhythm(parsed));
	/** Bar lengths in order: the pulse accents follow them, so a changing signature is felt. */
	const barPattern = $derived(parsed.measures.map((m) => m.beats));
	const firstBarBeats = $derived(parsed.measures[0]?.beats ?? 4);

	const initial = loadHomeworkPrefs();
	let bpm = $state(initial.bpm);
	let countInBars = $state(initial.countInBars);
	let running = $state(false);
	/** Correction mode: off until asked for, and off again for every new exercise. */
	let reveal = $state(false);
	/** Count-in beats still to come (0 when not counting in). */
	let countInLeft = $state(0);
	/** The beat dots: how many in this bar and which one just sounded. */
	let dots = $state<{ count: number; active: number } | null>(null);
	/** Beat of the last click counted from the start of the exercise; only drawn in correction mode. */
	let passBeat = $state<number | null>(null);

	let countInBeatsTotal = 0;

	const metronome: Metronome = createMetronome({
		now: clock.now,
		setTimer: clock.setTimer,
		clearTimer: clock.clearTimer,
		click: clock.click,
		onBeat: (e) => {
			countInLeft = e.countIn ? countInBeatsTotal - e.index : 0;
			if (e.countIn) {
				dots = { count: firstBarBeats, active: e.index % firstBarBeats };
				passBeat = null;
				return;
			}
			const p = pulseAt(parsed, e.index - countInBeatsTotal);
			dots = { count: p.barBeats, active: p.beatInBar };
			passBeat = p.passBeat;
		}
	});

	$effect(() => {
		saveHomeworkPrefs({ bpm, countInBars });
	});

	function start(): void {
		metronome.stop();
		void ensureAudioReady();
		countInBeatsTotal = countInBars * firstBarBeats;
		running = true;
		metronome.start({
			bpm,
			beatsPerBar: firstBarBeats,
			countInBeats: countInBeatsTotal,
			barPattern
		});
	}

	function stop(): void {
		metronome.stop();
		running = false;
		countInLeft = 0;
		dots = null;
		passBeat = null;
	}

	function setBpm(next: number): void {
		const v = clampHwTempo(next);
		bpm = v;
		metronome.setBpm(v);
	}

	onDestroy(() => metronome.stop());
</script>

<section class="flex flex-col gap-4" data-testid="rhythm-drill" data-running={running}>
	<RhythmNotation
		{layout}
		cursorBeat={reveal && running ? passBeat : null}
		label={t('homework.rhythm.notation')
			.replace('{BARS}', String(parsed.measures.length))
			.replace('{SIGNATURE}', exercise.timeSignature)}
	/>

	<div class="flex flex-wrap items-center gap-3" data-testid="rhythm-actions">
		{#if running}
			<Button type="button" variant="ghost" onclick={stop} data-testid="rhythm-stop">
				{t('homework.rhythm.stop')}
			</Button>
		{:else}
			<Button type="button" onclick={start} data-testid="rhythm-start">
				{t('homework.rhythm.start')}
			</Button>
		{/if}

		{#if running && dots}
			<div class="flex items-center gap-2" data-testid="beat-dots" aria-hidden="true">
				{#each Array.from({ length: dots.count }, (_, i) => i) as i (i)}
					<span
						class="inline-block size-4 rounded-full border-2"
						style="border-color: var(--color-ink); background: {dots.active === i
							? i === 0
								? 'var(--color-vermilion)'
								: 'var(--color-ink)'
							: 'transparent'};"
						data-testid="beat-dot-{i}"
						data-active={dots.active === i}
					></span>
				{/each}
			</div>
		{/if}
		{#if countInLeft > 0}
			<span class="text-heading font-mono font-bold" data-testid="rhythm-countin" aria-live="polite">
				{countInLeft}
			</span>
		{/if}
	</div>

	<p class="text-body max-w-prose" data-testid="rhythm-instruction">
		{t('homework.rhythm.instruction').replace('{SIGNATURE}', exercise.timeSignature)}
	</p>

	<MetronomeControls
		{bpm}
		{countInBars}
		lockCountIn={running}
		onBpm={setBpm}
		onCountIn={(bars) => (countInBars = bars)}
	/>

	<div class="flex flex-col gap-2" data-testid="rhythm-reveal">
		<p class="text-label font-mono uppercase" style="letter-spacing: 0.08em;">
			{t('homework.rhythm.reveal.label')}
		</p>
		<div class="flex flex-wrap gap-2">
			<Button
				type="button"
				variant={reveal ? 'ghost' : 'primary'}
				aria-pressed={!reveal}
				onclick={() => (reveal = false)}
				data-testid="rhythm-reveal-off"
			>
				{t('homework.rhythm.reveal.off')}
			</Button>
			<Button
				type="button"
				variant={reveal ? 'primary' : 'ghost'}
				aria-pressed={reveal}
				onclick={() => (reveal = true)}
				data-testid="rhythm-reveal-on"
			>
				{t('homework.rhythm.reveal.on')}
			</Button>
		</div>
		<p class="text-label max-w-prose">{t('homework.rhythm.reveal.hint')}</p>
	</div>
</section>
