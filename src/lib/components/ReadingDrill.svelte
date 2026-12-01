<script lang="ts">
	import Button from './Button.svelte';
	import DrillHeader from './DrillHeader.svelte';
	import ReadingStaff from './ReadingStaff.svelte';
	import { t } from '$lib/i18n/locale.svelte';
	import { LETTERS, noteName, type Letter } from '$lib/homework/notation';
	import type { ReadingExercise } from '$lib/homework/data/readingData';
	import {
		MIDI_OCTAVE_RULE,
		answerLetter,
		answerMidi,
		isFinished,
		jumpTo,
		newDrill,
		score,
		type DrillState,
		type MidiOctaveRule
	} from '$lib/homework/readingDrill';
	import { readingNotes } from '$lib/homework/readingLayout';
	import { connectMidi, midiState } from '$lib/midi/midi.svelte';
	import { listenNotes } from '$lib/midi/noteStream';
	import { APP_CHROME_PX, HIDE_APP_CHROME_IN_DRILL } from '$lib/ui/appChrome.svelte';

	/**
	 * The note-reading drill: the exercise fills the screen, nothing scrolls.
	 *
	 * Top: a compact header (back, "p.34 · No.7", previous and next exercise, a
	 * MIDI chip, the exercise hint on demand). Middle: the whole exercise as an
	 * engraved page that fits the screen (`ReadingStaff`), a vermilion cursor on
	 * the note to read now. Bottom: a fixed answer dock, the seven note names or,
	 * with a MIDI keyboard connected, a thin "play the highlighted note" strip.
	 * Both are plain buttons, never a text field, so the system keyboard never
	 * opens and nothing can cover the staff.
	 *
	 * A wrong answer is recorded, the right letter is printed under the note and
	 * the cursor moves on (no retry). The letter alone counts on the keys; the
	 * octave rule for MIDI is `MIDI_OCTAVE_RULE` (`octaveRule` is its test seam).
	 */
	interface Props {
		exercise: ReadingExercise;
		onBack: () => void;
		/** Opens the previous / next exercise of the book; null or absent when there is none. */
		onPrev?: (() => void) | null;
		onNext?: (() => void) | null;
		octaveRule?: MidiOctaveRule;
	}

	let { exercise, onBack, onPrev = null, onNext = null, octaveRule = MIDI_OCTAVE_RULE }: Props = $props();

	const notes = $derived(readingNotes(exercise.clef, exercise.staves));
	const plain = $derived(notes.map((n) => n.note));

	/** The player's progress; null means "untouched", so it restarts whenever the exercise changes. */
	let drill = $state<DrillState | null>(null);
	const current = $derived(drill ?? newDrill(notes.length));
	const finished = $derived(isFinished(current));
	const tally = $derived(score(current));
	const percent = $derived(
		notes.length === 0 ? 0 : Math.round((current.results.filter(Boolean).length / notes.length) * 100)
	);

	$effect(() => {
		void exercise;
		drill = null;
		announce = '';
		hintOpen = false;
	});

	let hintOpen = $state(false);
	let announce = $state('');
	/** The dock the player chose; null follows the MIDI connection (strip when connected). */
	let chosenDock = $state<'keys' | 'midi' | null>(null);

	const midi = $derived(midiState());
	const midiConnected = $derived(midi.kind === 'connected');
	const dock = $derived<'keys' | 'midi'>(chosenDock ?? (midiConnected ? 'midi' : 'keys'));

	function say(before: DrillState, after: DrillState): void {
		if (after === before) return;
		const verdict = after.results[before.cursor];
		announce =
			verdict === 'ok'
				? t('homework.reading.answer.right')
				: t('homework.reading.answer.wrong').replace('{NOTE}', noteName(plain[before.cursor]));
	}

	function pressKey(letter: Letter): void {
		const before = current;
		const after = answerLetter(before, plain, letter);
		drill = after;
		say(before, after);
	}

	function pressMidi(number: number): void {
		const before = current;
		const after = answerMidi(before, plain, number, octaveRule);
		drill = after;
		say(before, after);
	}

	function again(): void {
		drill = null;
		announce = '';
	}

	// The MIDI keyboard answers whenever one is connected, whichever dock is showing.
	$effect(() => {
		const st = midiState();
		if (st.kind !== 'connected') return;
		return listenNotes(st.deviceId, pressMidi);
	});

	// A physical keyboard answers with A to G (desktop, and tests).
	function onKeydown(e: KeyboardEvent): void {
		if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
		const target = e.target as HTMLElement | null;
		if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
		const letter = e.key.length === 1 ? e.key.toUpperCase() : '';
		if ((LETTERS as readonly string[]).includes(letter)) pressKey(letter as Letter);
	}

	function connectOrShowMidi(): void {
		if (midiConnected) chosenDock = 'midi';
		else if (midi.kind !== 'enabling') void connectMidi();
	}

	// The global phone rule pads every `main` for the tab bar; this one is exactly one screen tall (less the
	// chrome when it is kept), so it must not add the padding on top.
	const heightStyle =
		(HIDE_APP_CHROME_IN_DRILL
			? 'height: 100vh; height: 100dvh;'
			: `height: calc(100vh - ${APP_CHROME_PX}px); height: calc(100dvh - ${APP_CHROME_PX}px);`) +
		' padding-bottom: 0;';

	const sub = $derived(
		exercise.clef === 'grand'
			? t('homework.reading.sub.grand')
			: exercise.clef === 'bass'
				? t('homework.reading.sub.bass')
				: t('homework.reading.sub.treble')
	);
</script>

<svelte:window onkeydown={onKeydown} />

<main
	class="bg-paper text-ink flex flex-col overflow-hidden font-sans"
	style={heightStyle}
	data-testid="homework-exercise-view"
	data-kind="reading"
>
	<DrillHeader page={exercise.page} number={exercise.number} {sub} {onBack} {onPrev} {onNext}>
		{#snippet extras()}
			{#if midi.kind !== 'unsupported'}
				<button
					type="button"
					class="midi-chip text-label font-mono uppercase"
					aria-label={midiConnected ? t('homework.reading.midi.connected') : t('homework.reading.midi.connect')}
					aria-pressed={midiConnected}
					disabled={midi.kind === 'enabling'}
					onclick={connectOrShowMidi}
					data-testid="reading-midi-chip"
				>
					<span class="dot" class:on={midiConnected} aria-hidden="true"></span>
					{t('homework.reading.midi.chip')}
				</button>
			{/if}
			{#if exercise.hint}
				<button
					type="button"
					class="icon-btn"
					aria-label={hintOpen ? t('homework.drill.hint.hide') : t('homework.drill.hint.show')}
					aria-expanded={hintOpen}
					onclick={() => (hintOpen = !hintOpen)}
					data-testid="homework-hint-toggle"
				>
					<span class="text-body font-mono font-bold" aria-hidden="true">?</span>
				</button>
			{/if}
		{/snippet}
	</DrillHeader>
	<div
		class="shrink-0"
		style="height: 4px; background: var(--color-faint);"
		role="progressbar"
		aria-label={t('homework.drill.progress')}
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow={percent}
	>
		<div
			class="h-full"
			style="width: {percent}%; background: var(--color-ink);"
			data-testid="reading-progress"
			data-percent={percent}
		></div>
	</div>

	<div class="relative min-h-0 flex-1 px-2.5 pt-1">
		{#if hintOpen && exercise.hint}
			<p
				class="text-body bg-paper-bright border-ink absolute inset-x-0 top-0 z-10 border-b-2 px-3 py-2"
				data-testid="homework-hint"
			>
				{exercise.hint}
			</p>
		{/if}
		<ReadingStaff
			clef={exercise.clef}
			staves={exercise.staves}
			cursor={current.cursor}
			results={current.results}
			onNoteTap={(i) => (drill = jumpTo(current, i))}
		/>
		{#if finished}
			<div
				class="bg-paper-bright border-ink absolute inset-x-6 z-20 flex flex-col items-center gap-2 border-2 p-5"
				style="top: 22%; box-shadow: 5px 5px 0 var(--color-ink);"
				data-testid="reading-done"
			>
				<p class="text-display font-bold" style="font-size: 34px; line-height: 1.1;" data-testid="reading-score">
					{t('homework.reading.done.title')
						.replace('{RIGHT}', String(tally.right))
						.replace('{TOTAL}', String(tally.total))}
				</p>
				<div class="mt-2 flex flex-wrap justify-center gap-2">
					<Button type="button" onclick={again} data-testid="reading-again">
						{t('homework.reading.done.again')}
					</Button>
					{#if onNext}
						<Button type="button" variant="ghost" onclick={onNext} data-testid="reading-next-exercise">
							{t('homework.reading.done.next')}
						</Button>
					{/if}
					<Button type="button" variant="ghost" onclick={onBack} data-testid="reading-back-to-list">
						{t('homework.reading.done.list')}
					</Button>
				</div>
			</div>
		{/if}
	</div>

	<p class="sr-only" role="status" aria-live="polite" data-testid="reading-announce">{announce}</p>

	<div
		class="bg-paper-bright border-ink shrink-0 border-t-2"
		style="padding-bottom: env(safe-area-inset-bottom);"
		data-testid="reading-dock"
		data-dock={dock}
	>
		{#if dock === 'midi'}
			<div class="flex items-center gap-2.5 px-2.5" style="height: 48px;" role="status" data-testid="reading-midi-strip">
				<span class="dot on" aria-hidden="true"></span>
				<span class="text-label font-mono uppercase" style="letter-spacing: 0.14em;">{t('homework.reading.midi.chip')}</span>
				<span class="text-body min-w-0 flex-1 truncate">{t('homework.reading.midi.listening')}</span>
				<Button type="button" variant="ghost" onclick={() => (chosenDock = 'keys')} data-testid="reading-to-keys" style="min-height: 36px; padding: 0 10px; font-size: 12px;">
					{t('homework.reading.midi.toKeys')}
				</Button>
			</div>
		{:else}
			<div class="answer-keys flex gap-1 p-2" role="group" aria-label={t('homework.reading.keys')} data-testid="reading-answers">
				{#each LETTERS as letter (letter)}
					<Button
						type="button"
						variant="ghost"
						onclick={() => pressKey(letter)}
						disabled={finished}
						data-testid="reading-key-{letter}"
					>
						{letter}
					</Button>
				{/each}
			</div>
		{/if}
	</div>
</main>

<style>
	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		flex: none;
		background: none;
		border: 0;
		color: var(--color-ink);
		cursor: pointer;
	}
	/* A quiet chip: the note-name keys are the main way to answer, MIDI is the extra. */
	.midi-chip {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		height: 44px;
		min-width: 44px;
		padding: 0 6px;
		flex: none;
		background: none;
		border: 0;
		color: var(--color-muted);
		font-weight: 700;
		letter-spacing: 0.1em;
		cursor: pointer;
	}
	/* The seven keys are the app's own Button; this only sizes them to share the dock (hence :global). */
	.answer-keys :global(button) {
		flex: 1 1 0;
		padding: 0;
		height: 54px;
		font-size: 22px;
		background: var(--color-paper);
	}
	@media (orientation: landscape) and (max-height: 500px) {
		.answer-keys :global(button) {
			height: 44px;
		}
	}
</style>
