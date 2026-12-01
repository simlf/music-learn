/**
 * Whether the app's own chrome (the masthead and the phone's bottom tab bar)
 * is out of the way. A drill that needs the whole screen (the note-reading page
 * at a glance) hides it while it is open: together they take 117 px of an
 * 844 px phone screen (30% of a landscape one), and a staff that must fit
 * without scrolling cannot spare that.
 *
 * `.svelte.ts` so the `$state` below is reactive: the root layout reads
 * `appChromeHidden()` in its template.
 */

/**
 * The owner's call on the design review board (Q4, 2026-12-01): YES, hide the
 * header and the tab bar while a drill is open. One constant so reversing it
 * is one word: `false` keeps the chrome and makes the drill give up
 * `APP_CHROME_PX` of height instead.
 */
export const HIDE_APP_CHROME_IN_DRILL = true;

/** Height of the masthead (61) plus the phone tab bar (56), for a drill that leaves the chrome on. */
export const APP_CHROME_PX = 117;

let hidden = $state(false);

/** True while a drill is open and `HIDE_APP_CHROME_IN_DRILL` is on. Reactive. */
export function appChromeHidden(): boolean {
	return hidden;
}

/** A drill calls this with true when it opens and false when it closes or unmounts. */
export function setDrillOpen(open: boolean): void {
	hidden = open && HIDE_APP_CHROME_IN_DRILL;
}
