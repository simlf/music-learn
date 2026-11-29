import { STANDALONE } from '$lib/platform';

// The APK build (VITE_STANDALONE=1) is a client-only SPA (see vite.config.ts):
// the Android WebView serves index.html for every extension-less path, so
// prerendered per-route HTML would never be reached.
export const prerender = !STANDALONE;
export const ssr = !STANDALONE;
