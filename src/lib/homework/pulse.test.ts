import { describe, expect, it } from 'vitest';
import { pulseAt } from './pulse';
import { parseRhythm } from './rhythmParse';

describe('pulseAt', () => {
	const fourFour = parseRhythm('4/4', ['q q q q', 'h h']);

	it('counts beats inside the bar and wraps at the end of the exercise', () => {
		expect(pulseAt(fourFour, 0)).toMatchObject({ passBeat: 0, measure: 0, barBeats: 4, beatInBar: 0 });
		expect(pulseAt(fourFour, 3)).toMatchObject({ measure: 0, beatInBar: 3 });
		expect(pulseAt(fourFour, 4)).toMatchObject({ measure: 1, beatInBar: 0 });
		expect(pulseAt(fourFour, 8)).toMatchObject({ passBeat: 0, measure: 0, beatInBar: 0 });
		expect(pulseAt(fourFour, 8 * 5 + 6)).toMatchObject({ passBeat: 6, measure: 1, beatInBar: 2 });
	});

	it('follows a changing time signature bar by bar', () => {
		const mixed = parseRhythm('3/4', ['@3/4 q q q', '@4/4 q q q q', '@2/4 h']);
		expect(pulseAt(mixed, 2)).toMatchObject({ barBeats: 3, beatInBar: 2 });
		expect(pulseAt(mixed, 3)).toMatchObject({ measure: 1, barBeats: 4, beatInBar: 0 });
		expect(pulseAt(mixed, 7)).toMatchObject({ measure: 2, barBeats: 2, beatInBar: 0 });
		expect(pulseAt(mixed, 9)).toMatchObject({ passBeat: 0, measure: 0, barBeats: 3 });
	});
});
