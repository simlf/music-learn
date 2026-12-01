import { beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (e: { note: { number: number } }) => void;
const inputs = new Map<string, { addListener: ReturnType<typeof vi.fn>; removeListener: ReturnType<typeof vi.fn> }>();
vi.mock('./webmidi', () => ({
	activeInput: (id: string) => inputs.get(id) ?? null
}));

const { listenNotes } = await import('./noteStream');

function fakeInput() {
	const listeners: Handler[] = [];
	return {
		listeners,
		addListener: vi.fn((_type: string, h: Handler) => listeners.push(h)),
		removeListener: vi.fn((_type: string, h: Handler) => {
			const i = listeners.indexOf(h);
			if (i >= 0) listeners.splice(i, 1);
		})
	};
}

beforeEach(() => inputs.clear());

describe('listenNotes', () => {
	it('reports the MIDI number of every note-on', () => {
		const input = fakeInput();
		inputs.set('piano', input);
		const seen: number[] = [];
		listenNotes('piano', (m) => seen.push(m));
		expect(input.addListener).toHaveBeenCalledWith('noteon', expect.any(Function));
		input.listeners[0]({ note: { number: 60 } });
		input.listeners[0]({ note: { number: 67 } });
		expect(seen).toEqual([60, 67]);
	});

	it('stops listening when the returned function is called', () => {
		const input = fakeInput();
		inputs.set('piano', input);
		const stop = listenNotes('piano', () => {});
		stop();
		expect(input.removeListener).toHaveBeenCalledWith('noteon', expect.any(Function));
		expect(input.listeners).toHaveLength(0);
	});

	it('is a harmless no-op when the input is not there', () => {
		const stop = listenNotes('missing', () => {});
		expect(() => stop()).not.toThrow();
	});

	it('does not throw if the device vanished before detaching', () => {
		const input = fakeInput();
		input.removeListener.mockImplementation(() => {
			throw new Error('gone');
		});
		inputs.set('piano', input);
		const stop = listenNotes('piano', () => {});
		expect(() => stop()).not.toThrow();
	});
});
