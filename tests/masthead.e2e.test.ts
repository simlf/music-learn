import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../src/lib/i18n/locale.svelte';

// +layout.svelte reads `page` from $app/state to mark the active
// nav link. That state is populated by the real SvelteKit client router at
// runtime, which isn't present when rendering +layout.svelte standalone here
// - so it's mocked with a minimal stub exposing just the `url`
// shape the masthead's active-link check reads (`page.url.pathname`). Kept
// in its own file (not tests/drills.e2e.test.ts) to avoid file contention
// per 09-06's plan.
vi.mock('$app/state', () => ({
	page: { url: new URL('http://localhost/') }
}));

const { default: RootLayout } = await import('../src/routes/+layout.svelte');
const { default: LocaleToggle } = await import('../src/lib/components/LocaleToggle.svelte');
const { default: MidiStatus } = await import('../src/lib/components/MidiStatus.svelte');

/**
 * jsdom does not evaluate media queries, so +layout.svelte's desktop
 * masthead nav AND the phone-only bottom-tab-bar render simultaneously
 * (Phase 23 1A) - Lookup/Practice/Learn/Progress and the LocaleToggle exist
 * twice in the DOM. Every query below that would otherwise be ambiguous is
 * scoped via `within(getByTestId('masthead'))` to resolve the desktop copy.
 *
 * Phase 30 (HUB-01): nav cutover from 10 flat links to 4 hubs; the phone
 * "More" bottom sheet is removed entirely.
 */

describe('masthead responsive nav (front-door redesign: Today, Tunes, Book)', () => {
	it('exposes Today, Tunes and Book links, a Find a chord field and a settings button', () => {
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		const masthead = within(screen.getByTestId('masthead'));

		expect(masthead.getByRole('link', { name: 'Today' })).toHaveAttribute('href', '/');
		expect(masthead.getByRole('link', { name: 'Tunes' })).toHaveAttribute('href', '/tunes');
		expect(masthead.getByRole('link', { name: 'Book' })).toHaveAttribute('href', '/learn');
		expect(masthead.getAllByRole('link')).toHaveLength(4);
		expect(masthead.getByTestId('find-chord')).toBeInTheDocument();
		expect(masthead.getByRole('link', { name: 'Open settings' })).toHaveAttribute('href', '/settings');
	});
});

/**
 * MIDI-04's negative half. THE POSITIVE CONTROL THAT MAKES THIS MEAN ANYTHING
 * LIVES IN `tests/mastheadMidiDetection.test.ts` (WR-09) - read the two
 * together or neither proves what it claims.
 *
 * On its own this assertion is nearly vacuous: `midi.svelte.ts`'s initial state
 * is ALREADY `{ kind: 'unsupported' }`, so it would still hold if `initMidi()`
 * were deleted, if `midiUnsupportedReason()` always returned null, or if the
 * whole feature-detect branch were inverted. It proves the DEFAULT, not the
 * detection. The companion file asserts the chip DOES appear when
 * `requestMIDIAccess` exists, which can only happen if the detect-and-init path
 * actually runs.
 *
 * Why a separate file rather than a second case here: `initMidi()` is
 * once-per-module-load by design, so the two cases need two virgin module
 * graphs. `vi.resetModules()` + re-import cannot deliver that in-file, because
 * the re-imported layout binds to a SECOND `svelte` instance and mounting it
 * with this file's `render` throws `effect_orphan`. Vitest already isolates
 * per file, so one file per case is the mechanism that works.
 */
describe('MidiStatus renders no MIDI chrome on a Web-MIDI-unsupported browser (MIDI-04)', () => {
	it('renders no midi-status element in the layout in jsdom (no navigator.requestMIDIAccess, a faithful stand-in for Safari/iOS)', () => {
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		// The chip now lives in settings; the layout's initMidi() still decides what it shows.
		render(MidiStatus);

		expect(screen.queryByTestId('midi-status')).not.toBeInTheDocument();
	});
});

describe('EN|FR toggle live-flips the nav (I18N-01/02)', () => {
	afterEach(() => {
		cleanup();
		setLocale('en');
	});

	it('defaults to English nav labels with the brand unchanged', () => {
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		const masthead = within(screen.getByTestId('masthead'));

		expect(masthead.getByRole('link', { name: 'Today' })).toBeInTheDocument();
		expect(masthead.getByRole('link', { name: 'Book' })).toBeInTheDocument();
		expect(screen.getByText('Music Learn')).toBeInTheDocument();
	});

	it('flips the nav to French live when the FR segment (now in settings) is clicked, keeping the brand unchanged', async () => {
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		render(LocaleToggle);
		const masthead = within(screen.getByTestId('masthead'));

		await fireEvent.click(screen.getByRole('button', { name: /français/i }));

		expect(masthead.getByRole('link', { name: "Aujourd'hui" })).toBeInTheDocument();
		expect(masthead.getByRole('link', { name: 'Livre' })).toBeInTheDocument();
		expect(screen.getByText('Music Learn')).toBeInTheDocument();
	});
});

describe('bottom tab bar (3 tabs: Today, Tunes, Book; no More button)', () => {
	afterEach(() => {
		cleanup();
		setLocale('en');
	});

	it('renders Today/Tunes/Book links and no More button', () => {
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		const bar = within(screen.getByTestId('bottom-tab-bar'));

		expect(bar.getByRole('link', { name: 'Today' })).toHaveAttribute('href', '/');
		expect(bar.getByRole('link', { name: 'Tunes' })).toHaveAttribute('href', '/tunes');
		expect(bar.getByRole('link', { name: 'Book' })).toHaveAttribute('href', '/learn');
		expect(bar.getAllByRole('link')).toHaveLength(3);
		expect(bar.queryByRole('button', { name: 'More' })).not.toBeInTheDocument();
	});

	it('resolves each of the 3 tabs by accessible name even though the visible micro-label may be clipped (24-02, sketch 015-B)', () => {
		// This is the load-bearing accessibility regression test: each tab's
		// accessible name comes from an explicit aria-label (Task 1), not from
		// the 11px .bottom-tab-bar__label text node, which may ellipsis-truncate
		// in French. Resolving these queries at all proves the aria-label
		// wiring survives label truncation.
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		const bar = within(screen.getByTestId('bottom-tab-bar'));

		expect(bar.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-label', 'Today');
		expect(bar.getByRole('link', { name: 'Tunes' })).toHaveAttribute('aria-label', 'Tunes');
		expect(bar.getByRole('link', { name: 'Book' })).toHaveAttribute('aria-label', 'Book');
	});

	it('resolves the FR accessible names live after the locale flip (24-02, I18N-01/02)', async () => {
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		render(LocaleToggle);
		await fireEvent.click(screen.getByRole('button', { name: /français/i }));

		const bar = within(screen.getByTestId('bottom-tab-bar'));
		expect(bar.getByRole('link', { name: "Aujourd'hui" })).toHaveAttribute('href', '/');
		expect(bar.getByRole('link', { name: 'Morceaux' })).toHaveAttribute('href', '/tunes');
		expect(bar.getByRole('link', { name: 'Livre' })).toHaveAttribute('href', '/learn');
		expect(bar.queryByRole('button', { name: 'Plus' })).not.toBeInTheDocument();
	});

	it('renders each tab item as an icon plus an 11px micro-label (24-02, sketch 015-B)', () => {
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		const bar = within(screen.getByTestId('bottom-tab-bar'));

		const todayTab = bar.getByRole('link', { name: 'Today' });
		const icon = todayTab.querySelector('.bottom-tab-bar__icon svg');
		const label = todayTab.querySelector('.bottom-tab-bar__label');

		expect(icon).toBeTruthy();
		expect(icon).toHaveAttribute('aria-hidden', 'true');
		expect(label).toBeTruthy();
		expect(label?.textContent).toBe('Today');

		const tunesTab = bar.getByRole('link', { name: 'Tunes' });
		expect(tunesTab.querySelector('.bottom-tab-bar__icon svg')).toBeTruthy();
		expect(tunesTab.querySelector('.bottom-tab-bar__label')?.textContent).toBe('Tunes');
	});

	it('marks the active tab with the ink-fill/paper-text treatment, never vermilion', () => {
		const emptyChildren = createRawSnippet(() => ({
			render: () => '<div></div>'
		}));

		// $app/state is mocked above to http://localhost/ - Today ("/") is active.
		render(RootLayout, { params: {}, data: {}, children: emptyChildren });
		const bar = within(screen.getByTestId('bottom-tab-bar'));

		expect(bar.getByRole('link', { name: 'Today' }).className).toContain(
			'bottom-tab-bar__item--active'
		);
		expect(bar.getByRole('link', { name: 'Tunes' }).className).not.toContain(
			'bottom-tab-bar__item--active'
		);
	});
});

describe('bottom tab bar is actually hidden on desktop (CR-01, 23-REVIEW)', () => {
	/**
	 * jsdom never evaluates CSS/media queries, so no amount of
	 * render()+assert-computed-style here can catch a regression of CR-01
	 * (Svelte's unlayered scoped `<style>` beating Tailwind's layered
	 * `sm:hidden` utility). Instead this statically asserts the source of
	 * +layout.svelte's own scoped stylesheet contains an unlayered
	 * `@media (min-width: 640px) { .bottom-tab-bar { display: none; } }`
	 * rule - the actual mechanism that hides the bar on desktop, independent
	 * of the `sm:hidden` utility class which cannot be relied on alone (see
	 * CR-01's root cause: Tailwind v4 utilities live inside `@layer
	 * utilities`, which always loses to unlayered component styles).
	 */
	const __dirname = dirname(fileURLToPath(import.meta.url));
	const layoutPath = join(__dirname, '..', 'src', 'routes', '+layout.svelte');
	const source = readFileSync(layoutPath, 'utf8');

	it('declares an unconditional display:flex base rule for .bottom-tab-bar', () => {
		expect(source).toMatch(/\.bottom-tab-bar\s*\{\s*display:\s*flex;\s*\}/);
	});

	it('declares an unlayered @media (min-width: 640px) rule that turns .bottom-tab-bar off', () => {
		const desktopHideRule =
			/@media\s*\(min-width:\s*640px\)\s*\{\s*\.bottom-tab-bar\s*\{\s*display:\s*none;\s*\}\s*\}/;
		expect(source).toMatch(desktopHideRule);
	});

	it('does not wrap the desktop-hide rule in an @layer block (which Tailwind utilities would lose to)', () => {
		expect(source).not.toMatch(/@layer[^{]*\{[^}]*\.bottom-tab-bar/);
	});
});
