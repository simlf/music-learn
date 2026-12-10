<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		THIRDS_LESSON,
		THIRDS_LESSON_DRILL_SEEDS,
		gradeLessonTap,
		semitonesFromC
	} from '$lib/lessons/thirdsLesson';
	import type { LessonStep } from '$lib/lessons/thirdsLesson';
	import { setLessonSeeds } from '$lib/practice/drillSeeds';
	import { letterToSolfege } from '$lib/theory/solfege';
	import type { IntervalRole, SpelledNote } from '$lib/theory/types';
	import { ensureAudioReady, playChord, playNote } from '$lib/audio/audio';
	import { toPitch } from '$lib/audio/voicing';
	import { t, currentLocale, type MessageKey } from '$lib/i18n/locale.svelte';
	import Button from './Button.svelte';
	import PianoKeyboard from './PianoKeyboard.svelte';

	/**
	 * The guided do-then-check lesson shell (LEARN-01/02/03, generalized for
	 * unit 4): a vertical stack of step cards (locked/active/done), an inline
	 * one-octave constructable keyboard on the active step only, chroma-graded
	 * taps via `gradeLessonTap` (never letter-string comparison), gentle
	 * count-hint retries on a wrong tap, per-step audio, and an inverted
	 * handoff card seeding the drills page once every step is done.
	 * Architecturally BuildSession minus the chord picker and its 650ms pacing
	 * timer: a correct tap advances `activeIndex` immediately, no persisted
	 * state (resets on reload, per the deferred cross-session persistence
	 * decision).
	 *
	 * `steps`/`seeds`/`previewRole`/`subtitleKey`/`showHandoff`/`onComplete`
	 * are additive props over the original zero-prop thirds lesson (interval
	 * naming unit, guided-path.md unit 4): every default reproduces the
	 * shipped thirds lesson byte-identically, so `<InteractiveLesson />` with
	 * no props renders and behaves exactly as before
	 * (interactiveLesson.test.ts's full existing suite is the proof). The root
	 * itself stays hardcoded to C: every lesson so far anchors there. A step
	 * that needs more than one earned note or a non-C "Hear it" (chapter 11's
	 * guide-tone lesson) says so on the step itself (`LessonStep.shows`,
	 * `LessonStep.hearNotes`), and a step without them behaves as before.
	 */
	interface Props {
		/** Which lesson's steps to render. Defaults to the shipped thirds lesson. */
		steps?: LessonStep[];
		/** Chord symbols handed to /practice once the handoff card shows. Ignored when `showHandoff` is false. */
		seeds?: string[];
		/**
		 * Which `IntervalRole` "Hear it" previews: either the ACTIVE step's own
		 * target (when its role matches and it hasn't been tapped yet) or the
		 * most recently earned note of that role otherwise. Defaults to 'third',
		 * the thirds lesson's only non-root role.
		 */
		previewRole?: IntervalRole;
		/** Overrides the lesson's own subtitle line (the heading stays shared/generic: "Play it, don't just read it" fits any step lesson). */
		subtitleKey?: MessageKey;
		/**
		 * Whether to render the completion handoff card (a /practice link) and
		 * write `seeds` to the lesson-seeds channel. Defaults to true, matching
		 * every lesson shipped so far. A lesson whose proof lives inline on
		 * /learn instead (unit 4's spelling drill) sets this false.
		 */
		showHandoff?: boolean;
		/** Fired once, the instant the last step completes, regardless of `showHandoff`, so a host section can reveal its own follow-up content. */
		onComplete?: () => void;
	}

	let {
		steps = THIRDS_LESSON,
		seeds = THIRDS_LESSON_DRILL_SEEDS,
		previewRole = 'third',
		subtitleKey = 'theory.lesson.subtitle',
		showHandoff = true,
		onComplete
	}: Props = $props();

	let activeIndex = $state(0);
	let earnedNotes = $state<SpelledNote[]>([]);
	let wrongFlash = $state<{ letter: string; octave: number } | null>(null);
	let feedbackLine = $state<string | null>(null);
	let hearPulseToken = $state(0);
	let flashTimer: ReturnType<typeof setTimeout> | undefined;

	type StepState = 'locked' | 'active' | 'done';

	function stateFor(index: number): StepState {
		if (index < activeIndex) return 'done';
		if (index === activeIndex) return 'active';
		return 'locked';
	}

	interface BodySegment {
		text: string;
		emphasized: boolean;
	}

	/**
	 * Splits a step's body copy on the app's `**phrase**` inline-emphasis
	 * convention (see thirdsLesson.ts's doc comment) into plain/emphasized
	 * segments, rendered below with the emphasized run colored verdigris
	 * (the third-role interval color, per the UI-SPEC's locked "one accent"
	 * rule for this lesson).
	 */
	function parseBody(body: string): BodySegment[] {
		const segments: BodySegment[] = [];
		const pattern = /\*\*(.+?)\*\*/g;
		let lastIndex = 0;
		let match: RegExpExecArray | null;
		while ((match = pattern.exec(body)) !== null) {
			if (match.index > lastIndex) {
				segments.push({ text: body.slice(lastIndex, match.index), emphasized: false });
			}
			segments.push({ text: match[1], emphasized: true });
			lastIndex = match.index + match[0].length;
		}
		if (lastIndex < body.length) {
			segments.push({ text: body.slice(lastIndex), emphasized: false });
		}
		return segments;
	}

	/**
	 * The wrong-tap retry copy, with the `{N}` token filled from
	 * `semitonesFromC`. `tappedLetter` always originates from
	 * `PianoKeyboard.onConstructTap`, which only ever supplies a real key
	 * letter, so `semitonesFromC` always resolves here - no unparseable-tap
	 * fallback branch to maintain.
	 */
	function wrongHintFor(hint: string, tappedLetter: string): string {
		const n = semitonesFromC(tappedLetter);
		return hint.replace('{N}', String(n));
	}

	/**
	 * The `previewRole` letter to sound for the active step's "Hear it"
	 * control (generalized from the thirds-lesson-only "third letter": see
	 * the prop's own doc comment). A step whose OWN role matches `previewRole`
	 * previews its own target letter, whether or not it has been tapped yet -
	 * the only way "Hear it" can ever sound anything for those steps, since a
	 * correct tap advances `activeIndex` immediately (no BuildSession-style
	 * pacing window where the step is simultaneously active and its note
	 * already earned). Every other step (a root-only step, or a hear-then-
	 * continue step) falls back to whatever `previewRole` note is already in
	 * `earnedNotes`.
	 */
	function currentPreviewLetter(): string | null {
		const step = steps[activeIndex];
		if (step?.role === previewRole && step.letter !== null) return step.letter;
		return earnedNotes.find((note) => note.role === previewRole)?.letter ?? null;
	}

	/** "Hear it": plays the step's own `hearNotes` when it declares them, else the root alone (a root-only step) or the root+preview pair, then bumps the pulse - outside any soundEnabled() check, so the lit key(s) still pulse with sound off (LEARN-02). */
	function hearCurrent(): void {
		void ensureAudioReady();
		const hearNotes = steps[activeIndex]?.hearNotes;
		const previewLetter = currentPreviewLetter();
		if (hearNotes) {
			playChord(hearNotes);
		} else if (previewLetter !== null) {
			playChord(['C', previewLetter]);
		} else {
			playNote(toPitch('C', 4));
		}
		hearPulseToken += 1;
	}

	/** Step 3 (hear-then-continue, targetChroma null) advances on demand. */
	function continueStep(): void {
		activeIndex += 1;
	}

	function handleTap(letter: string, octave: number): void {
		const step = steps[activeIndex];
		if (!step || step.targetChroma === null) return;

		if (gradeLessonTap(step, letter)) {
			feedbackLine = step.correctLine ? step.correctLine[currentLocale()] : null;
			if (step.role !== null && step.letter !== null) {
				const earned: SpelledNote = {
					letter: step.letter,
					solfege: letterToSolfege(step.letter),
					role: step.role
				};
				// A step whose role already has an earned note REPLACES it rather
				// than appending: only one note ever claims a given role at once,
				// per the UI-SPEC's contrast-not-a-chord rule. Generalized from the
				// thirds lesson's hardcoded "third replaces third" special case
				// (behavior-identical there: 'root' only ever appears once, so the
				// filter is a no-op for it); unit 4 reuses this so its augmented
				// second (D♯) replaces its major second (D) under the shared
				// 'second' role.
				earnedNotes = [...earnedNotes.filter((note) => note.role !== step.role), earned];
			}
			// A step that declares the board's whole state after its tap (unit
			// 11's held note changing role) replaces the earned set outright.
			if (step.shows) {
				earnedNotes = step.shows.map((note) => ({
					letter: note.letter,
					solfege: letterToSolfege(note.letter),
					role: note.role
				}));
			}
			wrongFlash = null;
			clearTimeout(flashTimer);
			// The tap's own key-touch sound now comes from PianoKeyboard's
			// activation choke point itself (G1 UAT fix) - calling playNote here
			// too would double-play the same note.
			// Advancement and the earnedNotes fill above happen unconditionally -
			// never gated on soundEnabled() (LEARN-02's locked "sound-off still
			// advances" clause).
			activeIndex += 1;
		} else {
			wrongFlash = { letter, octave };
			feedbackLine =
				step.wrongHint !== null ? wrongHintFor(step.wrongHint[currentLocale()], letter) : null;
			// A wrong tap still sounds its own key-touch note (G1: every tap
			// sounds, right or wrong) via PianoKeyboard's choke point; this
			// component only owns the wrong-tap VISUAL feedback (flash/hint).
			clearTimeout(flashTimer);
			flashTimer = setTimeout(() => {
				wrongFlash = null;
			}, 450);
		}
	}

	/**
	 * Writes the handoff seeds as soon as the handoff card becomes reachable
	 * (activeIndex reaches the end), rather than deferring the write to the
	 * CTA's `onclick`. A middle-click/Ctrl/Cmd-click open-in-new-tab fires
	 * anchor navigation via the native `href` without ever dispatching a
	 * `click` event, so a write gated on `onclick` would silently skip on
	 * those paths (WR-02). The write is cheap and idempotent (same constant
	 * array every time), so writing it here - and re-running harmlessly on
	 * every `activeIndex` change after that point - is safe. Gated on
	 * `showHandoff`: a lesson whose proof lives inline on /learn instead
	 * (unit 4) never writes to the /practice handoff channel at all.
	 * `onComplete` fires unconditionally, so a host section can react to
	 * completion either way.
	 */
	$effect(() => {
		if (activeIndex >= steps.length) {
			if (showHandoff) setLessonSeeds(seeds);
			onComplete?.();
		}
	});

	onDestroy(() => {
		clearTimeout(flashTimer);
	});
</script>

{#snippet bodyCopy(body: string)}
	<p class="text-body">
		{#each parseBody(body) as segment, segmentIndex (segmentIndex)}
			{#if segment.emphasized}<strong style="color: var(--color-verdigris);">{segment.text}</strong
				>{:else}{segment.text}{/if}
		{/each}
	</p>
{/snippet}

<div class="flex flex-col gap-8" data-testid="interactive-lesson">
	<div>
		<h2 class="text-heading font-serif font-bold">{t('theory.lesson.heading')}</h2>
		<p class="text-body mt-2">
			{t(subtitleKey)}
		</p>
	</div>

	<div class="flex flex-col" style="gap: var(--spacing-lg);">
		{#each steps as step, i (i)}
			{@const state = stateFor(i)}
			<div
				class="border-2 border-ink bg-paper-bright px-4 py-6 {state === 'locked'
					? 'opacity-40'
					: ''}"
				style={state === 'active'
					? 'border-left: 8px solid var(--color-vermilion);'
					: state === 'done'
						? 'border-left: 8px solid var(--color-verdigris);'
						: ''}
				data-testid="lesson-step-{i}"
			>
				<div class="flex items-center gap-2">
					<span
						class="step-num flex items-center justify-center border-2 font-mono text-label font-bold"
						style={state === 'done'
							? 'background-color: var(--color-verdigris); color: #fff; border-color: var(--color-verdigris);'
							: 'border-color: var(--color-ink); color: var(--color-ink);'}
					>
						{i + 1}
					</span>
					<h3 class="text-body font-serif font-bold">{step.title[currentLocale()]}</h3>
				</div>

				{@render bodyCopy(step.body[currentLocale()])}

				{#if state === 'active'}
					<div class="lesson-board mt-4">
						<PianoKeyboard
							octaves={1}
							notes={earnedNotes}
							constructable={step.targetChroma !== null}
							onConstructTap={handleTap}
							flashWrongKey={wrongFlash}
							pulseToken={hearPulseToken}
						/>
					</div>

					{#if feedbackLine}
						<p
							class="text-label mt-2 font-mono uppercase"
							style={wrongFlash ? 'color: var(--color-vermilion);' : ''}
							data-testid="lesson-feedback"
						>
							{feedbackLine}
						</p>
					{/if}

					<div class="mt-4 flex flex-wrap gap-2">
						{#if step.hearable}
							<Button type="button" variant="ghost" onclick={hearCurrent}>{t('theory.hearIt')}</Button
							>
						{/if}
						{#if step.targetChroma === null}
							<Button type="button" variant="primary" onclick={continueStep}
								>{t('theory.lesson.continue')}</Button
							>
						{/if}
					</div>
				{:else if state === 'done'}
					{#if step.correctLine}
						<p class="text-label mt-2 font-mono uppercase" data-testid="lesson-feedback">
							{step.correctLine[currentLocale()]}
						</p>
					{/if}
					<span
						class="done-chip text-label mt-2 inline-block font-mono uppercase"
						style="color: var(--color-verdigris);"
					>
						{t('theory.lesson.done')}
					</span>
				{/if}
			</div>
		{/each}
	</div>

	{#if showHandoff && activeIndex >= steps.length}
		<div class="bg-ink text-paper-bright px-4 py-6" data-testid="lesson-handoff">
			<p class="text-label font-mono uppercase" style="color: var(--color-mustard);">
				{t('theory.lesson.handoff.tag')}
			</p>
			<h3 class="text-heading mt-2 font-serif font-bold">{t('theory.lesson.handoff.heading')}</h3>
			<p class="text-body mt-2" style="color: var(--color-paper); opacity: 0.85;">
				{t('theory.lesson.handoff.body')}
			</p>
			<p class="text-heading mt-4 font-serif">{seeds.join(' · ')}</p>
			<div class="handoff-cta mt-4">
				<Button href="/practice">{t('theory.lesson.handoff.cta')}</Button>
			</div>
		</div>
	{/if}
</div>

<style>
	.step-num {
		width: 32px;
		height: 32px;
		flex-shrink: 0;
	}

	/* The card's side padding (16px) plus its borders leave a one-octave board
	   302px at 360 and 317px at 375, under PianoKeyboard's 320px floor, so it
	   would scroll. On phones the board borrows 12px of that padding per side. */
	@media (max-width: 639.98px) {
		.lesson-board {
			margin-inline: -0.75rem;
		}
	}

	.handoff-cta :global(.ps-button--primary) {
		background-color: var(--color-mustard);
		color: var(--color-ink);
	}
</style>
