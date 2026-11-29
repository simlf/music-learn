import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The APK flavour (VITE_STANDALONE=1) must never reach for a sync server:
// no request, no queued upload, no access-key prompt. The web flavour is
// covered by the existing client/progress/progress.e2e suites, which run with
// the variable unset.

vi.mock('$app/state', () => ({
	page: { url: new URL('http://localhost/') }
}));

describe('standalone (APK) build', () => {
	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		localStorage.clear();
		vi.resetModules();
		vi.stubEnv('VITE_STANDALONE', '1');
		fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
		vi.stubGlobal('fetch', fetchMock);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.unstubAllGlobals();
	});

	it('apiFetch rejects without touching the network', async () => {
		const { apiFetch } = await import('$lib/api/client');
		await expect(apiFetch('/stats')).rejects.toThrow(/no sync server/);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('recordAnswer keeps the local practice day but queues and sends nothing', async () => {
		const { recordAnswer, localDateString } = await import('$lib/api/progress');
		const { practicedOn } = await import('$lib/practice/practiceDays');
		recordAnswer({ item: 'Cm7', kind: 'chord', correct: true });
		await Promise.resolve();
		expect(fetchMock).not.toHaveBeenCalled();
		expect(localStorage.getItem('music-learn:answer-queue')).toBeNull();
		expect(practicedOn(localDateString())).toBe(true);
	});

	it('the Progress page explains local-only progress instead of asking for an access key', async () => {
		// Imported after resetModules so component and renderer share one Svelte runtime.
		const { render, screen } = await import('@testing-library/svelte');
		const { default: ProgressStats } = await import('$lib/components/ProgressStats.svelte');
		render(ProgressStats);
		expect(await screen.findByTestId('progress-standalone')).toBeInTheDocument();
		expect(screen.queryByTestId('progress-token-entry')).toBeNull();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('the web build leaves the variable unset', async () => {
		vi.unstubAllEnvs();
		vi.resetModules();
		const { STANDALONE } = await import('$lib/platform');
		expect(STANDALONE).toBe(false);
	});
});
