import { redirect } from '@sveltejs/kit';

export const prerender = true;

/** Stats and the recall map moved behind settings; Songs became Tunes. */
export function load() {
	throw redirect(308, '/settings');
}
