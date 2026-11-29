import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config for the standalone (APK) build: builds with
 * VITE_STANDALONE=1 into build-apk/, then serves it exactly like the Android
 * WebView does (tests/apk/serve.mjs). Run with `npm run test:apk`. The web
 * suite (playwright.config.ts) is untouched.
 */
export default defineConfig({
	testDir: 'tests/apk',
	testMatch: '*.spec.ts',
	fullyParallel: true,
	workers: 2,
	forbidOnly: !!process.env.CI,
	retries: 0,
	timeout: 20_000,
	expect: { timeout: 5_000 },
	reporter: process.env.CI ? [['list'], ['github']] : [['list']],
	outputDir: 'test-results/apk',
	use: {
		baseURL: 'http://127.0.0.1:4174',
		serviceWorkers: 'block',
		locale: 'en-US',
		timezoneId: 'UTC'
	},
	projects: [{ name: 'android-webview-like', use: { ...devices['Pixel 7'] } }],
	webServer: {
		command: 'npm run build:apk && node tests/apk/serve.mjs',
		url: 'http://127.0.0.1:4174',
		reuseExistingServer: false,
		timeout: 180_000
	}
});
