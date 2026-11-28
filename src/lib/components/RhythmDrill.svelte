<script lang="ts">
	import { onDestroy } from 'svelte';
	import Button from './Button.svelte';
	import MetronomeControls from './MetronomeControls.svelte';
	import { ensureAudioReady, playClick } from '$lib/audio/audio';
	import { t } from '$lib/i18n/locale.svelte';
	import type { RhythmExercise } from '$lib/homework/data/rhythmData';
	import { createMetronome, type Metronome } from '$lib/homework/metronome';
	import { beatsPerMeasure } from '$lib/homework/rhythmParse';
	import {
		clampHwTempo,
		loadHomeworkPrefs,
		saveHomeworkPrefs
	} from '$lib/homework/tempo';

	/**
	 * The rhythm drill is only a metronome: count-in, then an endless click at
	 * the chosen tempo until Stop. The rhythm itself is never shown, before or
	 * during the run, so it cannot be learned from the screen: the user plays
	 * it from the book. All that is taken from the exercise is the bar length,
	 * for the accent and the beat dots, which show the pulse and nothing else.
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

	const barBeats = $derived(beatsPerMeasure(exercise.timeSignature));

	const initial = loadHomeworkPrefs();
	let bpm = $state(initial.bpm);
	let countInBars = $state(initial.countInBars);
	let running = $state(false);
	/** Count-in beats still to come (0 when not counting in). */
	let countInLeft = $state(0);
	/** Beat within the bar of the last click, for the beat dots. */
	let beatInBar = $state<number | null>(null);

	let countInBeatsTotal = 0;

	const metronome: Metronome = createMetronome({
		now: clock.now,
		setTimer: clock.setTimer,
		clearTimer: clock.clearTimer,
		click: clock.click,
		onBeat: (e) => {
			beatInBar = e.index < countInBeatsTotal ? e.index % barBeats : (e.index - countInBeatsTotal) % barBeats;
			countInLeft = e.countIn ? countInBeatsTotal - e.index : 0;
		}
	});

	$effect(() => {
		saveHomeworkPrefs({ bpm, countInBars });
	});

	function start(): void {
		metronome.stop();
		void ensureAudioReady();
		countInBeatsTotal = countInBars * barBeats;
		running = true;
		metronome.start({ bpm, beatsPerBar: barBeats, countInBeats: countInBeatsTotal });
	}

	function stop(): void {
		metronome.stop();
		running = false;
		countInLeft = 0;
		beatInBar = null;
	}

	function setBpm(next: number): void {
		const v = clampHwTempo(next);
		bpm = v;
		metronome.setBpm(v);
	}

	onDestroy(() => metronome.stop());
</script>

<section class="flex flex-col gap-6" data-testid="rhythm-drill" data-running={running}>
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

		{#if running}
			<div class="flex items-center gap-2" data-testid="beat-dots" aria-hidden="true">
				{#each Array.from({ length: barBeats }, (_, i) => i) as i (i)}
					<span
						class="inline-block size-4 rounded-full border-2"
						style="border-color: var(--color-ink); background: {beatInBar === i
							? i === 0
								? 'var(--color-vermilion)'
								: 'var(--color-ink)'
							: 'transparent'};"
						data-testid="beat-dot-{i}"
						data-active={beatInBar === i}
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
</section>
