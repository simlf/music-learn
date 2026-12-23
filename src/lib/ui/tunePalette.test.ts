import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Source: MUL-24's approved plan, look-foundation: "each tune takes one colour
// from a short fixed palette kept clear of the four chord-tone colours" and
// "text contrast meets WCAG AA". The palette and the tones are read from
// src/app.css, the single owner of every colour value.
const css = readFileSync(resolve(process.cwd(), 'src/app.css'), 'utf8');

function token(name: string): string {
	const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
	if (!match) throw new Error(`--color-${name} missing from app.css`);
	return match[1].toLowerCase();
}

function channels(hex: string): [number, number, number] {
	return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
	const [r, g, b] = channels(hex).map((v) => {
		const c = v / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

const PALETTE = ['blue', 'plum', 'brown', 'petrol', 'violet'].map((n) => token(`tune-${n}`));
const TONES = ['root', 'third', 'fifth', 'seventh'].map(token);

describe('tune palette', () => {
	it('keeps the four chord-tone colours at their fixed values', () => {
		expect(TONES).toEqual(['#c8502e', '#3e7d6b', '#a89a7f', '#f0c948']);
	});

	it.each(PALETTE)('%s carries white text at WCAG AA', (colour) => {
		expect(contrast(colour, token('on-tune'))).toBeGreaterThanOrEqual(4.5);
	});

	// A tune colour is dark; the tones are mid or light. A 1.5:1 luminance gap
	// keeps a filled bar from ever being read as a chord tone.
	it.each(PALETTE)('%s stays clear of every chord-tone colour', (colour) => {
		for (const tone of TONES) expect(contrast(colour, tone)).toBeGreaterThanOrEqual(1.5);
	});

	it('has distinct entries', () => {
		expect(new Set(PALETTE).size).toBe(PALETTE.length);
	});
});

describe('body text on paper', () => {
	it('muted text clears AA on paper and on tint', () => {
		expect(contrast(token('muted'), token('paper'))).toBeGreaterThanOrEqual(4.5);
		expect(contrast(token('muted'), token('tint'))).toBeGreaterThanOrEqual(4.5);
	});

	it('vermilion text clears AA on paper', () => {
		expect(contrast(token('vermilion'), token('paper'))).toBeGreaterThanOrEqual(4.5);
	});
});
