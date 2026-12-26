/**
 * Lookup as a sheet over whatever page is open. Anything that wants a chord
 * spelled out (the header's Find a chord field, a chord in a chart) calls
 * `openLookup`; the root layout draws the sheet from this one state.
 *
 * `.svelte.ts` so the `$state` is reactive for the layout's template.
 */

let sheet = $state<{ symbol: string; opened: number } | null>(null);

/** Opens the sheet on `symbol`, or on an empty field when none is given. Reopening re-mounts it with the new chord. */
export function openLookup(symbol = ''): void {
	sheet = { symbol, opened: (sheet?.opened ?? 0) + 1 };
}

export function closeLookup(): void {
	sheet = null;
}

/** The open sheet's chord and a counter that changes on every open, or null when closed. Reactive. */
export function lookupSheet(): { symbol: string; opened: number } | null {
	return sheet;
}
