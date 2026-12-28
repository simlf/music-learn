import { render, screen, fireEvent, cleanup, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PACE_KEY, getPace } from '$lib/practice/pace';

/** The Flow/Step switch (MUL-24 part faster-answers: "Keep Check and Next for people who turn Flow off in settings"). */

vi.mock('$lib/api/client', () => ({ getApiToken: () => '', setApiToken: vi.fn() }));
vi.mock('$lib/api/progress', () => ({
	fetchStats: vi.fn(() => Promise.resolve({ items: [], weakest: [] })),
	fetchStreak: vi.fn(() => Promise.resolve({ streak: 0, practicedToday: false })),
	localDateString: () => '2026-07-16'
}));
vi.mock('$lib/audio/audio', () => ({
	soundEnabled: () => false,
	setSoundEnabled: vi.fn(),
	studyModeEnabled: () => false,
	setStudyModeEnabled: vi.fn()
}));

const { default: SettingsPage } = await import('./settings/+page.svelte');

beforeEach(() => localStorage.removeItem(PACE_KEY));
afterEach(() => cleanup());

describe('answer pace on /settings', () => {
	it('shows Flow selected by default and stores Step when chosen, then Flow again', async () => {
		render(SettingsPage);
		const row = within(screen.getByTestId('settings-pace'));
		expect(row.getByRole('button', { name: 'Flow' })).toHaveAttribute('aria-pressed', 'true');

		await fireEvent.click(row.getByRole('button', { name: 'Step' }));
		expect(localStorage.getItem(PACE_KEY)).toBe('step');
		expect(row.getByRole('button', { name: 'Step' })).toHaveAttribute('aria-pressed', 'true');

		await fireEvent.click(row.getByRole('button', { name: 'Flow' }));
		expect(getPace()).toBe('flow');
	});
});
