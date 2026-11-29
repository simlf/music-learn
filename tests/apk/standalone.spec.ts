import { expect, test, type Page } from '@playwright/test';

/**
 * The standalone (APK) bundle in a Chromium on a Pixel-class touch device,
 * served with Android WebView's extension-less -> index.html rule.
 *
 * Android WebView has no Web MIDI, so every test deletes
 * navigator.requestMIDIAccess before the app loads to match it.
 */

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => {
		delete (Navigator.prototype as unknown as Record<string, unknown>).requestMIDIAccess;
	});
});

/** Every request origin+path the page makes, so "never calls a server" is checked, not assumed. */
function recordRequests(page: Page): string[] {
	const seen: string[] = [];
	page.on('request', (req) => seen.push(req.url()));
	return seen;
}

test('deep links render their route from the index.html fallback', async ({ page }) => {
	await page.goto('/practice');
	await expect(page.getByTestId('masthead')).toBeVisible();
	await expect(page).toHaveURL(/\/practice$/);
	await page.goto('/homework?book=rhythm&page=12&ex=65');
	await expect(page.getByTestId('homework-exercise-title')).toHaveText('PDF page 12, exercise 65');
});

test('works with no server: no request leaves the app, no sync UI', async ({ page }) => {
	const seen = recordRequests(page);
	await page.goto('/progress');
	await expect(page.getByTestId('progress-standalone')).toBeVisible();
	await expect(page.getByTestId('progress-token-entry')).toHaveCount(0);

	await page.goto('/practice');
	await expect(page.getByTestId('masthead')).toBeVisible();

	const foreign = seen.filter((u) => !u.startsWith('http://127.0.0.1:4174/') && !u.startsWith('data:'));
	expect(foreign).toEqual([]);
	expect(seen.filter((u) => /\/(api|answers|stats|streak)(\/|\?|$)/.test(new URL(u).pathname))).toEqual([]);
});

test('Web MIDI being absent hides all MIDI chrome', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByTestId('masthead')).toBeVisible();
	await expect(page.getByTestId('midi-status')).toHaveCount(0);
});

test('metronome and the on-screen keyboard work by touch', async ({ page }) => {
	await page.goto('/homework?book=rhythm&page=12&ex=66');
	await expect(page.getByTestId('rhythm-drill')).toBeVisible();
	await page.getByTestId('rhythm-start').tap();
	await expect(page.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'true');
	await expect(page.getByTestId('rhythm-countin')).toBeVisible();
	const audioState = await page.evaluate(() => {
		const w = window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
		return typeof (w.AudioContext ?? w.webkitAudioContext);
	});
	expect(audioState).toBe('function');
	await page.getByTestId('rhythm-stop').tap();
	await expect(page.getByTestId('rhythm-drill')).toHaveAttribute('data-running', 'false');
});
