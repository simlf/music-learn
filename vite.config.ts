/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

/*
 * APK flavour (`npm run build:apk`, VITE_STANDALONE=1): a client-only SPA
 * (see src/routes/+layout.ts) with an index.html fallback, written to
 * build-apk/ so it never overwrites the web build in build/. The Android
 * WebView (Capacitor) answers every extension-less path with index.html and
 * the client router then renders the route from the URL. The service worker
 * is not registered: the app is already local to the device. Web/PWA builds
 * take the untouched branch of each ternary below.
 */
const standalone = process.env.VITE_STANDALONE === '1';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter({
				pages: standalone ? 'build-apk' : 'build',
				assets: standalone ? 'build-apk' : 'build',
				fallback: standalone ? 'index.html' : undefined,
				precompress: false,
				strict: true
			}),
			// SvelteKit 3 no longer generates `$lib`; keep the alias rather than
			// rewriting every import to `#lib/...js`.
			alias: { $lib: 'src/lib' },
			...(standalone ? { serviceWorker: { register: false } } : {})
		})
	],
	resolve: {
		conditions: ['browser']
	},
	test: {
		environment: 'jsdom',
		setupFiles: ['./vitest-setup.ts'],
		include: ['src/**/*.{test,spec}.{js,ts}', 'tests/**/*.{test,spec}.{js,ts}'],
		/*
		 * tests/e2e/ holds the Playwright suite (real Chromium, production
		 * build). Its specs import from '@playwright/test', which cannot run
		 * under Vitest/jsdom, so they are excluded here rather than renamed:
		 * `tests/**` above would otherwise match them. Run them with
		 * `npm run test:e2e`.
		 */
		exclude: ['tests/e2e/**', 'tests/apk/**', 'node_modules/**', 'build/**', '.svelte-kit/**']
	}
});
