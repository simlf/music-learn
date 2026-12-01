import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '$lib/i18n/locale.svelte';

const replaceStateMock = vi.fn();
vi.mock('$app/navigation', () => ({
	replaceState: (...a: unknown[]) => replaceStateMock(...a)
}));
vi.mock('$lib/audio/audio', () => ({
	playClick: vi.fn(),
	ensureAudioReady: vi.fn(async () => {}),
	soundEnabled: () => true
}));

const { default: HomeworkPage } = await import('./homework/+page.svelte');

async function open(page: string, ex: string) {
	await fireEvent.input(screen.getByTestId('homework-page'), { target: { value: page } });
	await fireEvent.input(screen.getByTestId('homework-exercise'), { target: { value: ex } });
	await fireEvent.submit(screen.getByTestId('homework-form'));
}

beforeEach(() => {
	replaceStateMock.mockClear();
	localStorage.clear();
	window.history.replaceState({}, '', '/homework');
});
afterEach(() => {
	cleanup();
	setLocale('en');
});

describe('homework page: opening an exercise by PDF page and number', () => {
	it('opens a rhythm exercise from the PDF page and exercise numbers', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '65');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('PDF page 12, exercise 65');
		expect(screen.getByTestId('rhythm-drill')).toBeInTheDocument();
		expect(screen.queryByTestId('homework-error')).toBeNull();
	});

	it('opens exercise 67 on PDF page 13, not 12', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '67');
		expect(screen.getByTestId('homework-error')).toHaveTextContent('available on that page: 64, 65, 66');
		await open('13', '67');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('PDF page 13, exercise 67');
	});

	it('opens a note-reading exercise, which is the default book', async () => {
		render(HomeworkPage);
		await open('20', '2');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('PDF page 20, exercise 2');
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'bass');
	});

	it('opens a hybrid exercise as a grand staff, with no answer controls and no score', async () => {
		render(HomeworkPage);
		await open('34', '7');
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'grand');
		expect(screen.getByTestId('reading-line-2')).toBeInTheDocument();
		expect(screen.queryByTestId('reading-answers')).toBeNull();
		expect(screen.queryByTestId('reading-progress')).toBeNull();
		expect(screen.queryByTestId('reading-summary')).toBeNull();
		expect(screen.queryByTestId('homework-last')).toBeNull();
	});

	it('tolerates spaces and leading zeros', async () => {
		render(HomeworkPage);
		await open(' 07 ', '01');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('PDF page 7, exercise 1');
	});

	it('opens with the Open button too', async () => {
		render(HomeworkPage);
		await fireEvent.input(screen.getByTestId('homework-page'), { target: { value: '8' } });
		await fireEvent.input(screen.getByTestId('homework-exercise'), { target: { value: '3' } });
		await fireEvent.click(screen.getByTestId('homework-open'));
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('PDF page 8, exercise 3');
	});

	it('explains bad input', async () => {
		render(HomeworkPage);
		await open('five', '1');
		expect(screen.getByTestId('homework-error')).toHaveTextContent('whole numbers');
		expect(screen.queryByTestId('homework-exercise-view')).toBeNull();
	});

	it('names the PDF pages that exist when the page does not', async () => {
		render(HomeworkPage);
		await open('99', '1');
		expect(screen.getByTestId('homework-error')).toHaveTextContent('Pages available: 7, 8, 20, 34');
	});

	it('names the exercises that exist when the exercise does not', async () => {
		render(HomeworkPage);
		await open('7', '9');
		expect(screen.getByTestId('homework-error')).toHaveTextContent('PDF page 7 has no such exercise');
		expect(screen.getByTestId('homework-error')).toHaveTextContent('available on that page: 1, 2');
	});

	it('closes an open exercise and shows the error when a later lookup fails', async () => {
		render(HomeworkPage);
		await open('7', '1');
		await open('7', '99');
		expect(screen.queryByTestId('homework-exercise-view')).toBeNull();
		expect(screen.getByTestId('homework-error')).toBeInTheDocument();
	});

	it('clears the error after a good lookup', async () => {
		render(HomeworkPage);
		await open('99', '1');
		await open('7', '1');
		expect(screen.queryByTestId('homework-error')).toBeNull();
	});

	it('does not mix the two books: a reading page is unknown to rhythm', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('20', '1');
		expect(screen.getByTestId('homework-error')).toHaveTextContent('Pages available: 2, 3, 4, 5, 12, 13');
	});
});

describe('homework page: the written rhythm', () => {
	it('shows the notation of a rhythm exercise, with no reading hint and no cursor', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '64');
		expect(screen.queryByTestId('homework-hint')).toBeNull();
		expect(screen.getByTestId('rhythm-notation')).toBeInTheDocument();
		expect(screen.queryByTestId('rhythm-playhead')).toBeNull();
	});

	it('resets the correction mode to off when another exercise is opened', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '64');
		await fireEvent.click(screen.getByTestId('rhythm-reveal-on'));
		expect(screen.getByTestId('rhythm-reveal-on')).toHaveAttribute('aria-pressed', 'true');
		await open('12', '65');
		expect(screen.getByTestId('rhythm-reveal-on')).toHaveAttribute('aria-pressed', 'false');
		expect(screen.getByTestId('rhythm-reveal-off')).toHaveAttribute('aria-pressed', 'true');
	});
});

describe('homework page: the pending-verification note', () => {
	it('tells the user the data is hand-transcribed and unverified, in both languages', () => {
		render(HomeworkPage);
		expect(screen.getByTestId('homework-pending')).toHaveTextContent('transcribed by hand');
		cleanup();
		setLocale('fr');
		render(HomeworkPage);
		expect(screen.getByTestId('homework-pending')).toHaveTextContent('recopiés à la main');
	});
});

describe('homework page: the catalog shortcuts', () => {
	it('lists every available exercise for the chosen book', () => {
		render(HomeworkPage);
		const catalog = screen.getByTestId('homework-catalog');
		for (const id of ['pick-7-1', 'pick-7-2', 'pick-8-3', 'pick-8-4', 'pick-20-1', 'pick-20-2', 'pick-34-7', 'pick-34-8']) {
			expect(catalog.querySelector(`[data-testid="${id}"]`)).not.toBeNull();
		}
	});

	it('opens an exercise from a shortcut and fills the boxes', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('pick-8-4'));
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('PDF page 8, exercise 4');
		expect(screen.getByTestId('homework-page')).toHaveValue('8');
		expect(screen.getByTestId('homework-exercise')).toHaveValue('4');
	});

	it('swaps the catalog and closes the exercise when the book changes', async () => {
		render(HomeworkPage);
		await open('7', '1');
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		expect(screen.queryByTestId('homework-exercise-view')).toBeNull();
		expect(screen.getByTestId('pick-13-67')).toBeInTheDocument();
		expect(screen.getByTestId('homework-book')).toHaveTextContent('Etude du rythme');
		expect(screen.getByTestId('kind-rhythm')).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByTestId('kind-reading')).toHaveAttribute('aria-pressed', 'false');
	});
});

describe('homework page: URL and memory', () => {
	it('puts the open exercise in the URL so a reload or a bookmark returns to it', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('5', '21');
		const last = replaceStateMock.mock.calls.at(-1)!;
		expect(String(last[0])).toBe('?book=rhythm&page=5&ex=21');
	});

	it('opens the exercise named in the URL on load', async () => {
		window.history.replaceState({}, '', '/homework?book=rhythm&page=4&ex=17');
		render(HomeworkPage);
		await Promise.resolve();
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('PDF page 4, exercise 17');
		expect(screen.getByTestId('rhythm-drill')).toBeInTheDocument();
		expect(screen.getByTestId('kind-rhythm')).toHaveAttribute('aria-pressed', 'true');
	});

	it('shows the error for a URL that names a missing exercise instead of crashing', async () => {
		window.history.replaceState({}, '', '/homework?book=reading&page=7&ex=40');
		render(HomeworkPage);
		await Promise.resolve();
		expect(screen.getByTestId('homework-error')).toBeInTheDocument();
	});

	it('ignores an unknown book in the URL', async () => {
		window.history.replaceState({}, '', '/homework?book=nope');
		render(HomeworkPage);
		await Promise.resolve();
		expect(screen.getByTestId('kind-reading')).toHaveAttribute('aria-pressed', 'true');
	});

	it('still works when the router refuses replaceState', async () => {
		replaceStateMock.mockImplementation(() => {
			throw new Error('router not ready');
		});
		render(HomeworkPage);
		await open('7', '1');
		expect(screen.getByTestId('homework-exercise-title')).toBeInTheDocument();
	});
});

describe('homework page: language', () => {
	it('speaks French', async () => {
		setLocale('fr');
		render(HomeworkPage);
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Devoirs');
		await open('7', '1');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('Page 7 du PDF, exercice 1');
	});
});
