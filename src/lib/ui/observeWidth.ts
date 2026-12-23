/**
 * Reports an element's width now and on every later resize; returns the
 * disconnect, so an `$effect` can return it.
 *
 * The synchronous first reading is load-bearing: a keyboard's span or row
 * stacking gates the very markup being measured, so waiting for
 * ResizeObserver's asynchronous first callback leaves the deciding render
 * unmeasured (a phone board once shipped unstacked and scrolled sideways that
 * way). A zero first reading (not laid out yet) is skipped. Without
 * ResizeObserver (jsdom, older browsers) only that first reading is taken.
 *
 * The callback must never change the observed element's own size, or observe
 * -> resize -> observe loops.
 */
export function observeWidth(element: HTMLElement, onWidth: (width: number) => void): () => void {
	const seed = element.clientWidth;
	if (seed > 0) onWidth(seed);

	if (typeof ResizeObserver === 'undefined') return () => {};

	const observer = new ResizeObserver((entries) => {
		const entry = entries[0];
		if (entry) onWidth(entry.contentRect.width);
	});
	observer.observe(element);
	return () => observer.disconnect();
}
