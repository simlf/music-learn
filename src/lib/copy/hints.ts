import { currentLocale } from '$lib/i18n/locale.svelte';

/**
 * Rotating error-hint copy for unrecognized chord symbols (D-08): short, plain
 * sentences that never rebuke, no em dashes anywhere (D-05).
 */
export const errorHints: string[] = [
	'No chord by that name. Try Cm7 or F♯ø7.',
	'Not recognised. Try Cm7, C-7 or B♭maj7.',
	'Unknown symbol. Try Cm7, G7 or F♯ø7.',
	'No match. Try Fmaj7 or Cm7.',
	'That chord is not listed. Try Cm7, C-7 or G7.'
];

/**
 * French variant pool (I18N-02), same rotation length, and the same embedded
 * chord-symbol examples kept verbatim (chord symbols never route through
 * translation).
 */
export const errorHintsFr: string[] = [
	'Aucun accord de ce nom. Essayez Cm7 ou F♯ø7.',
	'Non reconnu. Essayez Cm7, C-7 ou B♭maj7.',
	'Symbole inconnu. Essayez Cm7, G7 ou F♯ø7.',
	'Pas de résultat. Essayez Fmaj7 ou Cm7.',
	"Cet accord n'est pas répertorié. Essayez Cm7, C-7 ou G7."
];

let lastIndex = -1;

/**
 * Picks a hint variant from the current-locale pool, avoiding an immediate
 * repeat of the previous pick so consecutive errors do not feel like a
 * broken record (D-08). The anti-repeat index is shared across locales
 * (rotation state, not per-language state) - a locale switch mid-run just
 * means the next pick avoids the last index in whichever pool is now active.
 *
 * The anti-repeat step is ONE deterministic hop, not an unbounded redraw loop.
 * This used to re-roll `Math.random()` in a `while` until it differed from the
 * last pick, which is a rejection loop whose termination depends entirely on a
 * randomness source this module does not own: if `Math.random` ever returns a
 * constant, the loop never exits. That is not theoretical - it is the normal
 * shape of a deterministic test (`vi.spyOn(Math, 'random').mockReturnValue(x)`),
 * and it is exactly how the twin loop in copy/streak.ts hung, where a spun spy
 * also recorded every call so the hang surfaced as heap exhaustion in unrelated
 * test files rather than as an honest timeout. A single modular step keeps the
 * guarantee the loop existed for (with more than one line, the pick is never the
 * previous one) and always terminates.
 */
export function pickHint(): string {
	const pool = currentLocale() === 'fr' ? errorHintsFr : errorHints;

	if (pool.length === 1) {
		lastIndex = 0;
		return pool[0];
	}

	let index = Math.floor(Math.random() * pool.length);
	if (index === lastIndex) {
		index = (index + 1) % pool.length;
	}
	lastIndex = index;
	return pool[index];
}

/**
 * Rotating "did you mean" suggestion copy for LOOK-01's single-candidate
 * error recovery, in the same register as errorHints, each variant embedding a
 * {SYMBOL} placeholder the caller substitutes with the didYouMean candidate before
 * rendering. Never plural, never multiple candidates.
 */
export const suggestionHints: string[] = [
	'No match. Did you mean {SYMBOL}?',
	'That spelling is not listed. Did you mean {SYMBOL}?',
	'Close. Did you mean {SYMBOL}?'
];

/**
 * French variant pool (I18N-02): same {SYMBOL} placeholder token
 * preserved verbatim for the caller's substitution step.
 */
export const suggestionHintsFr: string[] = [
	'Aucun résultat. Vouliez-vous dire {SYMBOL} ?',
	"Cette écriture n'est pas répertoriée. Vouliez-vous dire {SYMBOL} ?",
	'Presque. Vouliez-vous dire {SYMBOL} ?'
];

let lastSuggestionIndex = -1;

/**
 * Picks a suggestion variant from the current-locale pool, avoiding an
 * immediate repeat, mirroring pickHint's anti-repeat logic exactly (the same
 * single deterministic modular hop, for the same reason - see pickHint) but
 * tracked by its own independent lastSuggestionIndex so the two rotations
 * never cross-contaminate.
 */
export function pickSuggestionHint(): string {
	const pool = currentLocale() === 'fr' ? suggestionHintsFr : suggestionHints;

	if (pool.length === 1) {
		lastSuggestionIndex = 0;
		return pool[0];
	}

	let index = Math.floor(Math.random() * pool.length);
	if (index === lastSuggestionIndex) {
		index = (index + 1) % pool.length;
	}
	lastSuggestionIndex = index;
	return pool[index];
}
