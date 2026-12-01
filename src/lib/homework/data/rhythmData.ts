/**
 * Handpicked, hand-transcribed rhythm exercises from Georges Dandelot,
 * "Etude du rythme", Cahier 1 (Mesures simples), Alphonse Leduc. Only the
 * rhythm is kept as data; the scan is not shipped (the book is still under
 * copyright in most places). All exercises there are written on one pitch, so
 * pitch is not stored at all. The drill engraves this rhythm as one-line
 * rhythmic notation (`rhythmLayout.ts`) and runs a metronome under it; it never
 * plays the rhythm back, and only an opt-in correction mode shows where the
 * pulse falls in it. The bars are kept so the transcription stays checkable
 * (a test sums every bar).
 *
 * `page` is the PDF page index (the physical page in a PDF preview), not the
 * printed page number (printed = PDF index - 1).
 *
 * DATA FORMAT (the contract an automatic extractor can fill later):
 *  - `timeSignature`: the signature at the start, e.g. "2/4".
 *  - `measures`: one string per bar. Notes are separated by spaces.
 *      note token = [r]<value>[.][~]
 *        r      optional prefix: a rest
 *        value  w whole, h half, q quarter, e eighth, s sixteenth
 *        .      optional dot (x1.5)
 *        ~      optional suffix: tied to the next note (the next note is not
 *               struck again), also across the barline
 *    A bar may start with "@3/4 " to change the time signature from that bar
 *    on (exercises 21 to 24 mix signatures).
 *  - Every bar must add up to its time signature; a test enforces it.
 */
export interface RhythmExercise {
	book: 'etude-du-rythme-1';
	page: number;
	number: number;
	timeSignature: string;
	measures: string[];
}

const rep = (bar: string, n: number): string[] => Array.from({ length: n }, () => bar);

export const RHYTHM_EXERCISES: RhythmExercise[] = [
	{
		book: 'etude-du-rythme-1',
		page: 2,
		number: 1,
		timeSignature: '2/4',
		measures: rep('q q', 10)
	},
	{
		book: 'etude-du-rythme-1',
		page: 2,
		number: 2,
		timeSignature: '4/4',
		measures: rep('q q q q', 7)
	},
	{
		book: 'etude-du-rythme-1',
		page: 2,
		number: 3,
		timeSignature: '3/4',
		measures: rep('q q q', 9)
	},
	{
		book: 'etude-du-rythme-1',
		page: 2,
		number: 4,
		timeSignature: '2/4',
		measures: rep('h', 10)
	},
	{
		book: 'etude-du-rythme-1',
		page: 2,
		number: 5,
		timeSignature: '4/4',
		measures: rep('h h', 7)
	},
	{
		book: 'etude-du-rythme-1',
		page: 2,
		number: 6,
		timeSignature: '2/4',
		measures: ['q q', 'q q', 'h', 'h', 'q q', 'h', 'h', 'q q', 'h', 'q q', 'q q', 'h']
	},
	{
		book: 'etude-du-rythme-1',
		page: 3,
		number: 7,
		timeSignature: '4/4',
		measures: ['q q q q', 'h h', 'q q q q', 'h q q', 'h h', 'q q h', 'h q q', 'q q q q', 'h h']
	},
	{
		book: 'etude-du-rythme-1',
		page: 3,
		number: 8,
		timeSignature: '3/4',
		measures: ['q q q', 'q q q', 'h q', 'h q', 'q h', 'q h', 'q q q', 'q h', 'h q', 'q q q']
	},
	{
		book: 'etude-du-rythme-1',
		page: 3,
		number: 9,
		timeSignature: '4/4',
		measures: ['h h', 'h h', 'w', 'w', 'h h', 'w', 'h h', 'w', 'w', 'h h']
	},
	{
		book: 'etude-du-rythme-1',
		page: 3,
		number: 10,
		timeSignature: '4/4',
		measures: ['q q q q', 'h h', 'w', 'q q q q', 'w', 'h h', 'w', 'h q q', 'q q h', 'w']
	},
	{
		book: 'etude-du-rythme-1',
		page: 3,
		number: 11,
		timeSignature: '4/4',
		measures: ['h h', 'h q q', 'q q h', 'q h q', 'q h q', 'w', 'q q q q', 'q h q', 'h h']
	},
	{
		book: 'etude-du-rythme-1',
		page: 3,
		number: 12,
		timeSignature: '3/4',
		measures: rep('h.', 9)
	},
	{
		book: 'etude-du-rythme-1',
		page: 4,
		number: 13,
		timeSignature: '3/4',
		measures: ['q q q', 'q q q', 'h.', 'h.', 'q q q', 'h.', 'h.', 'q q q', 'h.', 'q q q']
	},
	{
		book: 'etude-du-rythme-1',
		page: 4,
		number: 14,
		timeSignature: '3/4',
		measures: ['q q q', 'h.', 'h q', 'h.', 'q h', 'q h', 'q q q', 'h q', 'q h', 'h.']
	},
	{
		book: 'etude-du-rythme-1',
		page: 4,
		number: 15,
		timeSignature: '4/4',
		measures: ['q q q q', 'h. q', 'h h', 'q h.', 'w', 'q q h', 'h. q', 'h. q', 'h q q']
	},
	{
		book: 'etude-du-rythme-1',
		page: 4,
		number: 16,
		timeSignature: '4/4',
		measures: ['q h q', 'h. q', 'h h', 'q h.', 'w', 'q q q q', 'q q h', 'h q q', 'w']
	},
	{
		book: 'etude-du-rythme-1',
		page: 4,
		number: 17,
		timeSignature: '2/4',
		measures: ['q q', 'h', 'h~', 'h', 'h~', 'q q', 'q q~', 'q q~', 'q q', 'q q', 'h']
	},
	{
		book: 'etude-du-rythme-1',
		page: 4,
		number: 18,
		timeSignature: '3/4',
		measures: ['q q q', 'h.~', 'h.', 'q q q~', 'q q q', 'h q~', 'q h', 'h.~', 'q q q~', 'q q q']
	},
	{
		book: 'etude-du-rythme-1',
		page: 5,
		number: 19,
		timeSignature: '4/4',
		measures: ['q q q q~', 'q q h~', 'q h q', 'h h~', 'h. q~', 'q q h', 'w~', 'w']
	},
	{
		book: 'etude-du-rythme-1',
		page: 5,
		number: 20,
		timeSignature: '4/4',
		measures: ['h~ q q', 'h. q', 'q q~ q q', 'q h q', 'h h~', 'q q q q~', 'q q h~', 'h h']
	},
	{
		book: 'etude-du-rythme-1',
		page: 5,
		number: 21,
		timeSignature: '2/4',
		measures: [
			'q q',
			'h',
			'@3/4 q q q',
			'h.',
			'@4/4 q q q q',
			'@3/4 h.',
			'@2/4 h',
			'@4/4 h h',
			'@3/4 q q q',
			'@2/4 h'
		]
	},
	{
		book: 'etude-du-rythme-1',
		page: 5,
		number: 22,
		timeSignature: '4/4',
		measures: [
			'w',
			'@3/4 h.',
			'@2/4 h',
			'@4/4 q q q q',
			'@3/4 q q q',
			'@2/4 q q',
			'@3/4 h q',
			'@2/4 h',
			'@4/4 w'
		]
	},
	{
		book: 'etude-du-rythme-1',
		page: 5,
		number: 23,
		timeSignature: '3/4',
		measures: [
			'q q q',
			'h.~',
			'q q q',
			'@4/4 h h~',
			'q h q',
			'@3/4 h q',
			'@2/4 h~',
			'q q',
			'@3/4 h.'
		]
	},
	{
		book: 'etude-du-rythme-1',
		page: 5,
		number: 24,
		timeSignature: '4/4',
		measures: [
			'h. q',
			'@3/4 h q',
			'@2/4 q q~',
			'@3/4 q h~',
			'@4/4 h h',
			'@3/4 h.',
			'@2/4 h~',
			'q q',
			'@4/4 w'
		]
	},
	{
		book: 'etude-du-rythme-1',
		page: 12,
		number: 64,
		timeSignature: '3/4',
		measures: [
			'e e e e e s s',
			'e e s s s s s s e',
			'e s s s s e s s s s',
			'q q e s s',
			'e e s s e e e',
			'q q q'
		]
	},
	{
		book: 'etude-du-rythme-1',
		page: 12,
		number: 65,
		timeSignature: '4/4',
		measures: [
			's s e s s e e e q',
			'e s s e s s q s s s s',
			's s s s q e s s s s e',
			'e e e e q q',
			'rq q e s s q'
		]
	},
	{
		book: 'etude-du-rythme-1',
		page: 12,
		number: 66,
		timeSignature: '4/4',
		measures: [
			's s e rq e s s q',
			'e e re s s q re e',
			'q rq s s s s rq',
			're s s s s re s s s s e re',
			'e s s rq e e q'
		]
	},
	{
		book: 'etude-du-rythme-1',
		page: 13,
		number: 67,
		timeSignature: '3/4',
		measures: [
			'rq q re e',
			're s s e e rq',
			's s e s s re s s re',
			'e s s re s s re s s',
			'rq e. s~ e e',
			'q rq rq',
			'rq h'
		]
	}
];
