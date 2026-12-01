import { describe, expect, it } from 'vitest';
import {
	exercisesInOrder,
	exercisesOnPage,
	findExercise,
	lookupExercise,
	neighbours,
	pagesFor,
	parseCount
} from './catalog';

describe('parseCount', () => {
	it.each([
		['5', 5],
		[' 12 ', 12],
		['05', 5],
		['1', 1]
	])('accepts %j as %i', (raw, n) => expect(parseCount(raw)).toBe(n));

	it.each(['', '  ', '0', '-1', '5.5', 'abc', '5a', '12345', '٣'])('rejects %j', (raw) =>
		expect(parseCount(raw)).toBeNull()
	);
});

describe('catalog lookups', () => {
	it('lists the PDF pages that exist', () => {
		expect(pagesFor('reading')).toEqual([7, 8, 20, 34]);
		expect(pagesFor('rhythm')).toEqual([2, 3, 4, 5, 12, 13]);
	});

	it('lists the exercises on a PDF page', () => {
		expect(exercisesOnPage('reading', 7)).toEqual([1, 2]);
		expect(exercisesOnPage('reading', 34)).toEqual([7, 8]);
		expect(exercisesOnPage('rhythm', 5)).toEqual([19, 20, 21, 22, 23, 24]);
		expect(exercisesOnPage('rhythm', 12)).toEqual([64, 65, 66]);
		expect(exercisesOnPage('rhythm', 13)).toEqual([67]);
		expect(exercisesOnPage('rhythm', 99)).toEqual([]);
	});

	it('finds an exercise by PDF page and number and tags its kind', () => {
		const e = findExercise('reading', 20, 2);
		expect(e?.kind).toBe('reading');
		expect(e?.page).toBe(20);
		expect(findExercise('rhythm', 20, 2)).toBeNull();
		expect(findExercise('reading', 7, 3)).toBeNull();
	});

	it('does not look an exercise up by its printed page number', () => {
		// Rhythm 64 is printed on page 11, Manuel pratique 7 on page 32: only the PDF index opens them.
		expect(findExercise('rhythm', 11, 64)).toBeNull();
		expect(findExercise('rhythm', 12, 64)?.number).toBe(64);
		expect(findExercise('reading', 32, 7)).toBeNull();
		expect(findExercise('reading', 34, 7)?.number).toBe(7);
	});

	it('does not confuse the two books', () => {
		expect(findExercise('rhythm', 7, 1)).toBeNull();
		expect(findExercise('reading', 2, 1)).toBeNull();
	});
});

describe('lookupExercise', () => {
	it('opens an exercise from typed text', () => {
		const r = lookupExercise('rhythm', ' 5 ', '21');
		expect(r.ok && r.exercise.number).toBe(21);
	});

	it('reports unusable input', () => {
		expect(lookupExercise('reading', '', '1')).toEqual({ ok: false, reason: 'bad-input' });
		expect(lookupExercise('reading', '7', 'x')).toEqual({ ok: false, reason: 'bad-input' });
	});

	it('reports an unknown page', () => {
		expect(lookupExercise('reading', '9', '1')).toEqual({ ok: false, reason: 'no-page' });
	});

	it('reports an unknown exercise with what does exist on that page', () => {
		expect(lookupExercise('reading', '8', '9')).toEqual({
			ok: false,
			reason: 'no-exercise',
			available: [3, 4]
		});
	});
});

describe('book order and neighbours', () => {
	it('lists a book in page then exercise order', () => {
		expect(exercisesInOrder('reading').map((e) => `${e.page}.${e.number}`)).toEqual([
			'7.1', '7.2', '8.3', '8.4', '20.1', '20.2', '34.7', '34.8'
		]);
	});

	it('gives the exercises either side, crossing pages', () => {
		const mid = neighbours('reading', 8, 4);
		expect([mid.prev?.number, mid.next?.number]).toEqual([3, 1]);
		expect([mid.prev?.page, mid.next?.page]).toEqual([8, 20]);
	});

	it('has no previous at the start of the book and no next at the end', () => {
		expect(neighbours('reading', 7, 1).prev).toBeNull();
		expect(neighbours('reading', 7, 1).next?.number).toBe(2);
		expect(neighbours('reading', 34, 8).next).toBeNull();
	});

	it('returns nothing for an exercise that is not in the book, and never crosses books', () => {
		expect(neighbours('reading', 99, 1)).toEqual({ prev: null, next: null });
		expect(neighbours('rhythm', 7, 1)).toEqual({ prev: null, next: null });
	});
});
