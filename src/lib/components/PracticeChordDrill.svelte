<script lang="ts">
	import { untrack } from 'svelte';
	import { Note } from 'tonal';
	import {
		generateQuestion,
		pickDistractors,
		type ChordQuestion,
		type NameItVariant
	} from '$lib/drills/generateQuestion';
	import { spellChord } from '$lib/theory/chord';
	import { matchChord, type MatchResult } from '$lib/drills/matchChord';
	import { toAsciiAccidentals } from '$lib/theory/interval';
	import { ensureAudioReady, playChord } from '$lib/audio/audio';
	import { FLOW_LIFT_MS, getPace, scheduleFlowAdvance } from '$lib/practice/pace';
	import { buildProvenanceIndex, songsForSymbol } from '$lib/practice/songProvenance';
	import PianoKeyboard from './PianoKeyboard.svelte';
	import ChordGlyph from './ChordGlyph.svelte';
	import HintLadder from './HintLadder.svelte';
	import RevealInsight from './RevealInsight.svelte';
	import SongMark from './SongMark.svelte';
	import Button from './Button.svelte';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * Practice hub render component (27-03): the three CHORD question shapes,
	 * one per FSRS mode, extracted so the Phase 27 host can mount one per queue
	 * item without re-entangling drills' monolith.
	 *
	 * T13 (mode collapse fix). This component used to render exactly ONE
	 * question - the 4-choice identification grid - for every chord card the
	 * queue produced, and the host handed it every chord-formula card that was
	 * not 'formula-build'. So `formula`, `see-play` and `hear-name` (three modes
	 * the deck seeds separately, schedules separately, and believes it trains
	 * separately) produced byte-identical items: on day one, roughly 20
	 * multiple-choice questions over 10 symbols, each symbol asked twice with
	 * the same four chips. Two of the three skills were never practiced. The
	 * distinct modes DID exist, but only inside RecallSession, several taps deep
	 * in Progress, where they are almost never reached.
	 *
	 * The `mode` prop now selects the question:
	 *
	 *   - 'formula' (default, byte-identical to this component's whole previous
	 *     behavior): the notes are on the keyboard, name the chord from 4
	 *     same-root choices. Reads the QUALITY off the visible notes.
	 *   - 'see-play': the SYMBOL is the question. Play its notes on the
	 *     keyboard, one Check (Step) or as soon as as many keys are down as the
	 *     chord has notes (Flow), graded by chroma set equality (matchChord) -
	 *     never by letter strings, so octave/inversion/enharmonic spelling all
	 *     compare equal. Deliberately a single-shot spelling recall, NOT a
	 *     second copy of BuildSession: build-it teaches the construction
	 *     PROCEDURE one interval at a time with scaffolding, see-play tests the
	 *     whole chord as one retrieval event with nothing but an opt-in hint.
	 *   - 'hear-name': the chord is PLAYED and nothing is shown. Name it from
	 *     the same 4 same-root choices. The keyboard stays absent until the
	 *     answer is in, so it can never spoil the ear test (RecallSession's own
	 *     rule for this mode).
	 *
	 * Grading is the same in every mode and both paces: `onComplete(correct)`
	 * fires once, on Next (or by itself in Flow: after a right answer, or after the chord is finished following a wrong key), and the host commits the same Rating through the same recordGrade
	 * call as before (REG-01 - this component has never known anything about
	 * FSRS and still does not).
	 *
	 * Generation/grading stay entirely delegated to the shared pure modules
	 * (generateQuestion, spellChord, matchChord): no logic is duplicated from
	 * drills or from RecallSession, this component only re-authors the markup.
	 *
	 * Teaching surfaces (T13 item 2). This is the app's busiest drill surface
	 * and it was also its thinnest: the escalating HintLadder and the confusion-
	 * contrast RevealInsight were wired into RecallSession, ProgressionDrill,
	 * InversionDrill and WhyTheseNotes, but not here, where the overwhelming
	 * majority of daily items are asked. Both are now wired in, under two rules:
	 *
	 *   - The ladder is OPT-IN and escalating, never an always-on inline hint
	 *     (an always-on hint kills the earn-the-symbol payoff).
	 *   - Where it can be offered BEFORE the answer depends on the question. In
	 *     'see-play' the answer is the notes and the symbol is already given, so
	 *     the ladder helps without spoiling and mounts before the answer (this
	 *     is exactly what RecallSession does for the same mode). In the two
	 *     IDENTIFICATION modes the answer IS the quality, and every ladder rung
	 *     is derived from that quality, so a pre-answer rung would simply be the
	 *     answer. There the ladder mounts only after a MISS, as an opt-in
	 *     escalating explanation at the moment of maximum attention (the same
	 *     placement RecallSession uses for hear-name).
	 *
	 * A hint never changes `correct`, which is set by the answer alone. The
	 * see-play keyboard and spelling rungs do change what the host commits for a
	 * right answer: onComplete's `hinted` flag makes it Hard instead of Good.
	 *
	 * Earlier fixes preserved verbatim:
	 *
	 * UAT F4: both branches of the reveal carry an explicit right/wrong signal -
	 * a bold "Correct" line on a hit, and a muted "Incorrect" marker on a miss
	 * (deliberately NOT vermilion, which is reserved for primary CTAs, and NOT
	 * any of the four reserved interval-role colors: only the existing
	 * `text-muted` token already used for wrong-answer chrome elsewhere).
	 *
	 * E1: `picked` snapshots the tapped choice at answer time, so an
	 * identification miss renders an explicit "you picked X, it was Y" line
	 * beside the correct-symbol ChordGlyph.
	 *
	 * E2/SHAPE-01 (superseded, quick-260804-1uq): a CountingChipRow used to
	 * render the answer chord's stacked-thirds gap pattern as role-tinted tone
	 * chips + fill/outline gap chips after either outcome, so a beginner could
	 * read the invariant SHAPE per quality (m7 = small-big-small) at a glance.
	 * That row is now redundant: the reveal keyboard above already carries note
	 * letters engraved on the keys, role via the root-relative corner badges,
	 * and every adjacent-tone gap via the tick rail plus its arrival-key badge
	 * fallback (quick-260804-1uq) - the same three things the chip row showed,
	 * with real tap targets instead of a display-only row whose only
	 * interaction was an unreachable hover title. CountingChipRow itself is
	 * unchanged and remains the single source for this hint in ProgressionDrill
	 * and InversionDrill, whose keyboards have no tick rail.
	 */

	/** The three chord question shapes, named by the FSRS mode each one renders. */
	type ChordDrillMode = 'formula' | 'see-play' | 'hear-name';

	interface Props {
		/** The chord symbol this item drills (from the host's queue). */
		symbol: string;
		/**
		 * Which question to ask. Defaults to 'formula', so every caller written
		 * before this prop existed keeps exactly the render it had (REG-01).
		 */
		mode?: ChordDrillMode;
		/**
		 * Which NAME IT template a 'formula' question uses (C5, see
		 * generateQuestion.nameItVariantFor). Ignored by the other two modes.
		 * Defaults to 'name-same-root', the original question (REG-01).
		 */
		variant?: NameItVariant;
		/**
		 * Fired exactly once: at the user's Next tap after the reveal, or in
		 * Flow pace by itself after a right answer, or (with `correct` false) once
		 * the chord is finished after a wrong key. `hinted` is true when the
		 * answer came after Show me or after the hint ladder's keyboard or
		 * spelling rung, so the host can keep the tune bar in pencil.
		 */
		onComplete: (correct: boolean, hinted?: boolean) => void;
	}

	let { symbol, mode = 'formula', variant = 'name-same-root', onComplete }: Props = $props();

	/**
	 * Flow pace, snapshotted at mount like `target`: a question never changes
	 * pace halfway through, and flipping the setting applies from the next one.
	 */
	const flow = untrack(() => getPace() === 'flow');

	/**
	 * The 'formula' card asked the other way round: the SYMBOL is shown and the
	 * answer is one of four note spellings. Init-time snapshot like `target`.
	 */
	const pickingNotes = untrack(() => mode === 'formula' && variant === 'pick-notes');

	/**
	 * Computed once at init from the supplied symbol (a fresh component
	 * instance is expected per queue item, mirroring BuildSession/
	 * ShellVoicingDrill/ProgressionDrill's own embed-seam precedent of a
	 * one-shot init read rather than a live reactive re-derivation). Read via
	 * untrack (mirrors BuildSession's embedFact read) since this is a
	 * deliberate init-time snapshot, not a reactive dependency on `symbol`.
	 */
	const target = untrack(() => spellChord(symbol));

	/**
	 * Song provenance (retention audit item, this task): "you'll meet this one
	 * in Autumn Leaves" is the one genuinely variable-reward hook the domain
	 * offers for free, already shipped on Lookup, RecallSession and
	 * ProgressionDrill but absent from this component - the app's busiest
	 * drill surface, where the overwhelming majority of daily items are asked
	 * (see the file docstring). Built once per instance (mirrors
	 * ProgressionDrill's own `buildProvenanceIndex()` at mount, not a prop
	 * threaded from the host: this component already gets a fresh instance
	 * per queue item via the host's `{#key}` wrapper, so "per mount" already
	 * means "per question").
	 */
	const provenanceIndex = buildProvenanceIndex();
	const provenanceSongs = untrack(() => songsForSymbol(symbol, provenanceIndex));

	/** True for the two modes answered by picking a symbol from the choice grid. */
	const identifying = $derived(mode !== 'see-play');

	/**
	 * The 4 same-root choices, drawn only for the identification modes. The
	 * see-play question has no choices at all, and skipping the draw also keeps
	 * it from consuming the Math.random() sequence a caller may be controlling.
	 */
	const question = untrack(() =>
		identifying && !pickingNotes
			? (generateQuestion({
					symbol,
					direction: 'identification',
					distractors: mode === 'formula' && variant === 'name-mixed-root' ? 'mixed-root' : 'same-root'
				}) as ChordQuestion)
			: undefined
	);

	/**
	 * pick-notes' four options, each a chord symbol rendered as its own note
	 * spelling: the answer and three same-root qualities (pickDistractors), so
	 * the root is given and the user must know which third, fifth and seventh
	 * this symbol means. Drawn only for that template; `question` above is
	 * unused there.
	 */
	const noteChoices = untrack(() =>
		pickingNotes ? shuffleChoices([symbol, ...pickDistractors(symbol)]) : []
	);

	function shuffleChoices(items: string[]): string[] {
		const result = [...items];
		for (let i = result.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[result[i], result[j]] = [result[j], result[i]];
		}
		return result;
	}

	/** A choice symbol's notes, as the pick-notes grid shows them: "C E♭ G". */
	function spellingOf(choice: string): string {
		return spellChord(choice)
			.notes.map((note) => note.letter)
			.join(' ');
	}

	/** The grid's options: chord symbols for the naming templates, spellings for pick-notes. */
	const gridChoices = $derived(pickingNotes ? noteChoices : (question?.choices ?? []));

	/** How a choice reads on its button and in the picked-vs-correct line. */
	function choiceLabel(choice: string): string {
		return pickingNotes ? spellingOf(choice) : choice;
	}

	/** The answer chord's quality suffix ("m7", "m7b5", ...) - same slice ChordGlyph's quality prop already uses below. */
	const targetQuality = target.symbol.slice(target.root.length);

	/** The chord's own note letters, the form the audio contract takes. */
	const targetLetters = target.notes.map((note) => note.letter);

	let answered = $state(false);
	let correct = $state(false);
	/** E1: the choice the user actually tapped, snapshotted at answer time (identification only). */
	let picked = $state<string | undefined>(undefined);

	// ---- see-play state ----------------------------------------------------
	/** Letters the user has toggled on, shared with the keyboard's own selection. */
	let selected = $state<Set<string>>(new Set());
	/** The chroma-set grading result, kept for the reveal's wrong-note fill. */
	let playResult = $state<MatchResult | undefined>(undefined);
	/** Show me was used: the keys were marked for the user and the card graded Again. */
	let shown = $state(false);
	/** The keyboard or spelling hint rung was opened, which hands over the notes. */
	let hintedNotes = $state(false);
	/**
	 * Flow only: a full set of keys was down and wrong. The card is graded Again
	 * from then on; the wrong keys lift and the right ones stay down so the user
	 * can finish the chord.
	 */
	let missed = $state(false);
	/** Flow only: the wrong keys of the last miss, marked until they lift. */
	let liftingWrong = $state<Set<string>>(new Set());

	// ---- hear-name state ---------------------------------------------------
	/** How many times the chord has been played, so the CTA can say "Play again". */
	let playCount = $state(0);

	/**
	 * The letters the user played that are NOT in the chord, for the reveal
	 * keyboard's gray wrong-fill. Derived from the graded chroma (playResult
	 * .extra), never from a letter-string comparison, so a flat-spelled tap
	 * still matches the key it landed on.
	 */
	const wrongLetters = $derived.by((): Set<string> | undefined => {
		if (liftingWrong.size > 0) return liftingWrong;
		if (playResult === undefined) return undefined;
		const extra = new Set(playResult.extra);
		return new Set(
			[...selected].filter((letter) => extra.has(Note.chroma(toAsciiAccidentals(letter))))
		);
	});

	/** The full escalating ladder, matching RecallSession's own layer choice for these modes. */
	const HINT_LAYERS = ['family', 'formula', 'keyboard', 'spelling'] as const;

	/**
	 * When the ladder is on screen. see-play offers it throughout (one instance,
	 * so the depth the user reached survives the reveal); the identification
	 * modes offer it only after a miss, where it can no longer be the answer.
	 */
	const hintVisible = $derived(mode === 'see-play' ? true : answered && !correct);

	/** The distinct pitch classes the chord has, which is how many keys Flow waits for. */
	const noteCount = new Set(targetLetters.map((letter) => Note.chroma(toAsciiAccidentals(letter)))).size;

	/** The chord's notes as the right-answer line names them, "C E♭ G B♭". */
	const noteNames = target.notes.map((note) => note.letter).join(' ');

	function chromaOf(letters: Set<string>): Set<number> {
		return new Set([...letters].map((letter) => Note.chroma(toAsciiAccidentals(letter))));
	}

	/** Plays the answer chord. Every reveal plays it once, correct or not, matching drills' recordGrade reveal rule. */
	function playTarget(): void {
		void ensureAudioReady();
		playChord(targetLetters);
	}

	/**
	 * Identification grading (drills D-05 parity): tapping a choice IS the
	 * complete answer - a symbol pick against the correct answer, never
	 * played-note chroma.
	 */
	function selectChoice(choice: string): void {
		if (answered || !identifying) return;
		answered = true;
		correct = choice === symbol;
		picked = choice;
		playTarget();
	}

	function toggleKey(letter: string): void {
		if (answered) return;
		const next = new Set(selected);
		if (next.has(letter)) {
			next.delete(letter);
		} else {
			next.add(letter);
		}
		selected = next;
		if (flow && !identifying && selected.size === noteCount) checkFlowSet();
	}

	/**
	 * see-play grading: exact chroma SET equality against the target chord via
	 * the shared matchChord - octave-agnostic, inversion-agnostic and
	 * enharmonic-agnostic, and never a spelled-letter comparison (the project's
	 * standing "grade by chroma, never by letter strings" invariant).
	 */
	function checkPlay(): void {
		if (answered || identifying) return;
		const result = matchChord(chromaOf(selected), target);
		playResult = result;
		answered = true;
		correct = result.correct;
		playTarget();
	}

	/**
	 * Flow: a full set of keys is down. Right ends the question (after a miss it
	 * still grades Again). Wrong lifts the wrong keys, keeps the right ones and
	 * lets the user finish the chord, so the pace never changes the grade.
	 */
	function checkFlowSet(): void {
		const result = matchChord(chromaOf(selected), target);
		if (result.correct) {
			playResult = result;
			answered = true;
			correct = !missed;
			playTarget();
			return;
		}
		missed = true;
		const extra = new Set(result.extra);
		const wrong = new Set([...selected].filter((letter) => extra.has(Note.chroma(toAsciiAccidentals(letter)))));
		liftingWrong = wrong;
		selected = new Set([...selected].filter((letter) => !wrong.has(letter)));
	}

	/**
	 * Show me: marks the chord's keys and grades the card Again. The
	 * user did not recall the chord, so neither the grade nor the tune bar
	 * pretend they did.
	 */
	function showMe(): void {
		if (answered || identifying) return;
		shown = true;
		answered = true;
		correct = false;
		playTarget();
	}

	/**
	 * Hint rungs that name the notes; the family and formula rungs leave the
	 * recall to the user. A rung opened after the answer is only reading.
	 */
	function onHintReveal(layer: string): void {
		if (answered) return;
		if (layer === 'keyboard' || layer === 'spelling') hintedNotes = true;
	}

	/**
	 * Flow moves on by itself once the chord was played right, even after a miss.
	 * Show me and an identification miss keep their Next tap so the reveal can be read.
	 */
	const advances = $derived(flow && answered && !shown && (correct || missed));

	$effect(() => {
		if (!advances) return;
		return scheduleFlowAdvance(handleNext);
	});

	// A wrong key stays marked briefly, then lifts; the right keys stay down.
	$effect(() => {
		if (liftingWrong.size === 0) return;
		const handle = setTimeout(() => (liftingWrong = new Set()), FLOW_LIFT_MS);
		return () => clearTimeout(handle);
	});

	/** hear-name's Play / Play again control: the question itself. */
	function hearChord(): void {
		playCount += 1;
		playTarget();
	}

	function handleNext(): void {
		if (shown || hintedNotes) onComplete(correct, true);
		else onComplete(correct);
	}
</script>

<div data-testid="practice-chord-drill" data-mode={mode}>
	{#if pickingNotes}
		<div class="flex items-start gap-4" data-testid="chord-drill-notes-prompt">
			<ChordGlyph root={target.root} quality={targetQuality} />
			<SongMark songs={provenanceSongs} />
		</div>
		<p class="text-body mt-4">{t('drills.prompt.pickNotes')}</p>

		{#if answered}
			<div class="mt-4">
				<PianoKeyboard notes={target.notes} inspectable showIntervalBadges showIntervalTicks />
			</div>
		{/if}
	{:else if mode === 'formula'}
		<p class="text-body">{t('drills.prompt.nameChord')}</p>

		<div class="mt-4">
			<PianoKeyboard
				notes={target.notes}
				inspectable
				showIntervalBadges={answered}
				showIntervalTicks={answered}
			/>
		</div>
	{:else if mode === 'see-play'}
		<div class="flex items-start gap-4" data-testid="chord-drill-play-prompt">
			<ChordGlyph root={target.root} quality={targetQuality} />
			<SongMark songs={provenanceSongs} />
		</div>
		<p class="text-body mt-4">{t('recall.prompt.see-play')}</p>

		<div class="mt-4">
			<PianoKeyboard
				notes={answered ? target.notes : []}
				interactive={!answered}
				selected={answered ? undefined : selected}
				onToggle={answered ? undefined : toggleKey}
				{wrongLetters}
				inspectable={answered}
				showIntervalBadges={answered}
				showIntervalTicks={answered}
			/>
		</div>

		{#if !answered}
			<div class="mt-4 flex flex-wrap gap-2">
				{#if !flow}
					<Button
						type="button"
						variant="primary"
						disabled={selected.size === 0}
						onclick={checkPlay}
					>
						{t('recall.cta.check')}
					</Button>
				{/if}
				<Button type="button" variant="ghost" onclick={showMe} data-testid="chord-drill-show-me">
					{t('drills.button.showMe')}
				</Button>
			</div>
			{#if missed}
				<p class="text-body mt-2" data-testid="chord-drill-keys-stay" aria-live="polite">
					{t('drills.feedback.keysStay')}
				</p>
			{/if}
		{/if}
	{:else}
		<p class="text-body" data-testid="chord-drill-hear-prompt">{t('recall.prompt.hear-name')}</p>

		<div class="mt-4">
			<Button type="button" variant="primary" onclick={hearChord}>
				{playCount === 0 ? t('recall.cta.play') : t('recall.cta.play-again')}
			</Button>
		</div>

		{#if answered}
			<div class="mt-4">
				<PianoKeyboard notes={target.notes} inspectable showIntervalBadges showIntervalTicks />
			</div>
		{/if}
	{/if}

	{#if identifying}
		<div
			class="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4"
			data-testid="choice-grid"
			data-variant={mode === 'formula' ? variant : undefined}
		>
			{#each gridChoices as choice (choice)}
				<Button
					type="button"
					variant="ghost"
					disabled={answered}
					aria-label={`${t('drills.aria.answerPrefix')} ${choiceLabel(choice)}`}
					onclick={() => selectChoice(choice)}
				>
					{#if pickingNotes}
						<!-- One span per note, gapped: a bare "A C E" string reads as "ACE" at this size. -->
						<span class="inline-flex gap-3 font-serif text-heading font-bold">
							{#each spellingOf(choice).split(' ') as letter, index (index)}
								<span>{letter}</span>
							{/each}
						</span>
					{:else}
						<span class="font-chord text-heading">{choice}</span>
					{/if}
				</Button>
			{/each}
		</div>
	{/if}

	{#if answered}
		<div class="mt-4 stamp" data-testid="chord-drill-feedback">
			{#if mode !== 'see-play' && !pickingNotes}
				<!--
					'formula'/'hear-name' ask the user to NAME this symbol, so showing
					the mark any earlier would leak the answer; see-play already shows
					it at the prompt above, since there the symbol IS the question.
				-->
				<SongMark songs={provenanceSongs} />
			{/if}
			{#if correct}
				<p class="text-body font-bold" data-testid="chord-drill-correct">
					<span aria-hidden="true">✓</span>
					{t('drills.feedback.correct')}
				</p>
				{#if flow}
					<p class="text-body mt-1" data-testid="chord-drill-notes" aria-live="polite">{noteNames}</p>
				{/if}
			{:else if shown || missed}
				<!--
					Show me gave no answer, and a chord finished after a wrong key was
					already marked "Not quite" while the keys were lifted, so neither
					gets an Incorrect mark: the notes are the reveal. Flow moves on from
					a finished chord after 1.3 s, too soon to read an insight line, so
					only Show me (which waits for Next) carries one.
				-->
				<p class="text-body font-bold" data-testid="chord-drill-notes" aria-live="polite">{noteNames}</p>
				{#if shown}
					<RevealInsight correctSymbol={symbol} givenSymbol={undefined} />
				{/if}
			{:else}
				{#if identifying}
					<div class="flex items-start gap-4">
						<ChordGlyph root={target.root} quality={targetQuality} />
					</div>
				{/if}
				<p
					class="text-label text-muted mt-2 font-mono uppercase"
					data-testid="chord-drill-incorrect"
				>
					<span aria-hidden="true">✕</span>
					{t('drills.feedback.incorrect')}
				</p>

				{#if identifying}
					<p class="text-body mt-2" data-testid="chord-drill-picked-vs-correct">
						{t('drills.feedback.pickedVsCorrect')
							.replace('{picked}', picked === undefined ? '' : choiceLabel(picked))
							.replace('{correct}', choiceLabel(symbol))}
					</p>
				{:else}
					<!--
						see-play's miss has no "picked symbol" to contrast, so the reveal
						keyboard above IS the readout: chord notes in their interval colors,
						the user's extra notes in the gray wrong-fill. This legend names
						those two fills, reusing the drills feedback copy verbatim.
					-->
					<p class="text-label mt-2 flex gap-4 font-mono" data-testid="chord-drill-legend">
						<span class="inline-flex items-center gap-2">
							<span
								class="inline-block h-3 w-3"
								style="background-color: var(--color-third);"
								aria-hidden="true"
							></span>
							{t('drills.feedback.legendChord')}
						</span>
						<span class="inline-flex items-center gap-2">
							<span
								class="inline-block h-3 w-3"
								style="background-color: var(--color-wrong);"
								aria-hidden="true"
							></span>
							{t('drills.feedback.legendExtra')}
						</span>
					</p>
				{/if}

				<!--
					The confusion contrast, on the wrong-answer path only, where it
					teaches at the moment of maximum attention ("Cm7 has E♭, C7 has
					E."). An identification miss has a picked symbol to contrast
					against; a see-play miss does not, so RevealInsight falls back to
					the quality's own mnemonic there. Never rendered on a hit.
				-->
				<RevealInsight correctSymbol={symbol} givenSymbol={identifying ? picked : undefined} />
			{/if}
		</div>
	{/if}

	{#if hintVisible}
		<div class="mt-6">
			<HintLadder {symbol} layers={[...HINT_LAYERS]} onReveal={mode === 'see-play' ? onHintReveal : undefined} />
		</div>
	{/if}

	{#if answered && !advances}
		<div class="mt-4">
			<Button type="button" variant="primary" onclick={handleNext}>
				{t('drills.button.next')}
			</Button>
		</div>
	{/if}
</div>

<style>
	.stamp {
		animation: stamp-in 240ms ease-out;
	}
</style>
