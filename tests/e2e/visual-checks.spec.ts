import { expect, test, type Page } from '@playwright/test';
import { DESKTOP, HUBS, PHONE, SCREENSHOT_DIR, skipPlacement } from './helpers';

/**
 * Automates what a browser can show of the two visual checks still owed to a
 * human eye: the v2.2 hub accent/layout pass and the bass ink-ring on the
 * inversion keyboard. Computed assertions catch regressions; the screenshots
 * (gitignored, SCREENSHOT_DIR) are what the owner confirms by eye.
 */

/** Parses "rgb(r, g, b)" / "rgba(r, g, b, a)" into 0-255 channels. */
function channels(css: string): [number, number, number] {
	const m = css.match(/[\d.]+/g);
	if (!m || m.length < 3) throw new Error(`unparseable colour: ${css}`);
	return [Number(m[0]), Number(m[1]), Number(m[2])];
}

function luminance([r, g, b]: [number, number, number]): number {
	const lin = (c: number) => {
		const s = c / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a: string, b: string): number {
	const [hi, lo] = [luminance(channels(a)), luminance(channels(b))].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

async function tokenColour(page: Page, token: string): Promise<string> {
	return page.evaluate((name) => {
		const probe = document.createElement('div');
		probe.style.color = `var(${name})`;
		document.body.appendChild(probe);
		const value = getComputedStyle(probe).color;
		probe.remove();
		return value;
	}, token);
}

for (const [label, viewport] of [
	['phone', PHONE],
	['desktop', DESKTOP]
] as const) {
	test.describe(`hub accent and layout at ${label} width`, () => {
		test.use({ viewport });

		test(`the active nav item is ink on paper and the Practice start button is vermilion (${label})`, async ({
			page
		}) => {
			// app.css reserves vermilion for practice reward/warning; the nav's active item is ink fill.
			await skipPlacement(page);
			for (const hub of HUBS) {
				await page.goto(hub.path);
				await expect(page.getByRole('heading', { level: 1, name: hub.heading })).toBeVisible();
				const selector =
					label === 'phone' ? '.bottom-tab-bar__item--active' : '.masthead__link--active';
				const active = page.locator(selector).first();
				await expect(active, `${hub.path} has an active nav item`).toBeVisible();
				const inkColour = await tokenColour(page, '--color-ink');
				const bg = await active.evaluate((el) => getComputedStyle(el).backgroundColor);
				if (label === 'phone') {
					expect(bg.replace(/\s/g, ''), `${hub.path} active tab fill`).toBe(
						inkColour.replace(/\s/g, '')
					);
				}
				if (hub.name === 'practice') {
					const start = page.getByRole('button', { name: 'Start practice' });
					await expect(start).toBeVisible();
					const vermilion = await tokenColour(page, '--color-vermilion');
					const fill = await start.evaluate((el) => getComputedStyle(el).backgroundColor);
					expect(fill.replace(/\s/g, ''), 'Start practice fill').toBe(vermilion.replace(/\s/g, ''));
				}
				await page.screenshot({
					path: `${SCREENSHOT_DIR}/hub-accent-${label}-${hub.name}.png`,
					// A fixed tab bar would float mid-page in a full-page phone capture.
					fullPage: label === 'desktop'
				});
			}
		});
	});
}

test.describe('bass ink-ring over interval-coloured keys', () => {
	test.use({ viewport: PHONE, deviceScaleFactor: 2 });

	/*
	 * The ring is drawn on the bass key itself (inset outline), so its backdrop is
	 * that key's own role fill. The real bassHint surfaces only show it in
	 * practice stages a mature chord never reaches, so this applies the shipped
	 * ring class to each role-coloured key of a real Lookup chord, one at a time,
	 * and measures the real computed colours.
	 */
	test('the ink ring and B badge read on every interval fill', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('heading', { level: 1, name: 'Chord lookup' }).waitFor();
		await page.getByRole('textbox').fill('Cmaj7');
		await page.getByRole('button', { name: /stamp/i }).click();
		await page.locator('.piano-keyboard__key--root').first().waitFor();
		const roles = ['root', 'third', 'fifth', 'seventh'] as const;
		const inkColour = await tokenColour(page, '--color-ink');

		const probe = await page.evaluate(async (roleList) => {
			const out: Record<string, { found: boolean }> = {};
			for (const r of roleList) {
				out[r] = { found: document.querySelector(`.piano-keyboard__key--${r}`) !== null };
			}
			return out;
		}, [...roles]);
		test.info().annotations.push({ type: 'roles-on-lookup', description: JSON.stringify(probe) });
		const present = roles.filter((r) => probe[r].found);
		expect(present.length, 'Lookup shows coloured chord keys for Cmaj7').toBeGreaterThan(0);

		for (const role of present) {
			const key = page.locator(`.piano-keyboard__key--${role}`).first();
			await key.evaluate((el) => {
				el.classList.add('piano-keyboard__key--bass-ring');
				el.setAttribute('data-bass', 'B');
			});
			const m = await key.evaluate((el) => {
				const s = getComputedStyle(el);
				const b = getComputedStyle(el, '::after');
				return {
					w: s.outlineWidth,
					c: s.outlineColor,
					fill: s.backgroundColor,
					bfg: b.color,
					bbg: b.backgroundColor
				};
			});
			expect(m.w).toBe('3px');
			expect(m.c.replace(/\s/g, '')).toBe(inkColour.replace(/\s/g, ''));
			test.info().annotations.push({
				type: `ring-on-${role}`,
				description: `ink on ${m.fill}: ${ratio(m.c, m.fill).toFixed(2)}:1; badge ${ratio(m.bfg, m.bbg).toFixed(2)}:1`
			});
			expect(ratio(m.bfg, m.bbg), `${role}: B badge text`).toBeGreaterThanOrEqual(4.5);
			expect(ratio(m.c, m.fill), `${role}: ink ring on ${m.fill}`).toBeGreaterThanOrEqual(3);
			await page.locator('.piano-keyboard').first().screenshot({
				path: `${SCREENSHOT_DIR}/bass-ring-on-${role}.png`
			});
			await key.evaluate((el) => {
				el.classList.remove('piano-keyboard__key--bass-ring');
				el.removeAttribute('data-bass');
			});
		}
	});
});
