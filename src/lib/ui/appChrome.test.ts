import { afterEach, describe, expect, it } from 'vitest';
import { APP_CHROME_PX, HIDE_APP_CHROME_IN_DRILL, appChromeHidden, setDrillOpen } from './appChrome.svelte';

afterEach(() => setDrillOpen(false));

describe('app chrome while a drill is open', () => {
	it('is shown by default', () => {
		expect(appChromeHidden()).toBe(false);
	});

	it('is hidden while a drill is open and back when it closes (the owner chose to hide it)', () => {
		expect(HIDE_APP_CHROME_IN_DRILL).toBe(true);
		setDrillOpen(true);
		expect(appChromeHidden()).toBe(true);
		setDrillOpen(false);
		expect(appChromeHidden()).toBe(false);
	});

	it('knows what the chrome costs, for the one-word switch that keeps it', () => {
		expect(APP_CHROME_PX).toBe(61 + 56);
	});
});
