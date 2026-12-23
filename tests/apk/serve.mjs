// Serves build-apk/ the way Capacitor's Android WebView does: a real file when
// the path has an extension, index.html for everything else (its "html5 mode"
// fallback). Used by the APK Playwright suite; test-only, never shipped.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not URL.pathname: pathname keeps %20 for a space in the
// checkout folder, so every read 404s and Playwright's webServer wait times out.
const root = fileURLToPath(new URL('../../build-apk/', import.meta.url));
const port = Number(process.env.PORT ?? 4174);

/** @type {Record<string, string>} */
const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json',
	'.webmanifest': 'application/manifest+json',
	'.png': 'image/png',
	'.mp3': 'audio/mpeg',
	'.svg': 'image/svg+xml'
};

createServer(async (req, res) => {
	const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
	const file = extname(path) === '' ? '/index.html' : path;
	try {
		const body = await readFile(join(root, normalize(file)));
		res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
		res.end(body);
	} catch {
		res.writeHead(404).end('not found');
	}
}).listen(port, '127.0.0.1');
