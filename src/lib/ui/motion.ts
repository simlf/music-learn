/** Whether the person asked the system for less motion. False where matchMedia is missing (prerender, jsdom). */
export function prefersReducedMotion(): boolean {
	try {
		return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	} catch {
		return false;
	}
}
