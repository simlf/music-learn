import { render, screen, cleanup } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Lookup opens as a sheet the user asked for (the header's Find a chord field,
 * or a chord in a chart), so its field takes focus when no chord came with it.
 */

vi.mock('$app/navigation', () => ({
	goto: vi.fn()
}));

vi.mock('$lib/audio/audio', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/audio/audio')>()),
	playChord: vi.fn(),
	playNote: vi.fn(),
	ensureAudioReady: async () => {}
}));

const { default: Page } = await import('./LookupPanel.svelte');

beforeEach(() => {
	localStorage.clear();
});

afterEach(() => {
	cleanup();
});

describe('Lookup panel focus (sheet)', () => {
	it('focuses the field when the sheet opens with no chord', () => {
		render(Page);
		expect(document.activeElement).toBe(screen.getByRole('textbox'));
	});

	it('spells the chord it was opened with and leaves the field alone', () => {
		render(Page, { props: { initialSymbol: 'Cm7' } });
		expect(screen.getByTestId('chord-result')).toBeTruthy();
		expect(document.activeElement).not.toBe(screen.getByRole('textbox'));
	});
});
