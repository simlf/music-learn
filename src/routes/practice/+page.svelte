<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import {
		advanceHybridQueue,
		isHybridSessionComplete,
		RETRY_MIN_GAP,
		RETRY_MAX_GAP,
		type HybridQueueItem,
		type CardedQueueItem
	} from '$lib/practice/practiceQueue';
	import { composeDailyRound } from '$lib/practice/dailyRound';
	import {
		leadWithPhrase,
		markPhrasePlayed,
		isPhraseItem,
		phraseRating,
		type PhraseLead
	} from '$lib/practice/phraseRound';
	import { nameItVariantFor } from '$lib/drills/generateQuestion';
	import { getLevelState } from '$lib/practice/levelState';
	import {
		DAILY_TARGET,
		answeredToday,
		isYesterday,
		markDoneToday,
		previousSummary,
		recordDailyAnswer,
		remainingDailyTarget,
		type DaySummary
	} from '$lib/practice/dailySession';
	import { localDateString } from '$lib/api/progress';
	import { localStreak, readPracticeDays, recordPracticeDay } from '$lib/practice/practiceDays';
	import { pickStreakLine } from '$lib/copy/streak';
	import { chordText } from '$lib/theory/chord';
	import { getAllCards, recordGrade, type CardRecord, type Mode } from '$lib/srs/deck';
	import { Rating, newCard } from '$lib/srs/scheduler';
	import { factById } from '$lib/srs/facts';
	import { consumeDrillSeeds, consumeLessonSeeds, setDrillSeeds } from '$lib/practice/drillSeeds';
	import {
		consumeSongPlaythrough,
		buildPlaythroughItems,
		type SongPlaythroughSeed
	} from '$lib/practice/songPlaythrough';
	import { readSongFilter } from '$lib/practice/songFilterPref';
	import { buildProvenanceIndex } from '$lib/practice/songProvenance';
	import { recordPracticeAnswer } from '$lib/practice/answerTelemetry';
	import { loadDueWithIntroduction, applySongFilter } from '$lib/practice/reviewLoad';
	import { createGradeGuard } from '$lib/practice/reviewGuard.svelte';
	import { elapsedSinceQuestionStart, startQuestionClock } from '$lib/practice/questionClock';
	import { t } from '$lib/i18n/locale.svelte';
	import Button from '$lib/components/Button.svelte';
	import PracticeChordDrill from '$lib/components/PracticeChordDrill.svelte';
	import PracticeIntervalDrill from '$lib/components/PracticeIntervalDrill.svelte';
	import BuildSession from '$lib/components/BuildSession.svelte';
	import ShellVoicingDrill from '$lib/components/ShellVoicingDrill.svelte';
	import ProgressionDrill from '$lib/components/ProgressionDrill.svelte';
	import InversionDrill from '$lib/components/InversionDrill.svelte';
	import ChordScaleDrill from '$lib/components/ChordScaleDrill.svelte';
	import PracticeDegreeDrill from '$lib/components/PracticeDegreeDrill.svelte';
	import ScaleKeyboardDrill from '$lib/components/ScaleKeyboardDrill.svelte';
	import { MAJOR_SCALE_ROOTS, majorScaleNotes } from '$lib/theory/scale';
	import PlacementChoice from '$lib/components/PlacementChoice.svelte';
	import TuneChart from '$lib/components/TuneChart.svelte';
	import { inkForBars, type BarInk } from '$lib/practice/ink';
	import type { BandHandle } from '$lib/audio/audio';
	import type { BandSchedule } from '$lib/practice/band';
	import { songSchedule, startPass, stopPass, tuneTempo, type PassTag } from '$lib/practice/bandPass';
	import { joinSetFromDeck } from '$lib/practice/joinSet';
	import { prefersReducedMotion } from '$lib/ui/motion';
	import { songBars, type Bar } from '$lib/practice/songBars';
	import { listSongs, type Song } from '$lib/practice/songs';
	import { tuneColour } from '$lib/ui/tuneColour';
	import { openLookup } from '$lib/ui/lookupSheet.svelte';
	import ChallengeCards from '$lib/components/ChallengeCards.svelte';
	import SprintChallenge from '$lib/components/SprintChallenge.svelte';
	import EarDuelChallenge from '$lib/components/EarDuelChallenge.svelte';
	import KeyClimbChallenge from '$lib/components/KeyClimbChallenge.svelte';
	import {
		challengeOrder,
		challengePool,
		keyClimbQuality,
		type ChallengeId
	} from '$lib/practice/challenges';

	/**
	 * Phase 27 Plan 04+05: the thin `/practice` host. Owns ONLY reactive
	 * session glue (load/compose, page-state, family cue, grade-commit,
	 * advance) and delegates every question surface to PracticeChordDrill/
	 * PracticeIntervalDrill/BuildSession (the three FSRS-carded families,
	 * 27-01/27-03) and ShellVoicingDrill/ProgressionDrill (the two synthetic,
	 * non-persisted families, woven in by Plan 05 via their 27-02 embed
	 * seams). The daily round is never a mode-picker grid (PRAC-01) - a single
	 * "Start practice" action, populated by the hybrid FSRS+synthetic queue
	 * composed via practiceQueue.ts. The challenge cards below it
	 * (ml-practice-game) are not a way into that round: they are a separate,
	 * ungraded game layer that never touches the queue or the deck.
	 */

	type PageState =
		| 'loading'
		| 'placement'
		| 'pre-start'
		| 'empty-no-deck'
		| 'empty-none-due'
		| 'empty-filtered'
		| 'empty-playthrough'
		| 'reviewing'
		| 'complete'
		| 'error';

	let pageState = $state<PageState>('loading');
	let queue = $state<HybridQueueItem[]>([]);

	/**
	 * PLAY-01/02 (Phase 40): a song play-through, one-shot from
	 * `songPlaythrough.ts`. `isPlaythrough` gates the pre-start/reviewing/
	 * complete copy over to the song's own register instead of the daily
	 * one; `playthroughSongName` names it; `playthroughSkipped` is the
	 * PLAY-03 visible count of chords the run could not resolve to a
	 * catalog fact. A play-through never touches the FSRS pool at all (see
	 * loadPlaythrough below) - proposal 3's fix generalized: rather than
	 * widening the round's question budget per seed the way drill-seeds do,
	 * this removes the budget entirely, since the run's own length already
	 * IS the bound PLAY-02 asks for ("no pool questions diluting the run").
	 */
	let isPlaythrough = $state(false);
	let playthroughSongName = $state('');
	let playthroughSkipped = $state(0);

	/**
	 * B1, the bounded daily session.
	 *
	 * `roundTarget` is the round's hard ceiling in QUESTIONS: whatever the day
	 * still owes against DAILY_TARGET. It is a question budget, not an item
	 * count, which is what stops the round growing - a re-asked miss spends a
	 * slot rather than extending the round, so the round can never run longer
	 * than the number the user agreed to on the pre-start card.
	 *
	 * `roundSize` is how many distinct items the round drew (at most
	 * `roundTarget`), and `waiting` is what it deliberately left behind - shown
	 * on the pre-start card rather than hidden.
	 *
	 * `extraRound` marks a round opted into PAST the day's target: bounded at
	 * DAILY_TARGET of its own rather than uncapped. `answeredEarlier` is what
	 * the day had already banked before this round, so a resumed day says
	 * "5 of 12 done" instead of pretending the day starts over.
	 *
	 * `seededCount` is how many of `roundSize` the user explicitly REQUESTED
	 * (seeds bypass the daily cut and widen `roundTarget`). The register needs
	 * it to stay arithmetically honest on a partly-spent day: without it,
	 * "5 of 12 done today · 9 to go" reads as a 14-question day against a
	 * 12-question target.
	 */
	let roundTarget = $state(0);
	/** The phrase leading this round (null when none), and the phrase questions missed so far: a right answer after a miss grades Hard, not Good. */
	let phraseLead: PhraseLead | null = null;
	let missedPhraseIds = new Set<string>();
	/**
	 * The chart the round-done screen shows: the tune the phrase came from, with
	 * the ink it had when the round loaded (`chartInkBefore`) and after the
	 * last answer (`endInk`). A bar in `endInked` was pencil before and is ink
	 * now. Null when no phrase led the round.
	 */
	let chartSong = $state<Song | null>(null);
	let chartBars = $state<Bar[]>([]);
	let chartInkBefore = $state<BarInk[]>([]);
	let endInk = $state<BarInk[]>([]);
	let endInked = $state<Set<number>>(new Set());
	/**
	 * The phrase's bars, [start, end), for the band pass and the sit-in offer;
	 * the ink the chart draws right now (`shownInk`, `shownInked`), which the
	 * band moves from the round's start to its end bar by bar; the bar the band
	 * is on; and the pass's own line ('' when it has nothing to say).
	 */
	let chartRange = $state<{ start: number; end: number } | null>(null);
	let shownInk = $state<BarInk[]>([]);
	let shownInked = $state<Set<number>>(new Set());
	let litBar = $state<number | null>(null);
	let bandLine = $state('');
	let joinedSet = $state(false);
	/** The band pass is running: the chart is still being drawn bar by bar, so its final tally is not told yet. */
	let passing = $state(false);
	let passHandle: BandHandle | null = null;
	let passSchedule: BandSchedule | null = null;
	let roundSize = $state(0);
	let seededCount = $state(0);
	let waiting = $state(0);
	let extraRound = $state(false);
	let answeredEarlier = $state(0);

	/**
	 * B2, the closable end card. `dayDone` is what the card is allowed to
	 * claim: it is set from the PERSISTED day ledger at round end (target met,
	 * or the due queue genuinely ran dry), never inferred from the in-memory
	 * register, so the card never says "done for today" on a device whose
	 * ledger did not record it. `bankedToday` is the ledger's own count, used
	 * by the degraded line. `endStreakLine` is optional by design: the streak is
	 * owned elsewhere (the device's practice-day set) and a zero renders nothing
	 * at all, exactly as StreakBadge self-hides rather than showing a
	 * discouraging count.
	 */
	let dayDone = $state(false);
	let bankedToday = $state(0);
	let endStreakLine = $state<string | null>(null);

	/**
	 * B5, the re-entry cue. The Practice hub showed nothing at all about the
	 * last session; the only history lived two taps deep in Progress, which is
	 * the wrong place for it - the moment that matters is the moment the user is
	 * deciding whether to start. `lastSession` is the most recent PREVIOUS
	 * practice day's ledger, and `returningItems` is the part of it that is
	 * actually in the round about to be played, so the line makes a promise the
	 * session then keeps.
	 */
	let lastSession = $state<DaySummary | undefined>(undefined);

	/**
	 * The challenges (ml-practice-game, practice/challenges.ts): a game layer
	 * BESIDE the daily round, never inside it. A challenge writes no FSRS grade
	 * and no answer telemetry, so it can be played as often as wanted without
	 * moving a single card. `activeChallenge` takes over the page while one
	 * runs and the daily round's own state waits untouched underneath it;
	 * `challengeRun` remounts the challenge for "Play again".
	 */
	let activeChallenge = $state<ChallengeId | null>(null);
	let challengeRun = $state(0);
	let challengeSymbols = $state<string[]>([]);
	const today = localDateString();
	let order = $state<ChallengeId[]>(challengeOrder(today));
	let climbQuality = $state(keyClimbQuality(today, getLevelState()));

	/** The page states the challenge cards show under: anywhere a round is not being answered. */
	const showChallenges = $derived(
		activeChallenge === null &&
			!isPlaythrough &&
			(pageState === 'pre-start' ||
				pageState === 'complete' ||
				pageState === 'empty-no-deck' ||
				pageState === 'empty-none-due' ||
				pageState === 'empty-filtered')
	);

	function playChallenge(id: ChallengeId): void {
		challengeSymbols = challengePool(getLevelState());
		challengeRun += 1;
		activeChallenge = id;
	}

	function leaveChallenge(): void {
		activeChallenge = null;
	}

	/** Refreshes what the challenges draw from, after load() (whose introduction pass can open a tier). */
	function refreshChallenges(): void {
		const level = getLevelState();
		order = challengeOrder(today);
		climbQuality = keyClimbQuality(today, level);
	}
	let returningItems = $state<string[]>([]);

	/** At most this many of yesterday's misses are named, so the cue stays one line. */
	const MAX_RETURNING_NAMED = 3;

	/**
	 * B1: the host opts into practiceQueue's DELAYED in-session retry. A tail
	 * re-enqueue parks a missed item behind every remaining question, which a
	 * question-capped round may never reach; a 2-to-4 question gap re-asks it
	 * while the correction still means something, and cannot grow the round.
	 */
	const RETRY_OPTIONS = { retryMinGap: RETRY_MIN_GAP, retryMaxGap: RETRY_MAX_GAP };

	// Session-glue state (mirrors drills' score-register model, D- reused verbatim).
	let score = $state({ correct: 0, streak: 0 });
	let asked = $state(0);
	let bestStreak = $state(0);
	let missed = $state<string[]>([]);
	/**
	 * Bumped on every advance (mirrors RecallSession's cardEpoch, T-27-04
	 * regression precedent): the `{#key}` block below keys on
	 * `${currentItem.id}|${cardEpoch}`, not `currentItem.id` alone, so an
	 * Again-graded item re-enqueued as the SOLE queue item (same id, same
	 * object) still force-remounts a fresh drill component instead of
	 * leaving a stale, already-answered instance on screen forever.
	 */
	let cardEpoch = $state(0);

	/** MD-02 (mirrored from RecallSession): how many real due cards the song filter is hiding. */
	let filteredHiddenCount = $state(0);

	/**
	 * Phase 28 Plan 05 (LEARN-02): the additive "Scale practice" disclosure.
	 * Its own tonic/expanded state never touches `pageState`, the hybrid
	 * queue, or the FSRS grade/advance handlers above - it renders a
	 * completely separate, collapsed-by-default surface reached from the
	 * Practice hub (REG-01: Phase 27's interleaved session stays unchanged).
	 */
	let scaleExpanded = $state(false);
	let scaleTonic = $state('C');
	const scaleNotes = $derived(majorScaleNotes(scaleTonic));

	/**
	 * Quick task 260720-v9u: /practice reads the shared global "From my songs"
	 * preference once at init - no toggle renders on this page (PRAC-04, the
	 * control lives on /songs).
	 */
	const songFilterOn = readSongFilter();
	const provenanceIndex = buildProvenanceIndex();

	/**
	 * Y1 consolidation: the song filter and the daily intro-budget/due-backlog
	 * gate both used to be a byte-faithful inline copy of RecallSession's own
	 * versions (documented here as such, and in RecallSession as "DUPLICATED
	 * POLICY, ON PURPOSE FOR NOW" - the two-copies-in-sync-by-hand problem a
	 * kill-list audit flagged). Both now live in `$lib/practice/reviewLoad`:
	 * `applySongFilter` (imported above) and `loadDueWithIntroduction`, called
	 * from `load()` below - this is also the single remaining call site of
	 * `introduceNewCards` in the app (RecallSession no longer introduces cards
	 * at all; see its own load()).
	 */

	/**
	 * How many questions the round's budget reserves per seeded item. A seed
	 * is one question plus room for its own delayed retry, so a missed
	 * requested chord is re-asked inside the round it was requested for
	 * rather than swept into `waiting` - on a fully spent day the composed
	 * budget is zero, so without the reserve the round would end on the miss.
	 * The composed half's bound is untouched: the reserve only ever pays for
	 * re-asking an item already in the queue, never for drawing a new card.
	 */
	const SEED_QUESTION_BUDGET = 2;

	/**
	 * REG-01 seed handoff: consumes both one-shot channels and builds
	 * prioritized play-it CardedQueueItems, mirroring the old /drills page's
	 * seed-consumption semantics (30-CONTEXT "Preserve the drill-seed
	 * handoff"). Both channels are drained via consumeDrillSeeds/
	 * consumeLessonSeeds, and BOTH are honoured: draining a one-shot channel
	 * and then discarding what it held destroys a chord the user explicitly
	 * asked for, which is exactly the failure this handoff exists to prevent.
	 * A lesson handoff still leads (it is the more recent, more specific
	 * intent), the weak-list handoff follows, and a symbol present in both
	 * channels is kept once - deduped by factId, since the two channels can
	 * spell the same fact from different surfaces. A symbol that does not
	 * resolve to a supported chord-formula fact (factById) is skipped
	 * (T-30-02-01: a tampered/malformed seed can never inject an unrenderable
	 * question).
	 */
	async function buildSeededItems(): Promise<CardedQueueItem[]> {
		const lessonSeedSymbols = consumeLessonSeeds();
		const drillSeedSymbols = consumeDrillSeeds();
		const seedSymbols = [...lessonSeedSymbols, ...drillSeedSymbols];
		if (seedSymbols.length === 0) return [];

		const existingCards = await getAllCards();
		const cardsByKey = new Map<string, CardRecord>();
		for (const card of existingCards) {
			cardsByKey.set(`${card.factId}:${card.mode}`, card);
		}

		/**
		 * A seed arrives from a surface that has ALREADY shown the answer:
		 * Lookup has just spelled the chord out, the end card has just
		 * revealed the miss, Progress has just named the weak symbol. Asking
		 * "which of these four names is it?" a second later tests nothing.
		 * The honest question is the one the seed was requested for - see the
		 * symbol, put your hands on it - so the handoff seeds the see-play
		 * card (family 'play-it', keyboard + one Check) rather than formula.
		 */
		const mode: Mode = 'see-play';
		const now = new Date();
		const items: CardedQueueItem[] = [];
		const seenFactIds = new Set<string>();
		for (const symbol of seedSymbols) {
			const factId = `chord-formula:${symbol}`;
			const fact = factById(factId);
			if (fact === undefined || fact.factKind !== 'chord-formula') continue;
			if (seenFactIds.has(factId)) continue;
			seenFactIds.add(factId);

			const card: CardRecord =
				cardsByKey.get(`${factId}:${mode}`) ??
				({
					...newCard(now),
					factId,
					factKind: 'chord-formula',
					mode,
					lastRating: null,
					masteryDayCount: 0
				} satisfies CardRecord);

			items.push({
				id: `fsrs:${factId}:${mode}`,
				family: 'play-it',
				factId,
				mode,
				factKind: 'chord-formula',
				symbol,
				short: undefined,
				card
			});
		}
		return items;
	}

	/**
	 * PLAY-01/02: a song play-through bypasses the FSRS pool entirely - no
	 * due-loading, no composePracticeQueue, no sliceRound - so the daily
	 * target can never dilute or cut a run the user explicitly started.
	 * `roundTarget = Infinity` means `maybeFinishRound`'s `asked < roundTarget`
	 * check can never end the round early; the round ends only when the
	 * queue itself is empty (isHybridSessionComplete), which happens exactly
	 * once every symbol - and every delayed retry a miss produces - has been
	 * asked. PLAY-03: an unresolvable symbol is counted in `skipped` rather
	 * than surfacing a malformed question; a song with nothing resolvable at
	 * all lands on its own empty state instead of a silent no-op.
	 */
	async function loadPlaythrough(playthrough: SongPlaythroughSeed): Promise<void> {
		const existingCards = await getAllCards();
		const cardsByKey = new Map<string, CardRecord>();
		for (const card of existingCards) {
			cardsByKey.set(`${card.factId}:${card.mode}`, card);
		}
		const { items, skipped } = buildPlaythroughItems(playthrough.symbols, cardsByKey);
		playthroughSongName = playthrough.songName;
		playthroughSkipped = skipped;

		if (items.length === 0) {
			pageState = 'empty-playthrough';
			return;
		}

		isPlaythrough = true;
		dayDone = false;
		queue = items;
		roundTarget = Number.POSITIVE_INFINITY;
		roundSize = items.length;
		seededCount = 0;
		waiting = 0;
		extraRound = false;
		answeredEarlier = answeredToday();
		lastSession = undefined;
		returningItems = [];
		asked = 0;
		score = { correct: 0, streak: 0 };
		bestStreak = 0;
		missed = [];
		cardEpoch = 0;
		pageState = 'pre-start';
	}

	/** True when this device has no deck and the user has never said where they start. */
	async function needsPlacement(): Promise<boolean> {
		if (getLevelState().startTier !== undefined) return false;
		const all = await getAllCards();
		return Array.isArray(all) && all.length === 0;
	}

	async function choosePlacement(): Promise<void> {
		await load();
		refreshChallenges();
	}

	async function load(): Promise<void> {
		pageState = 'loading';
		seededCount = 0;
		isPlaythrough = false;
		phraseLead = null;
		try {
			// Before the one-shot seed channels are drained: asking first
			// destroys nothing, whereas load() past this point consumes them.
			if (await needsPlacement()) {
				pageState = 'placement';
				return;
			}
			const playthrough = consumeSongPlaythrough();
			if (playthrough !== null) {
				await loadPlaythrough(playthrough);
				return;
			}

			const seededItems = await buildSeededItems();

			answeredEarlier = answeredToday();
			const baseTarget = extraRound ? DAILY_TARGET : remainingDailyTarget();
			/**
			 * The phrase of the tune on the stand leads the round and counts toward
			 * the day's target. Built BEFORE loadDueWithIntroduction because the
			 * chords it introduces spend the day's introduction budget, which is
			 * what that call reads to decide how much the composed half may add.
			 */
			phraseLead = await leadWithPhrase({ baseTarget });
			missedPhraseIds = new Set();
			const phraseItems: CardedQueueItem[] = phraseLead?.phrase.items ?? [];
			chartSong = null;
			if (phraseLead !== null) {
				const led = phraseLead;
				chartSong = listSongs().find((song) => song.id === led.songId) ?? null;
				if (chartSong !== null) {
					chartBars = songBars(chartSong);
					chartInkBefore = inkForBars(chartBars, await getAllCards());
					shownInk = chartInkBefore;
					shownInked = new Set();
					chartRange = { start: led.phrase.startBar, end: led.phrase.endBar };
					litBar = null;
					bandLine = '';
					joinedSet = false;
				}
			}
			const composedTarget = phraseLead?.composedTarget ?? baseTarget;

			const dueBase = await loadDueWithIntroduction();
			const due = applySongFilter(dueBase, songFilterOn, provenanceIndex);
			if (due.length === 0 && seededItems.length === 0 && phraseItems.length === 0) {
				// MD-02: distinguish "the filter hid everything" from "truly
				// nothing due" - dueBase is only non-empty here when
				// applySongFilter actually restricted the set.
				if (dueBase.length > 0) {
					filteredHiddenCount = dueBase.length;
					pageState = 'empty-filtered';
					return;
				}
				const all = await getAllCards();
				pageState = all.length === 0 ? 'empty-no-deck' : 'empty-none-due';
				return;
			}

			/**
			 * B1: bound the round to what the DAY still owes, not to the whole due
			 * set. composeDailyRound (practice/dailyRound.ts) selects the carded
			 * half, builds the applied candidates, and plans the round
			 * (practiceQueue.planRound): one card per fact, a reserved share of
			 * applied slots, no family hogging the round, and the remainder counted
			 * into `waiting` so the pre-start card can show it. A day whose target is
			 * already spent plans an empty round and lands on the pre-start card's
			 * done branch, where extra practice is an explicit opt-in rather than an
			 * unbounded default.
			 *
			 * Seeds are held OUT of that bound on purpose. A seed is not the
			 * scheduler's suggestion, it is the user asking for one specific chord
			 * ("Drill it" from Lookup, "Fix this one" from the end card, "Drill
			 * these" from Progress) - and the seed channel is one-shot, so an item a
			 * cut dropped was not deferred, it was destroyed: "Keep going" re-runs
			 * load() against an already-drained channel and the chord is simply
			 * gone. The day's budget may bound what the app PROPOSES; it must not
			 * silently discard what the user REQUESTED. So the seeds always lead and
			 * always run, the plan keeps their facts and symbols out of the composed
			 * half, and the round's question budget is widened by
			 * SEED_QUESTION_BUDGET per seed (the seed itself plus its retry slot) so
			 * the bound on the composed half is unchanged.
			 */
			const composed = await composeDailyRound(due, {
				target: composedTarget,
				// Phrase facts are held out of the composed half by factId, as seeds are.
				seededItems: [...seededItems, ...phraseItems],
				songFilterOn,
				provenanceIndex
			});

			if (composed.empty && seededItems.length === 0 && phraseItems.length === 0) {
				// Every due card belonged to a family this surface cannot render
				// - nothing practiceable is due right now. Before W1 this branch
				// could fire while 84 genuinely-due scale-degree cards sat
				// unreachable, so "Nothing due today" was sometimes a lie; those
				// cards now compose into the queue like any other.
				pageState = 'empty-none-due';
				return;
			}

			queue = [...seededItems, ...phraseItems, ...composed.round];
			roundTarget =
				composedTarget + phraseItems.length + seededItems.length * SEED_QUESTION_BUDGET;
			roundSize = queue.length;
			seededCount = seededItems.length;
			waiting = composed.waiting;

			/**
			 * B5: yesterday's line, and specifically which of yesterday's misses
			 * the user is about to meet again. Intersecting with the ROUND (not
			 * the whole due set) keeps the claim true: an item held back in
			 * `waiting` is not coming back in this session.
			 */
			lastSession = previousSummary();
			const roundLabels = new Set(queue.map(missedLabelFor));
			returningItems =
				lastSession === undefined
					? []
					: lastSession.missed
							.filter((label) => roundLabels.has(label))
							.slice(0, MAX_RETURNING_NAMED);

			asked = 0;
			score = { correct: 0, streak: 0 };
			bestStreak = 0;
			missed = [];
			cardEpoch = 0;
			pageState = 'pre-start';
		} catch {
			pageState = 'error';
		}
	}

	/**
	 * Today's button arrives with ?go=1 (the phrase-led round of the day) or
	 * ?go=extra (a round past a spent day): the question is already on the
	 * button's promise, so the round starts without the pre-start card.
	 */
	async function startFromToday(go: string | null): Promise<void> {
		if (go === null) return;
		if (go === 'extra') {
			await keepGoing();
			return;
		}
		if (pageState === 'pre-start' && roundSize > 0 && !isPlaythrough) startSession();
	}

	onMount(() => {
		const go = new URLSearchParams(window.location.search).get('go');
		void load()
			.then(refreshChallenges)
			.then(() => startFromToday(go));
	});

	const currentItem = $derived(queue[0]);

	/**
	 * Questions left in THIS round. Previously this was the live queue's
	 * length, because the round had no length of its own and a missed item was
	 * re-enqueued to the tail, so the queue could grow while the user worked
	 * and a frozen "N of N" fraction read as a stuck session.
	 *
	 * With the round bounded, this is the smaller of the two real limits: the
	 * unresolved items still in the queue, and the question budget the round
	 * has left. Both only ever fall (the queue never grows, since a delayed
	 * retry re-inserts rather than appends an extra slot; the budget is spent
	 * one question at a time), so the register only ever falls too, and it
	 * reaches zero exactly when the round ends. Items the round did not reach
	 * stay FSRS-due and come back (they are counted in `waiting`), so stopping
	 * at the target loses nothing.
	 */
	const remaining = $derived(Math.max(0, Math.min(queue.length, roundTarget - asked)));

	/**
	 * Per-item telemetry clock (Y1 consolidation: `$lib/practice/questionClock`,
	 * shared with RecallSession's own clock instead of each keeping a separate
	 * `Date.now()` snapshot-then-diff copy): a plain, non-reactive variable -
	 * drives no rendering, only the fire-and-forget durationMs computation at
	 * grade time. Set when the user taps Start and again after every advance.
	 */
	let questionShownAt = startQuestionClock();

	function startSession(): void {
		questionShownAt = startQuestionClock();
		pageState = 'reviewing';
	}

	/**
	 * The explicit opt-in continuation (B1), reached from the pre-start card on
	 * an already-met day and from the end card whenever work is left.
	 * Recomposes from live FSRS state and drops straight into a fresh round.
	 *
	 * Whether that round is "extra" is decided from the ledger, not latched: a
	 * day that still owes questions continues on its own budget, and only a
	 * fully spent day starts a fresh bounded DAILY_TARGET. So extra practice is
	 * always offered and always bounded, and never implied to be owed.
	 */
	async function keepGoing(): Promise<void> {
		extraRound = remainingDailyTarget() === 0;
		await load();
		if (pageState === 'pre-start' && roundSize > 0) {
			questionShownAt = startQuestionClock();
			pageState = 'reviewing';
		}
	}

	/**
	 * B5's two optional pre-start lines. The score line is suppressed when the
	 * last session scored nothing: this is a re-entry cue, not a report card,
	 * and a zero carries no cue value while still stinging (same reasoning as
	 * StreakBadge self-hiding at zero). "Yesterday" is only used when the last
	 * session literally was yesterday; otherwise the wording drops the claim
	 * rather than lying about the calendar.
	 */
	const lastSessionLine = $derived.by((): string | null => {
		const previous = lastSession;
		if (previous === undefined || previous.correct === 0) return null;
		const key = isYesterday(previous.date) ? 'practice.pre.yesterday' : 'practice.pre.lastRun';
		return t(key)
			.replace('{N}', String(previous.correct))
			.replace('{B}', String(previous.bestStreak));
	});

	const comingBackLine = $derived.by((): string | null => {
		if (returningItems.length === 0) return null;
		return t('practice.pre.comingBack').replace('{ITEMS}', returningItems.join(', '));
	});

	/**
	 * The pre-start card's register (B1). Three honest shapes:
	 * - the whole due set fits the round: the pre-existing "N cards due today"
	 *   line, unchanged, because it is then exactly true;
	 * - the round is a slice: "12 today · 27 waiting", so the number is
	 *   finishable without the remainder being hidden;
	 * - the day is partly spent: "5 of 12 done today · 7 to go", so a resumed
	 *   day picks up instead of pretending to start over.
	 * A day whose target is already met gets the done line instead.
	 *
	 * Seeds bypass the daily cut, so on a partly-spent day the round can hold
	 * more questions than the day still owes, and answering them can bank more
	 * than DAILY_TARGET on the day - the fraction is clamped to the target so
	 * the line never reads "13 of 12 done today". A fourth clause names that
	 * surplus rather than folding it into "to go": "5 of 12 done today ·
	 * 7 to go · 2 on request" keeps the fraction about the DAY and the
	 * arithmetic true, instead of a "9 to go" that adds up to 14 of 12. When
	 * the day owes nothing and the round IS the seeds, the resume line reads
	 * "12 of 12 done today · 1 to go". Any held-back remainder is named on the
	 * resume line too, exactly as it is on the sliced and done lines - the
	 * register's contract is that the remainder is shown, never hidden.
	 */
	/** PLAY-01/03: the play-through's own pre-start register - the song's name, its drillable count, and any skipped count - never the daily "today/waiting" language, which does not apply to it. */
	const playthroughPreStartLine = $derived.by((): string => {
		const base = t('practice.playthrough.pre')
			.replace('{SONG}', playthroughSongName)
			.replace('{N}', String(roundSize));
		if (playthroughSkipped === 0) return base;
		const skippedLine =
			playthroughSkipped === 1
				? t('practice.playthrough.skippedSingular')
				: t('practice.playthrough.skippedPlural').replace('{N}', String(playthroughSkipped));
		return `${base} · ${skippedLine}`;
	});

	const preStartRegister = $derived.by((): string => {
		const waitingLine = t('practice.pre.waiting').replace('{N}', String(waiting));
		if (roundSize === 0) {
			const done = t('practice.pre.doneToday');
			return waiting > 0 ? `${done} · ${waitingLine}` : done;
		}
		// The resume line only makes sense while a round is still spending the
		// day's own budget; an extra round past the target would otherwise read
		// "12 of 12 done today · 12 to go".
		if (answeredEarlier > 0 && !extraRound) {
			const resume = t('practice.pre.resume')
				.replace('{DONE}', String(Math.min(answeredEarlier, DAILY_TARGET)))
				.replace('{TARGET}', String(DAILY_TARGET));
			const composedPortion = roundSize - seededCount;
			if (seededCount > 0 && composedPortion > 0) {
				const toGo = t('practice.pre.toGo').replace('{N}', String(composedPortion));
				const onRequest = t('practice.pre.onRequest').replace('{N}', String(seededCount));
				const spent = `${resume} · ${toGo} · ${onRequest}`;
				return waiting > 0 ? `${spent} · ${waitingLine}` : spent;
			}
			const toGo = t('practice.pre.toGo').replace('{N}', String(roundSize));
			return waiting > 0 ? `${resume} · ${toGo} · ${waitingLine}` : `${resume} · ${toGo}`;
		}
		if (waiting > 0) {
			return `${t('practice.pre.today').replace('{N}', String(roundSize))} · ${waitingLine}`;
		}
		return roundSize === 1
			? t('practice.pre.dueSingular')
			: t('practice.pre.duePlural').replace('{N}', String(roundSize));
	});

	/**
	 * Family-cue chip label (27-UI-SPEC "Family Cue Between Questions") -
	 * always populated, never accent-colored. `$derived.by` (not a plain
	 * const) so a live locale flip re-renders it, mirroring RecallSession's
	 * MODE_LABELS convention.
	 */
	const CUE_LABELS = $derived.by(
		(): Record<HybridQueueItem['family'], string> => ({
			'name-it': t('practice.cue.nameIt'),
			'play-it': t('practice.cue.playIt'),
			'ear-it': t('practice.cue.hearIt'),
			'build-it': t('practice.cue.buildIt'),
			voicing: t('practice.cue.voicing'),
			interval: t('practice.cue.interval'),
			degree: t('practice.cue.degree'),
			progression: t('practice.cue.progression'),
			inversion: t('practice.cue.inversion'),
			'chord-scale': t('practice.cue.chordScale')
		})
	);

	/** The item's own display label for the end-card's missed-item chips - every family carries one. */
	function missedLabelFor(item: HybridQueueItem): string {
		if (item.family === 'interval') return item.short ?? '';
		// A degree item has no chord symbol, so without this branch it labelled
		// itself '' and every missed degree collapsed into one blank chip.
		// "E♭ 5" reads as the question it was; it never resolves through
		// factById('chord-formula:...'), so it stays inert text rather than
		// becoming a re-drill action that could seed an empty round (see
		// seedableMisses).
		if (item.family === 'degree') return `${item.tonic ?? ''} ${item.degree ?? ''}`.trim();
		if (item.family === 'progression') return `${item.templateId} ${item.key}`;
		return item.symbol ?? '';
	}

	function finishItem(item: HybridQueueItem, correct: boolean): void {
		const label = missedLabelFor(item);
		if (correct) {
			score = { correct: score.correct + 1, streak: score.streak + 1 };
			bestStreak = Math.max(bestStreak, score.streak);
		} else {
			score = { correct: score.correct, streak: 0 };
			if (!missed.includes(label)) missed = [...missed, label];
		}
		asked += 1;
		/**
		 * B1: every graded answer lands in the day's persisted ledger too. The
		 * in-memory register above is destroyed the moment the user navigates
		 * away, which is exactly what made the reward feel gated behind
		 * finishing everything; the ledger is what lets a half-finished day
		 * resume honestly and what the end card reads to say "done for today".
		 * FSRS is untouched by it (dailySession never reads or writes a card).
		 */
		recordDailyAnswer({ correct, label: correct ? undefined : label });
		/**
		 * T13 item 5: the day's STREAK entry, recorded here for every family.
		 *
		 * The practice-day set used to be written only inside api/progress.ts's
		 * recordAnswer, which every carded answer reaches via answerTelemetry -
		 * but the three synthetic families (voicing, progression, inversion)
		 * deliberately post no server telemetry, because /answers accuracy means
		 * chord-IDENTIFICATION accuracy and a voicing attempt measures a different
		 * skill on the same symbol. So a round made only of synthetic items was
		 * real practice that the local streak never saw. Rare (synthetics are
		 * gated on at least one due chord card) but a genuine hole in the streak.
		 *
		 * `finishItem` is the one choke point every graded answer of every family
		 * passes through, which is exactly why the day belongs here rather than at
		 * each drill's call site. recordPracticeDay is idempotent per day, so the
		 * carded families now record it twice a day at most - once here, once via
		 * telemetry - and the second call is one localStorage read. The streak
		 * itself is still owned by practiceDays.ts; this only reports the day.
		 */
		recordPracticeDay(localDateString());
	}

	/**
	 * B1: the round ends when the queue is resolved, or when the day's question
	 * budget runs out, whichever comes first. Both conditions matter. The
	 * budget is the bound: it caps a 39-item due set at a finishable round and
	 * guarantees the round cannot grow past what the pre-start card promised.
	 * The empty queue is what lets a small due set (4 items on a quiet day)
	 * finish without burning the rest of the budget, AND what keeps a missed
	 * item's delayed retry inside the round instead of ending on the miss.
	 */
	function maybeFinishRound(): void {
		if (!isHybridSessionComplete(queue) && asked < roundTarget) return;

		/**
		 * A play-through has no daily-target concept to satisfy or claim: it
		 * reports its own song's score line instead (see the end card's
		 * isPlaythrough branch), never "today's practice is done" - the
		 * user's real FSRS backlog is untouched by it either way, so claiming
		 * the day done here would be a lie in exactly the direction PLAY-02
		 * exists to prevent (the run itself never gets diluted by the daily
		 * target, so the daily target should not get to claim credit for it).
		 */
		if (isPlaythrough) {
			bankedToday = answeredToday();
			refreshEndStreak();
			pageState = 'complete';
			return;
		}

		/**
		 * B2: what is left over is everything the round never drew PLUS
		 * anything it drew but did not resolve (a late miss whose delayed retry
		 * fell outside the budget). Both are still FSRS-due, so both belong in
		 * the number the card shows.
		 */
		void refreshEndChart();
		waiting = waiting + queue.length;
		bankedToday = answeredToday();
		dayDone = bankedToday >= DAILY_TARGET || waiting === 0;
		if (dayDone) markDoneToday();
		refreshEndStreak();
		pageState = 'complete';
	}

	/**
	 * Reads the deck once the round's last grade is stored and marks the bars
	 * that turned from pencil to ink. A chord answered after Show me graded
	 * Again, so its bar is still pencil here, which is what the screen says.
	 */
	async function refreshEndChart(): Promise<void> {
		if (chartSong === null) return;
		passing = !prefersReducedMotion();
		let cards: CardRecord[] = [];
		try {
			cards = await getAllCards();
			const after = inkForBars(chartBars, cards);
			endInk = after;
			endInked = new Set(
				after.flatMap((state, index) =>
					state === 'ink' && chartInkBefore[index] !== 'ink' ? [index] : []
				)
			);
		} catch {
			endInk = chartInkBefore;
			endInked = new Set();
		}
		void playEndPass(cards);
	}

	/**
	 * The round's end: the band counts in and plays the phrase once. The chart
	 * starts as it stood and each new bar goes into ink as the band reaches
	 * it, the count rising with it; bars outside the phrase that the same
	 * chords inked go in when the pass ends. With sound off the same cues come
	 * from a timer, so the bars still go in on the beat; with reduced motion
	 * the chart shows its final ink at once.
	 */
	async function playEndPass(cards: readonly CardRecord[]): Promise<void> {
		if (chartSong === null || chartRange === null) return;
		const song = chartSong;
		const { start, end } = chartRange;
		const final = endInk;
		const fresh = endInked;
		const settle = (): void => {
			shownInk = final;
			shownInked = fresh;
			litBar = null;
			passing = false;
		};
		void joinSetFromDeck().then((joined) => {
			joinedSet = joined.joined.includes(song.id);
		});
		if (prefersReducedMotion()) settle();
		try {
			const schedule = songSchedule(song, cards, start, end);
			passSchedule = schedule;
			stopPass();
			passHandle = await startPass({
				schedule,
				bpm: tuneTempo(song),
				onTag: (tag: PassTag) => onPassTag(tag, start, fresh),
				onEnd: () => {
					passHandle = null;
					bandLine = '';
					settle();
				}
			});
		} catch {
			// No band, no sweep: the chart still shows the round's ink.
			settle();
		}
	}

	function onPassTag(tag: PassTag, start: number, fresh: ReadonlySet<number>): void {
		if (tag.kind === 'count') {
			bandLine = t('band.count').replace(
				'{COUNT}',
				Array.from({ length: tag.n }, (_, k) => k + 1).join(' ')
			);
			return;
		}
		if (tag.kind !== 'bar') return;
		const played = passSchedule?.bars
			.find((bar) => bar.bar === tag.bar)
			?.chords.every((chord) => chord.played);
		bandLine = t(played === false ? 'band.laysOut' : 'band.plays').replace('{N}', String(tag.bar + 1));
		if (prefersReducedMotion()) return;
		litBar = tag.bar;
		const reached = new Set([...fresh].filter((index) => index >= start && index <= tag.bar));
		shownInked = reached;
		shownInk = chartInkBefore.map((state, index) => (reached.has(index) ? 'ink' : state));
	}

	function stopEndPass(): void {
		stopPass();
		passHandle = null;
		bandLine = '';
		litBar = null;
		passing = false;
		shownInk = endInk.length > 0 ? endInk : chartInkBefore;
		shownInked = endInked;
	}

	onDestroy(stopPass);

	$effect(() => {
		if (pageState === 'complete') return;
		if (passing || passHandle !== null) stopEndPass();
		else stopPass();
	});

	const shownInkCount = $derived(shownInk.filter((state) => state === 'ink').length);
	const sitInHref = $derived.by((): string | null => {
		if (chartSong === null || chartRange === null) return null;
		const range = endInk.slice(chartRange.start, chartRange.end);
		if (!range.includes('ink')) return null;
		return `/sit-in?song=${encodeURIComponent(chartSong.id)}&from=${chartRange.start}&to=${chartRange.end}`;
	});

	/**
	 * B2's streak line. This host does not own the streak and must not invent
	 * one from its own day ledger, so it reads the practice-day set that owns it
	 * (practiceDays.localStreak) rather than deriving a second number: local,
	 * synchronous, no token and no tailnet, which is what makes the line show up
	 * on the phone where practice actually happens. A zero streak renders
	 * nothing at all, exactly as StreakBadge self-hides rather than showing a
	 * discouraging count, and the copy comes from the existing non-scolding
	 * rotation pool rather than new strings.
	 */
	function refreshEndStreak(): void {
		const streak = localStreak(localDateString());
		endStreakLine =
			streak >= 1 ? pickStreakLine('activePracticedToday').replace('{N}', String(streak)) : null;
	}

	/**
	 * In-flight guard for completeCarded (CR-02, adversarial-review fix; Y1
	 * consolidation: `$lib/practice/reviewGuard`, shared with RecallSession's
	 * own guard for the identical hazard) - a double-tap on Next before the
	 * first recordGrade await resolves must never double-commit the FSRS
	 * grade, double-count the score register (finishItem), or double-advance
	 * the queue.
	 */
	const gradeGuard = createGradeGuard();

	/**
	 * The families completeCarded actually grades. WR-01: an ALLOWLIST, not a
	 * denylist of the synthetic families - build-it is also a CardedFamily and
	 * commits its own FSRS grade internally (see completeBuild's comment), so a
	 * denylist here would silently double-commit if routing ever misdirected a
	 * build-it item into this handler. T13 adds play-it and ear-it: both are
	 * ordinary carded chord items whose grade this host commits, exactly as it
	 * already did when the same cards were mislabeled 'name-it'.
	 *
	 * A type predicate rather than an array `.includes` so the narrowing to
	 * CardedQueueItem (and therefore `item.card`) survives the check.
	 *
	 * W1 adds 'degree': an ordinary carded item whose FSRS grade this host
	 * commits, exactly like interval. PracticeDegreeDrill never touches the deck
	 * itself, so it must be on this allowlist or its grade would never persist.
	 */
	function isHostGraded(item: HybridQueueItem): item is CardedQueueItem {
		return (
			item.family === 'name-it' ||
			item.family === 'play-it' ||
			item.family === 'ear-it' ||
			item.family === 'interval' ||
			item.family === 'degree'
		);
	}

	/**
	 * The telemetry (item, kind) pair for a host-graded item. Verified against
	 * AnswerEvent's `kind: 'chord' | 'scale' | 'interval'` union in
	 * api/progress.ts - no new kind is introduced here. A degree item reports
	 * `{ item: '{tonic} major', kind: 'scale' }`, byte-identical to
	 * RecallSession's own telemetryDescriptor for the same fact kind, so the two
	 * surfaces cannot disagree about what a scale answer is on the server.
	 */
	function telemetryFor(item: CardedQueueItem): { item: string; kind: 'chord' | 'interval' | 'scale' } {
		if (item.family === 'interval') return { item: item.short ?? '', kind: 'interval' };
		if (item.family === 'degree') return { item: `${item.tonic ?? ''} major`, kind: 'scale' };
		return { item: item.symbol ?? '', kind: 'chord' };
	}

	/** Grades + advances a carded (name-it/play-it/ear-it/interval/degree) item: FSRS commit via deck.recordGrade (PRAC-03/REG-01/T-27-04-01). */
	async function completeCarded(correct: boolean, hinted = false): Promise<void> {
		const item = currentItem;
		if (item === undefined || !isHostGraded(item)) {
			return;
		}
		await gradeGuard.run(async () => {
			const phraseQuestion = isPhraseItem(item);
			const ungated = phraseQuestion
				? phraseRating({ correct, missedBefore: missedPhraseIds.has(item.id) })
				: correct
					? Rating.Good
					: Rating.Again;
			// A right answer after Show me or the hint ladder's keyboard or spelling rung is
			// Hard, never Good: only Good counts toward a chord's mastery days, so its tune
			// bar stays pencil.
			const rating = correct && hinted && ungated === Rating.Good ? Rating.Hard : ungated;
			if (phraseQuestion && !correct) missedPhraseIds.add(item.id);
			const durationMs = elapsedSinceQuestionStart(questionShownAt);
			// CR-01: capture the CardRecord recordGrade actually persisted and
			// re-enqueue THAT (not the stale pre-grade snapshot still held by
			// `item`/`queue[0]`), so a re-enqueued Again item is graded from its
			// current FSRS state on its next pass - mirrors RecallSession's own
			// cardsByKey-refresh-after-grade pattern.
			const updatedCard = await recordGrade(item.card, rating);
			recordPracticeAnswer({ ...telemetryFor(item), correct, durationMs });
			finishItem(item, correct);
			/**
			 * A song play-through can carry the SAME (factId, mode) card at
			 * several positions at once (repeats kept, PLAY-02) - refresh
			 * every queue item sharing that identity, not just the one just
			 * graded. recordGrade computes its FSRS transition off whatever
			 * CardRecord it is handed and Dexie's put() is last-write-wins
			 * keyed on that same identity, so without this a later repeat
			 * would grade from the stale pre-round snapshot every occurrence
			 * started from and silently revert the first repeat's update the
			 * moment it is graded.
			 */
			const refreshedQueue = queue.map((queueItem) =>
				isHostGraded(queueItem) &&
				queueItem.factId === item.factId &&
				queueItem.mode === item.mode
					? { ...queueItem, card: updatedCard }
					: queueItem
			);
			queue = advanceHybridQueue(refreshedQueue, rating, RETRY_OPTIONS);
			// The phrase is played once every one of its questions is resolved
			// (a miss's retry keeps it in the queue), and the next one starts after it.
			if (phraseLead !== null && !queue.some(isPhraseItem)) {
				markPhrasePlayed(phraseLead);
				phraseLead = null;
			}
			questionShownAt = startQuestionClock();
			cardEpoch += 1;
			maybeFinishRound();
		});
	}

	/**
	 * Grades + advances an embedded build-it item. BuildSession's own
	 * onComplete(rating) contract already committed the FSRS grade internally
	 * via its unchanged recordConstructionOutcome (getCard/recordGrade using
	 * the SAME (factId, 'formula-build') identity as this queue item's own
	 * card) - mirroring RecallSession's handleModeCNext precedent exactly.
	 * Calling recordGrade a second time here would double-apply the FSRS
	 * scheduler transition for one review (Rule 1 bug), so this handler only
	 * advances the local queue and records telemetry.
	 */
	function completeBuild(rating: Rating): void {
		const item = currentItem;
		if (item === undefined || item.family !== 'build-it') return;
		const correct = rating !== Rating.Again;
		const durationMs = elapsedSinceQuestionStart(questionShownAt);
		recordPracticeAnswer({
			item: item.symbol ?? '',
			kind: 'chord',
			correct,
			durationMs
		});
		finishItem(item, correct);
		queue = advanceHybridQueue(queue, rating, RETRY_OPTIONS);
		questionShownAt = startQuestionClock();
		cardEpoch += 1;
		maybeFinishRound();
	}

	/**
	 * Grades + advances a synthetic (voicing/progression/inversion) item.
	 * These items carry no FSRS card at all (HYBRID model, non-persisted per
	 * 27-CONTEXT's "no persisted-schema change") - recordGrade must NEVER be
	 * called for them (T-27-05-01, extended to inversions by T-35-06-02).
	 * onComplete only ever fires after a correct play/earn in ShellVoicingDrill,
	 * ProgressionDrill, and InversionDrill alike (a wrong answer retries and
	 * never gates), so "completed" carries no information about whether the
	 * user got it right. This handler used to finish every synthetic item as
	 * CORRECT for exactly that reason, which made three of the six families
	 * free points: the end card's accuracy was dishonest upward by
	 * construction, and the more the round leaned on voicing/progression/
	 * inversion the more meaningless the number became.
	 *
	 * B3: each of those three components now reports `firstTry` - whether the
	 * item was earned with no wrong attempt at all - which is the same standard
	 * the carded families are graded by (PracticeChordDrill's `correct` is its
	 * first pick). The pedagogy is untouched: a wrong play still just retries,
	 * still never gates, and still commits no FSRS grade (these items carry no
	 * card at all, T-27-05-01/T-35-06-02). Only the round's own accuracy,
	 * best-run and missed-item register now tell the truth about them.
	 *
	 * Server telemetry stays deliberately silent for synthetic completions.
	 * /answers accuracy is chord-IDENTIFICATION accuracy, which /progress reads
	 * to pick weak items; a voicing or inversion attempt measures a different
	 * skill on the same symbol, so posting it there would quietly change what
	 * that number means (and REG-01 keeps the existing telemetry contract).
	 */
	function completeSynthetic(firstTry: boolean): void {
		const item = currentItem;
		if (
			item === undefined ||
			(item.family !== 'voicing' &&
				item.family !== 'progression' &&
				item.family !== 'inversion' &&
				item.family !== 'chord-scale')
		)
			return;
		finishItem(item, firstTry);
		queue = advanceHybridQueue(queue, Rating.Good, RETRY_OPTIONS);
		questionShownAt = startQuestionClock();
		cardEpoch += 1;
		maybeFinishRound();
	}

	/**
	 * The end card's own summary lines (B2). Three shapes, and only the first
	 * two ever claim the day is finished:
	 * - the day's target is met and work remains: say so, then offer the rest;
	 * - the day's target is met and nothing remains: say the deck is clear;
	 * - the ledger does not back a "done" claim (storage full or blocked):
	 *   report the round and claim nothing about the day.
	 */
	const endDoneLine = $derived.by((): string => {
		if (dayDone) return t('practice.end.doneToday');
		return t('practice.end.partial')
			.replace('{DONE}', String(bankedToday > 0 ? bankedToday : asked))
			.replace('{N}', String(waiting));
	});

	/**
	 * B4: which missed labels can actually seed a drill. `buildSeededItems`
	 * resolves a seed through factById('chord-formula:{symbol}') and skips
	 * anything that does not resolve, so an interval short ("m3") or a
	 * progression label ("major-ii-V-I C") would seed a round with nothing in
	 * it. Those chips stay inert text; only real chord symbols become actions,
	 * and the CTA counts only what it can genuinely deliver.
	 */
	const seedableMisses = $derived(
		missed.filter((label) => factById(`chord-formula:${label}`) !== undefined)
	);

	/**
	 * Re-enters practice with `symbols` at the front of the queue, through the
	 * SAME one-shot localStorage handoff Lookup's "Drill it" and the Progress
	 * hub's "Drill all N" already use (setDrillSeeds, drained by load() via
	 * buildSeededItems). No new mechanism, and no second code path that could
	 * drift from the one the rest of the app relies on.
	 *
	 * The one difference from those two callers is the navigation: they are on
	 * another route, so they goto('/practice') and the fresh mount consumes the
	 * seeds. Here we are already on /practice, where a same-route goto would not
	 * remount the page and the seeds would sit unconsumed until the next visit.
	 * So this re-runs the load/start path locally, which drains the very same
	 * channel.
	 */
	async function fixMisses(symbols: string[]): Promise<void> {
		if (symbols.length === 0) return;
		setDrillSeeds(symbols);
		await keepGoing();
	}

	const endRemainderLine = $derived.by((): string | null => {
		if (!dayDone) return null;
		if (waiting === 0) return t('practice.end.allClear');
		return waiting === 1
			? t('practice.end.moreReadySingular')
			: t('practice.end.moreReadyPlural').replace('{N}', String(waiting));
	});
</script>

<main class="bg-paper text-ink min-h-screen px-2 py-8 font-sans sm:px-8">
	<h1 class="text-heading mt-2 font-bold">{t('practice.page.title')}</h1>
	<p class="mt-2">
		<a class="text-body underline" href="/homework" data-testid="practice-homework-link">
			{t('homework.practiceLink')}
		</a>
	</p>

	{#if activeChallenge !== null}
		<div class="mt-6" data-testid="practice-challenge">
			<!-- Leaving is always one tap away, mid-run included: a challenge abandoned
				 part-way stores nothing and costs nothing. -->
			<div class="mb-4">
				<Button type="button" variant="ghost" onclick={leaveChallenge}>
					{t('practice.challenge.back')}
				</Button>
			</div>
			{#key challengeRun}
				{#if activeChallenge === 'sprint'}
					<SprintChallenge
						pool={challengeSymbols}
						onAgain={() => playChallenge('sprint')}
					/>
				{:else if activeChallenge === 'ear-duel'}
					<EarDuelChallenge
						pool={challengeSymbols}
						onAgain={() => playChallenge('ear-duel')}
					/>
				{:else}
					<KeyClimbChallenge
						quality={climbQuality}
						onAgain={() => playChallenge('key-climb')}
					/>
				{/if}
			{/key}
		</div>
	{:else if pageState === 'loading'}
		<p class="text-label mt-6" data-testid="practice-loading">
			{t('recall.state.loading')}
		</p>
	{:else if pageState === 'placement'}
		<div class="mt-6">
			<PlacementChoice onChosen={choosePlacement} />
		</div>
	{:else if pageState === 'empty-no-deck'}
		<div class="mt-6" data-testid="practice-empty-no-deck">
			<p class="text-heading font-bold">{t('practice.empty.no-deck.heading')}</p>
			<p class="text-body mt-4">{t('practice.empty.no-deck.body')}</p>
		</div>
	{:else if pageState === 'empty-none-due'}
		<div class="mt-6" data-testid="practice-empty-none-due">
			<p class="text-heading font-bold">{t('recall.empty.none-due.heading')}</p>
			<p class="text-body mt-4">{t('recall.empty.none-due.body')}</p>
		</div>
	{:else if pageState === 'empty-filtered'}
		<div class="mt-6" data-testid="practice-empty-filtered">
			<p class="text-heading font-bold">{t('practice.empty.filtered.heading')}</p>
			<p class="text-body mt-4">
				{filteredHiddenCount === 1
					? t('practice.empty.filtered.body.singular')
					: t('practice.empty.filtered.body.plural').replace('{N}', String(filteredHiddenCount))}
			</p>
		</div>
	{:else if pageState === 'error'}
		<div class="mt-6" data-testid="practice-error">
			<p class="text-body">{t('practice.error.body')}</p>
			<div class="mt-6">
				<Button type="button" variant="ghost" onclick={load}>{t('recall.cta.try-again')}</Button>
			</div>
		</div>
	{:else if pageState === 'empty-playthrough'}
		<div class="mt-6" data-testid="practice-empty-playthrough">
			<p class="text-heading font-bold">{t('practice.empty.playthrough.heading')}</p>
			<p class="text-body mt-4">
				{t('practice.empty.playthrough.body')
					.replace('{SONG}', playthroughSongName)
					.replace('{N}', String(playthroughSkipped))}
			</p>
		</div>
	{:else if pageState === 'pre-start'}
		<div class="border-ink bg-paper-bright mt-6 border p-6" data-testid="practice-pre-start">
			<p class="text-label" data-testid="practice-due-register">
				{isPlaythrough ? playthroughPreStartLine : preStartRegister}
			</p>
			{#if !isPlaythrough}
				{#if readPracticeDays().length === 0}
					<div class="mt-4" data-testid="practice-first-run-gloss">
						<p class="text-body text-muted">{t('practice.gloss.today')}</p>
						{#if waiting > 0}
							<p class="text-body text-muted mt-1">{t('practice.gloss.waiting')}</p>
						{/if}
					</div>
				{/if}
			{/if}

			{#if lastSessionLine || comingBackLine}
				<div class="mt-4" data-testid="practice-last-session">
					{#if lastSessionLine}
						<p class="text-body text-muted">{lastSessionLine}</p>
					{/if}
					{#if comingBackLine}
						<p class="text-body mt-1">{comingBackLine}</p>
					{/if}
				</div>
			{/if}

			<div class="mt-6">
				{#if roundSize > 0}
					<Button type="button" variant="primary" onclick={startSession}>
						{isPlaythrough ? t('practice.playthrough.startCta') : t('practice.cta.start')}
					</Button>
				{:else}
					<Button type="button" variant="primary" onclick={() => void keepGoing()}>
						{t('practice.cta.keepGoing')}
					</Button>
				{/if}
			</div>
		</div>
	{:else if pageState === 'reviewing' && currentItem}
		<p class="text-label mt-6" aria-live="polite" data-testid="practice-register">
			{remaining} {t('practice.register.left')} ·
			{score.correct} {t('drills.score.right')} · {score.streak}
			{t('drills.score.streak')}
		</p>
		{#if isPlaythrough}
			<p class="text-label text-muted mt-1" data-testid="practice-playthrough-label">
				{t('practice.playthrough.reviewingLabel').replace('{SONG}', playthroughSongName)}
			</p>
		{/if}
		<p
			class="text-label text-muted mb-2 mt-4"
			data-testid="question-source-tag"
		>
			{CUE_LABELS[currentItem.family]}
		</p>

		{#key `${currentItem.id}|${cardEpoch}`}
			{#if currentItem.family === 'name-it'}
				<!--
					C5: the formula card's template rotates with its own review count
					(name it from same-root chips, from mixed-root chips, or pick the
					notes of the shown symbol), so a card is never asked the same way
					twice running.
				-->
				<PracticeChordDrill
					symbol={currentItem.symbol ?? ''}
					mode="formula"
					variant={nameItVariantFor(currentItem.card.reps)}
					onComplete={(correct) => completeCarded(correct)}
				/>
			{:else if currentItem.family === 'play-it'}
				<!--
					T13: the three chord modes ask three different questions now. The
					mode is passed as a LITERAL per branch rather than forwarded from
					`currentItem.mode` (which is the deck's 4-value Mode, including
					'formula-build'), so the routing is total by construction and no
					narrowing cast is needed.
				-->
				<PracticeChordDrill
					symbol={currentItem.symbol ?? ''}
					mode="see-play"
					onComplete={(correct, hinted) => completeCarded(correct, hinted)}
				/>
			{:else if currentItem.family === 'ear-it'}
				<PracticeChordDrill
					symbol={currentItem.symbol ?? ''}
					mode="hear-name"
					onComplete={(correct) => completeCarded(correct)}
				/>
			{:else if currentItem.family === 'interval'}
				<PracticeIntervalDrill short={currentItem.short ?? ''} onComplete={(correct) => completeCarded(correct)} />
			{:else if currentItem.family === 'degree'}
				<PracticeDegreeDrill
					tonic={currentItem.tonic ?? ''}
					degree={currentItem.degree ?? 0}
					onComplete={(correct) => completeCarded(correct)}
				/>
			{:else if currentItem.family === 'build-it'}
				<BuildSession
					embedFact={{ kind: 'chord', symbol: currentItem.symbol ?? '' }}
					onComplete={(rating) => completeBuild(rating)}
				/>
			{:else if currentItem.family === 'voicing'}
				<ShellVoicingDrill
					embedSymbol={currentItem.symbol}
					onComplete={(firstTry) => completeSynthetic(firstTry)}
				/>
			{:else if currentItem.family === 'progression'}
				<ProgressionDrill
					embedTemplateId={currentItem.templateId}
					embedKey={currentItem.key}
					onComplete={(firstTry) => completeSynthetic(firstTry)}
				/>
			{:else if currentItem.family === 'inversion'}
				<InversionDrill
					symbol={currentItem.symbol}
					inversionIndex={currentItem.inversionIndex}
					onComplete={(firstTry) => completeSynthetic(firstTry)}
				/>
			{:else if currentItem.family === 'chord-scale'}
				<ChordScaleDrill
					symbol={currentItem.symbol}
					onComplete={(correct) => completeSynthetic(correct)}
				/>
			{/if}
		{/key}
	{:else if pageState === 'complete'}
		<div
			class="border-ink bg-paper-bright stamp mt-8 border px-2 py-6 sm:px-6"
			data-testid="session-end-card"
			style:--color-tune={chartSong !== null && !isPlaythrough
				? tuneColour(chartSong.presetId ?? chartSong.id)
				: undefined}
		>
			<p class="text-label">{t('drills.end.roundComplete')}</p>
			<p class="text-display mt-2 font-bold">
				{score.correct} / {asked}
			</p>
			<p class="text-label" data-testid="practice-end-card-streak">
				{t('drills.end.bestRunPrefix')} {bestStreak} {t('drills.end.bestRunSuffix')}
			</p>

			{#if isPlaythrough}
				<p class="text-body mt-4 font-bold" data-testid="practice-end-card-done">
					{t('practice.playthrough.end').replace('{SONG}', playthroughSongName)}
				</p>
				{#if playthroughSkipped > 0}
					<p class="text-body text-muted mt-1" data-testid="practice-end-card-remainder">
						{playthroughSkipped === 1
							? t('practice.playthrough.skippedSingular')
							: t('practice.playthrough.skippedPlural').replace('{N}', String(playthroughSkipped))}
					</p>
				{/if}
			{:else}
				<p class="text-body mt-4 font-bold" data-testid="practice-end-card-done">{endDoneLine}</p>
				{#if endRemainderLine}
					<p class="text-body text-muted mt-1" data-testid="practice-end-card-remainder">
						{endRemainderLine}
					</p>
				{/if}
			{/if}
			{#if endStreakLine}
				<p
					class="text-label mt-2"
					data-testid="practice-end-card-day-streak"
				>
					{endStreakLine}
				</p>
			{/if}

			{#if chartSong !== null && !isPlaythrough}
				<div class="mt-6" data-testid="practice-end-chart">
					<p class="font-display tune-name">{chartSong.name}</p>
					{#if !passing}
						<p class="text-body text-muted mb-1" data-testid="practice-end-chart-line">
							{endInked.size === 0
								? t('today.end.noneInked')
								: endInked.size === 1
									? t('today.end.inkedOne')
									: t('today.end.inkedMany').replace('{N}', String(endInked.size))}
						</p>
					{/if}
					<p
						class="text-body font-bold"
						class:mb-1={bandLine !== ''}
						class:mb-3={bandLine === ''}
						data-testid="practice-end-count"
					>
						{t('band.inkCount')
							.replace('{N}', String(shownInkCount))
							.replace('{M}', String(chartBars.length))}
					</p>
					{#if bandLine !== ''}
						<p class="text-body text-muted mb-3" data-testid="practice-end-band" aria-live="off">
							{bandLine}
						</p>
					{/if}
					<TuneChart
						bars={chartBars}
						ink={shownInk}
						sections={chartSong.sections ?? []}
						inked={shownInked}
						lit={litBar}
						onChord={openLookup}
					/>
					{#if joinedSet}
						<p class="text-body mt-3 font-bold" data-testid="practice-end-joins-set">
							{t('band.joinsSet').replace('{TUNE}', chartSong.name)}
						</p>
					{/if}
				</div>
			{/if}
			{#if missed.length > 0}
				<p class="text-body mt-6">{t('drills.end.worthAnotherLook')}</p>
				<div class="mt-2 flex flex-wrap gap-2" data-testid="practice-end-card-misses">
					{#each missed as item (item)}
						{#if seedableMisses.includes(item)}
							<button
								type="button"
								class="missed-chip font-chord"
								aria-label={t('practice.end.fixChipAria').replace('{SYMBOL}', item)}
								onclick={() => void fixMisses([item])}
							>
								{chordText(item)}
							</button>
						{:else}
							<span class="font-chord">{item}</span>
						{/if}
					{/each}
				</div>
			{:else}
				<p class="text-body mt-6">{t('drills.end.cleanSheet')}</p>
			{/if}

			<div class="mt-6 flex flex-wrap gap-2">
				<Button
					href="/"
					variant={seedableMisses.length > 0 || waiting > 0 || isPlaythrough ? 'ghost' : 'primary'}
					data-testid="practice-end-done"
					onclick={stopEndPass}
				>
					{t('today.end.done')}
				</Button>
				{#if sitInHref !== null}
					<Button href={sitInHref} variant="ghost" data-testid="practice-end-sit-in">
						{t('band.sitIn')}
					</Button>
				{/if}
				{#if seedableMisses.length > 0}
					<Button
						type="button"
						variant="primary"
						onclick={() => void fixMisses(seedableMisses)}
					>
						{seedableMisses.length === 1
							? t('practice.end.fixThis')
							: t('practice.end.fixThese').replace('{N}', String(seedableMisses.length))}
					</Button>
				{/if}
				{#if waiting > 0}
					<Button
						type="button"
						variant={seedableMisses.length > 0 ? 'ghost' : 'primary'}
						onclick={() => void keepGoing()}
					>
						{t('practice.cta.keepGoing')}
					</Button>
				{/if}
				{#if isPlaythrough}
					<Button
						type="button"
						variant={seedableMisses.length > 0 ? 'ghost' : 'primary'}
						onclick={() => void keepGoing()}
					>
						{t('practice.playthrough.continueCta')}
					</Button>
				{/if}
			</div>
		</div>
	{/if}

	{#if showChallenges}
		<ChallengeCards {order} {climbQuality} onPlay={playChallenge} />
	{/if}

	<div class="mt-8" class:hidden={activeChallenge !== null}>
		<Button
			type="button"
			variant="ghost"
			aria-expanded={scaleExpanded}
			onclick={() => (scaleExpanded = !scaleExpanded)}
		>
			{scaleExpanded ? t('learn.scale-practice.close') : t('learn.scale-practice.toggle')}
		</Button>

		{#if scaleExpanded}
			<!-- 8px side padding on a phone, not 16: at 360px wide the drill's stacked rows need the room to keep 40px white keys. -->
			<div class="border-ink bg-paper-bright mt-4 border px-2 py-6 sm:px-4" data-testid="scale-practice-card">
				<p class="text-heading font-bold">{t('learn.scale-practice.heading')}</p>
				<p class="text-body mt-2">{t('learn.scale-practice.body')}</p>

				<div class="mt-6 flex flex-wrap gap-2" data-testid="scale-practice-tonic-row">
					{#each MAJOR_SCALE_ROOTS as root (root)}
						<Button
							type="button"
							variant={root === scaleTonic ? 'primary' : 'ghost'}
							aria-label={`${root} ${t('scales.tonic.qualitySuffix')}`}
							aria-pressed={root === scaleTonic}
							onclick={() => (scaleTonic = root)}
						>
							{root}
						</Button>
					{/each}
				</div>

				<div class="mt-6">
					<ScaleKeyboardDrill notes={scaleNotes} tonic={scaleTonic} />
				</div>
			</div>
		{/if}
	</div>
</main>

<style>
	.stamp {
		animation: stamp-in 240ms ease-out;
	}

	/**
	 * B4: a missed chip is a control, so it has to look like one. Keeps the
	 * chip's serif chord-glyph treatment (chord symbols are typographically
	 * immune) and adds only the tappable affordance: a dotted underline in
	 * vermilion, the app's existing "act on this" accent.
	 */
	.missed-chip {
		color: var(--color-ink);
		text-decoration: underline dotted var(--color-vermilion);
		text-underline-offset: 0.2em;
		cursor: pointer;
		/* Phone-first: a comfortable tap target without changing the chip's look. */
		padding: 0.25rem 0.125rem;
	}

	.missed-chip:hover,
	.missed-chip:focus-visible {
		color: var(--color-vermilion);
	}
</style>
