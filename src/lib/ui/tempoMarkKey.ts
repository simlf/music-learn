import type { MessageKey } from '$lib/i18n/locale.svelte';
import type { TempoMarkId } from '$lib/practice/sitIn';

/** The message key naming each tempo mark, listed so the unused-key check sees every one used. */
export const TEMPO_MARK_KEY: Record<TempoMarkId, MessageKey> = {
	ballad: 'sitin.tempo.ballad',
	medium: 'sitin.tempo.medium',
	up: 'sitin.tempo.up'
};
