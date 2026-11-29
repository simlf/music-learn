import type { CapacitorConfig } from '@capacitor/cli';

/*
 * Android shell for the standalone build (`npm run build:apk`). The app is
 * bundled in the package and served from the WebView's own origin
 * (https://localhost), so it needs no server and exposes none. There is
 * deliberately no `server.url`: the shell must never load a remote site.
 */
const config: CapacitorConfig = {
	appId: 'app.musiclearn.jazz',
	appName: 'Music Learn',
	webDir: 'build-apk'
};

export default config;
