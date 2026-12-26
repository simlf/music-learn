import { tick } from 'svelte';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCard } from '$lib/srs/scheduler';
import type { CardRecord } from '$lib/srs/deck';
import { DRILL_SEEDS_KEY, setDrillSeeds } from '$lib/practice/drillSeeds';
import { LEVEL_KEY, getLevelState } from '$lib/practice/levelState';
import { PRACTICE_DAYS_KEY } from '$lib/practice/practiceDays';
import { TIER_SEEN_KEY } from '$lib/practice/tierPath';

/**
 * Start where you are: an empty device asks what the user already knows
 * before anything is taught; the two numbers on the pre-start card are
 * glossed until a first answer is graded; and the tier is changeable from
 * settings. Mock harness mirrors practiceSeedHandoff.test.ts.
 */

const introduceNewCardsMock = vi.fn();
const getDueCardsMock = vi.fn();
const getAllCardsMock = vi.fn();

vi.mock('$lib/srs/deck', () => ({
	introduceNewCards: (...args: unknown[]) => introduceNewCardsMock(...args),
	getDueCards: (...args: unknown[]) => getDueCardsMock(...args),
	getAllCards: (...args: unknown[]) => getAllCardsMock(...args),
	recordGrade: vi.fn()
}));

vi.mock('$lib/practice/practiceQueue', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/practice/practiceQueue')>();
	return {
		...actual,
		syntheticVoicingItems: () => [],
		syntheticProgressionItems: () => [],
		syntheticInversionItems: () => [],
		syntheticChordScaleItems: () => []
	};
});

const remainingIntroBudgetMock = vi.fn();
const trickleSpentTodayMock = vi.fn();
vi.mock('$lib/srs/introBudget', () => ({
	remainingIntroBudget: (...args: unknown[]) => remainingIntroBudgetMock(...args),
	consumeIntroBudget: vi.fn(),
	trickleSpentToday: (...args: unknown[]) => trickleSpentTodayMock(...args)
}));

vi.mock('$lib/practice/answerTelemetry', () => ({ recordPracticeAnswer: vi.fn() }));
vi.mock('$lib/audio/audio', () => ({
	playChord: vi.fn(),
	playNote: vi.fn(),
	ensureAudioReady: vi.fn().mockResolvedValue(undefined),
	soundEnabled: () => false,
	studyModeEnabled: () => false,
	playArpeggio: () => {}
}));

const NOW = new Date('2026-07-25T12:00:00Z');

function dueCard(factId: string): CardRecord {
	return {
		...newCard(NOW),
		factId,
		factKind: 'chord-formula',
		mode: 'formula',
		due: new Date(NOW.getTime() - 60_000),
		lastRating: null,
		masteryDayCount: 0
	};
}

beforeEach(() => {
	localStorage.clear();
	introduceNewCardsMock.mockReset().mockResolvedValue(0);
	getDueCardsMock.mockReset().mockResolvedValue([]);
	getAllCardsMock.mockReset().mockResolvedValue([]);
	remainingIntroBudgetMock.mockReset().mockReturnValue(10);
	trickleSpentTodayMock.mockReset().mockReturnValue(false);
});

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
});

describe('placement on an empty deck', () => {
	it('asks first and leaves a pending drill seed undrained, then a triads answer lands on the pre-start card at tier 3', async () => {
		setDrillSeeds(['Cm7']);
		const { default: PracticePage } = await import('./practice/+page.svelte');
		render(PracticePage);

		const placement = await screen.findByTestId('practice-placement');
		expect(within(placement).getByText('What do you already know?')).toBeInTheDocument();
		expect(localStorage.getItem(DRILL_SEEDS_KEY)).not.toBeNull();
		expect(introduceNewCardsMock).not.toHaveBeenCalled();

		// The deck fills once the answer is in: the next load() introduces.
		getDueCardsMock.mockResolvedValue([dueCard('chord-formula:Cmaj7')]);
		await fireEvent.click(screen.getByTestId('practice-placement-triads'));

		await screen.findByTestId('practice-pre-start');
		expect(getLevelState()).toMatchObject({ currentTier: 3, startTier: 3, unlockedTiers: [1, 2, 3] });
		expect(introduceNewCardsMock).toHaveBeenCalled();
		expect(localStorage.getItem(TIER_SEEN_KEY)).toBe('3');
	});

	it('"Nothing yet" keeps tier 1 and is not asked again on the next visit', async () => {
		const { default: PracticePage } = await import('./practice/+page.svelte');
		const first = render(PracticePage);
		await fireEvent.click(await screen.findByTestId('practice-placement-nothing'));
		await waitFor(() => expect(getLevelState().startTier).toBe(1));
		await waitFor(() => expect(screen.queryByTestId('practice-placement')).not.toBeInTheDocument());
		first.unmount();

		render(PracticePage);
		await waitFor(() => expect(screen.queryByTestId('practice-loading')).not.toBeInTheDocument());
		expect(screen.queryByTestId('practice-placement')).not.toBeInTheDocument();
	});

	it('is not asked when the deck already holds cards, even with no stored start tier', async () => {
		getAllCardsMock.mockResolvedValue([dueCard('chord-formula:C')]);
		getDueCardsMock.mockResolvedValue([dueCard('chord-formula:C')]);
		const { default: PracticePage } = await import('./practice/+page.svelte');
		render(PracticePage);
		await screen.findByTestId('practice-pre-start');
		expect(screen.queryByTestId('practice-placement')).not.toBeInTheDocument();
	});
});

describe('first-run gloss of TODAY and WAITING', () => {
	beforeEach(() => {
		localStorage.setItem(LEVEL_KEY, JSON.stringify({ currentTier: 1, unlockedTiers: [1], startTier: 1 }));
		getAllCardsMock.mockResolvedValue([dueCard('chord-formula:C')]);
		// 14 distinct facts: more than the 12-question round, so WAITING is > 0.
		getDueCardsMock.mockResolvedValue(
			['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Cm', 'Dm', 'Em', 'Fm', 'Gm', 'Am', 'Bm'].map((s) =>
				dueCard(`chord-formula:${s}`)
			)
		);
	});

	it('names both numbers while no answer has ever been graded on this device', async () => {
		const { default: PracticePage } = await import('./practice/+page.svelte');
		render(PracticePage);
		const gloss = await screen.findByTestId('practice-first-run-gloss');
		expect(gloss).toHaveTextContent('TODAY: the questions in this round');
		expect(gloss).toHaveTextContent('WAITING: cards that are due but did not fit');
	});

	it('is gone once a practice day is recorded', async () => {
		localStorage.setItem(PRACTICE_DAYS_KEY, JSON.stringify(['2026-07-24']));
		const { default: PracticePage } = await import('./practice/+page.svelte');
		render(PracticePage);
		await screen.findByTestId('practice-pre-start');
		expect(screen.queryByTestId('practice-first-run-gloss')).not.toBeInTheDocument();
	});
});

describe('tier control in settings', () => {
	beforeEach(() => {
		localStorage.setItem(LEVEL_KEY, JSON.stringify({ currentTier: 1, unlockedTiers: [1], startTier: 1 }));
		getAllCardsMock.mockResolvedValue([dueCard('chord-formula:C')]);
		getDueCardsMock.mockResolvedValue([dueCard('chord-formula:C')]);
	});

	it('applies a tapped tier at once, names it, and marks it seen so it is not celebrated', async () => {
		const { default: TierSettings } = await import('$lib/components/TierSettings.svelte');
		render(TierSettings);
		await fireEvent.click(await screen.findByTestId('practice-tier-change'));
		const control = screen.getByTestId('practice-tier-control');

		await fireEvent.click(within(control).getByRole('button', { name: 'Set tier 3' }));

		await waitFor(() => expect(getLevelState()).toMatchObject({ currentTier: 3, startTier: 3 }));
		expect(localStorage.getItem(TIER_SEEN_KEY)).toBe('3');
		await waitFor(() =>
			expect(within(screen.getByTestId('practice-tier-control')).getByRole('button', { name: 'Set tier 3' })).toHaveAttribute('aria-pressed', 'true')
		);
		expect(screen.queryByTestId('tier-path-unlocked')).not.toBeInTheDocument();
	});

	it('says so too when budget remains but the reload introduced nothing (over-backlog trickle spent)', async () => {
		remainingIntroBudgetMock.mockReturnValue(9);
		trickleSpentTodayMock.mockReturnValue(true);
		const { default: TierSettings } = await import('$lib/components/TierSettings.svelte');
		render(TierSettings);
		await fireEvent.click(await screen.findByTestId('practice-tier-change'));
		await fireEvent.click(
			within(screen.getByTestId('practice-tier-control')).getByRole('button', { name: 'Set tier 4' })
		);
		expect(await screen.findByTestId('practice-tier-notice')).toBeInTheDocument();
	});

	it('says nothing when budget remains and the chosen tier simply has nothing new to teach', async () => {
		remainingIntroBudgetMock.mockReturnValue(10);
		const { default: TierSettings } = await import('$lib/components/TierSettings.svelte');
		render(TierSettings);
		await fireEvent.click(await screen.findByTestId('practice-tier-change'));
		await fireEvent.click(
			within(screen.getByTestId('practice-tier-control')).getByRole('button', { name: 'Set tier 2' })
		);
		await waitFor(() => expect(getLevelState().currentTier).toBe(2));
		await waitFor(() =>
			expect(
				within(screen.getByTestId('practice-tier-control')).getByRole('button', { name: 'Set tier 2' })
			).toHaveAttribute('aria-pressed', 'true')
		);
		// The notice is set in the continuation after load(); flush it before asserting absence.
		await tick();
		await tick();
		expect(screen.queryByTestId('practice-tier-notice')).not.toBeInTheDocument();
	});

	it('shows no notice when the reload did introduce new cards', async () => {
		remainingIntroBudgetMock.mockReturnValueOnce(10).mockReturnValue(10);
		const { default: TierSettings } = await import('$lib/components/TierSettings.svelte');
		render(TierSettings);
		await fireEvent.click(await screen.findByTestId('practice-tier-change'));
		// The budget drops across the reload that introduces.
		remainingIntroBudgetMock.mockReset().mockReturnValueOnce(10).mockReturnValue(0);
		await fireEvent.click(
			within(screen.getByTestId('practice-tier-control')).getByRole('button', { name: 'Set tier 3' })
		);
		await waitFor(() => expect(getLevelState().currentTier).toBe(3));
		await waitFor(() =>
			expect(
				within(screen.getByTestId('practice-tier-control')).getByRole('button', { name: 'Set tier 3' })
			).toHaveAttribute('aria-pressed', 'true')
		);
		// The notice is set in the continuation after load(); flush it before asserting absence.
		await tick();
		await tick();
		expect(screen.queryByTestId('practice-tier-notice')).not.toBeInTheDocument();
	});

	it('says plainly that the tier starts tomorrow when today\'s intake is spent', async () => {
		remainingIntroBudgetMock.mockReturnValue(0);
		const { default: TierSettings } = await import('$lib/components/TierSettings.svelte');
		render(TierSettings);
		await fireEvent.click(await screen.findByTestId('practice-tier-change'));
		await fireEvent.click(
			within(screen.getByTestId('practice-tier-control')).getByRole('button', { name: 'Set tier 4' })
		);
		const notice = await screen.findByTestId('practice-tier-notice');
		expect(notice).toHaveTextContent("start with tomorrow's new cards");
	});
});
