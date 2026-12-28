/**
 * The colour a tune takes: one of the five fixed palette entries in app.css,
 * chosen from the tune's identity so the same tune always wears the same
 * colour and neighbouring tunes usually differ. Returned as a CSS variable
 * reference to set on --color-tune.
 */
export const TUNE_COLOURS = [
	'--color-tune-blue',
	'--color-tune-plum',
	'--color-tune-brown',
	'--color-tune-petrol',
	'--color-tune-violet'
] as const;

export function tuneColour(key: string): string {
	let hash = 0;
	for (let index = 0; index < key.length; index += 1) {
		hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
	}
	return `var(${TUNE_COLOURS[hash % TUNE_COLOURS.length]})`;
}
