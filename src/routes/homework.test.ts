import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '$lib/i18n/locale.svelte';
import { appChromeHidden, setDrillOpen } from '$lib/ui/appChrome.svelte';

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
	replaceStateMock.mockReset();
	localStorage.clear();
	window.history.replaceState({}, '', '/homework');
	// The staff measures the box it is given and jsdom has no layout: a 390 x 844 phone's stage.
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 370 });
	Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 700 });
});
afterEach(() => {
	cleanup();
	setLocale('en');
	setDrillOpen(false);
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
});

describe('homework page: opening an exercise by PDF page and number', () => {
	it('opens a rhythm exercise from the PDF page and exercise numbers', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '65');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.12 · No.65');
		expect(screen.getByTestId('homework-exercise-title')).toHaveAttribute('aria-label', 'PDF page 12, exercise 65');
		expect(screen.getByTestId('rhythm-drill')).toBeInTheDocument();
		expect(screen.queryByTestId('homework-error')).toBeNull();
	});

	it('opens exercise 67 on PDF page 13, not 12', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '67');
		expect(screen.getByTestId('homework-error')).toHaveTextContent('available on that page: 64, 65, 66');
		await open('13', '67');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.13 · No.67');
	});

	it('opens a note-reading exercise, which is the default book', async () => {
		render(HomeworkPage);
		await open('20', '2');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.20 · No.2');
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'bass');
	});

	it('opens a hybrid exercise as a grand staff you can answer', async () => {
		render(HomeworkPage);
		await open('34', '7');
		expect(screen.getByTestId('reading-staff')).toHaveAttribute('data-clef', 'grand');
		expect(await screen.findByTestId('reading-note-0')).toHaveAttribute('data-staff', 'bass');
		expect(screen.getByTestId('reading-answers')).toBeInTheDocument();
		expect(screen.getByTestId('reading-progress')).toBeInTheDocument();
	});

	it('tolerates spaces and leading zeros', async () => {
		render(HomeworkPage);
		await open(' 07 ', '01');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.7 · No.1');
	});

	it('opens with the Open button too', async () => {
		render(HomeworkPage);
		await fireEvent.input(screen.getByTestId('homework-page'), { target: { value: '8' } });
		await fireEvent.input(screen.getByTestId('homework-exercise'), { target: { value: '3' } });
		await fireEvent.click(screen.getByTestId('homework-open'));
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.8 · No.3');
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

	it('stays on the list and shows the error when a lookup fails after going back', async () => {
		render(HomeworkPage);
		await open('7', '1');
		await fireEvent.click(screen.getByTestId('homework-back'));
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

describe('homework page: exercise first', () => {
	it('replaces the picker with the exercise: no form, no catalogue, no intro on screen', async () => {
		render(HomeworkPage);
		expect(screen.getByTestId('homework-form')).toBeInTheDocument();
		await open('7', '1');
		expect(screen.getByTestId('homework-exercise-view')).toBeInTheDocument();
		expect(screen.queryByTestId('homework-form')).toBeNull();
		expect(screen.queryByTestId('homework-catalog')).toBeNull();
		expect(screen.queryByTestId('homework-kinds')).toBeNull();
		expect(screen.queryByTestId('homework-pending')).toBeNull();
	});

	it('hides the app header and tab bar while an exercise is open, and brings them back with Back', async () => {
		render(HomeworkPage);
		expect(appChromeHidden()).toBe(false);
		await open('7', '1');
		expect(appChromeHidden()).toBe(true);
		await fireEvent.click(screen.getByTestId('homework-back'));
		expect(appChromeHidden()).toBe(false);
		expect(screen.getByTestId('homework-form')).toBeInTheDocument();
	});

	it('does the same for a rhythm exercise: written rhythm on screen, chrome out of the way', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '64');
		expect(appChromeHidden()).toBe(true);
		expect(screen.getByTestId('homework-exercise-view')).toHaveAttribute('data-kind', 'rhythm');
		expect(screen.getByTestId('homework-exercise-sub')).toHaveTextContent('Rhythm in 3/4');
		expect(screen.getByTestId('rhythm-notation')).toBeInTheDocument();
	});

	it('brings the chrome back if the page is left while an exercise is open', async () => {
		const { unmount } = render(HomeworkPage);
		await open('7', '1');
		expect(appChromeHidden()).toBe(true);
		unmount();
		expect(appChromeHidden()).toBe(false);
	});

	it('steps through the book with next and previous, crossing PDF pages', async () => {
		render(HomeworkPage);
		await open('7', '2');
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.7 · No.2');
		await fireEvent.click(screen.getByTestId('homework-next'));
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.8 · No.3');
		await fireEvent.click(screen.getByTestId('homework-prev'));
		await fireEvent.click(screen.getByTestId('homework-prev'));
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.7 · No.1');
		expect(screen.queryByTestId('homework-prev')).toBeNull(); // first exercise of the book
	});

	it('has no next on the last exercise of the book', async () => {
		render(HomeworkPage);
		await open('34', '8');
		expect(screen.queryByTestId('homework-next')).toBeNull();
		expect(screen.getByTestId('homework-prev')).toBeInTheDocument();
	});
});

describe('homework page: the written rhythm', () => {
	it('shows the notation of a rhythm exercise before anything is started, with no reading hint and no cursor', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '64');
		expect(screen.queryByTestId('homework-hint')).toBeNull();
		expect(screen.getByTestId('rhythm-notation')).toBeInTheDocument();
		expect(screen.queryByTestId('rhythm-playhead')).toBeNull();
	});

	it('puts the written rhythm and the Start button before the instruction and the tempo controls', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '64');
		const order = (a: string, b: string) =>
			screen.getByTestId(a).compareDocumentPosition(screen.getByTestId(b)) & Node.DOCUMENT_POSITION_FOLLOWING;
		expect(order('rhythm-notation', 'rhythm-start')).toBeTruthy();
		expect(order('rhythm-start', 'rhythm-instruction')).toBeTruthy();
		expect(order('rhythm-instruction', 'metronome-controls')).toBeTruthy();
		expect(order('metronome-controls', 'rhythm-reveal')).toBeTruthy();
	});

	it('resets the correction mode to off when another exercise is opened', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		await open('12', '64');
		await fireEvent.click(screen.getByTestId('rhythm-reveal-on'));
		expect(screen.getByTestId('rhythm-reveal-on')).toHaveAttribute('aria-pressed', 'true');
		await fireEvent.click(screen.getByTestId('homework-next'));
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.12 · No.65');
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

	it('opens an exercise from a shortcut, and the list remembers where you were after Back', async () => {
		render(HomeworkPage);
		await fireEvent.click(screen.getByTestId('pick-8-4'));
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.8 · No.4');
		await fireEvent.click(screen.getByTestId('homework-back'));
		expect(screen.getByTestId('homework-page')).toHaveValue('8');
		expect(screen.getByTestId('homework-exercise')).toHaveValue('4');
		expect(screen.getByTestId('pick-8-4').className).toContain('ps-button--primary');
		expect(screen.getByTestId('pick-8-3').className).toContain('ps-button--ghost');
	});

	it('swaps the catalog when the book changes', async () => {
		render(HomeworkPage);
		await open('7', '1');
		await fireEvent.click(screen.getByTestId('homework-back'));
		await fireEvent.click(screen.getByTestId('kind-rhythm'));
		expect(screen.queryByTestId('homework-exercise-view')).toBeNull();
		expect(screen.getByTestId('pick-13-67')).toBeInTheDocument();
		expect(screen.getByTestId('homework-book')).toHaveTextContent('Etude du rythme');
		expect(screen.getByTestId('kind-rhythm')).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByTestId('kind-reading')).toHaveAttribute('aria-pressed', 'false');
		// the reading exercise opened last is not highlighted in the rhythm list
		expect(screen.getByTestId('pick-13-67').className).toContain('ps-button--ghost');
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

	it('clears the URL when Back returns to the list', async () => {
		render(HomeworkPage);
		await open('7', '1');
		await fireEvent.click(screen.getByTestId('homework-back'));
		expect(String(replaceStateMock.mock.calls.at(-1)![0])).toBe('?');
	});

	it('opens the exercise named in the URL on load', async () => {
		window.history.replaceState({}, '', '/homework?book=rhythm&page=4&ex=17');
		render(HomeworkPage);
		await Promise.resolve();
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.4 · No.17');
		expect(screen.getByTestId('rhythm-drill')).toBeInTheDocument();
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
		expect(screen.getByTestId('homework-exercise-title')).toHaveTextContent('p.7 · n°1');
		expect(screen.getByTestId('homework-exercise-title')).toHaveAttribute('aria-label', 'Page 7 du PDF, exercice 1');
	});
});
