<script lang="ts">
	import SongManager from '$lib/components/SongManager.svelte';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * Tunes: every saved tune with its ink count, one of them on the stand
	 * (the tune Today plays), and the manager's add, edit and preset shelf.
	 * The manager is the one that used to sit under Progress, unchanged
	 * inside; its rows gained the ink count and the stand choice.
	 */
</script>

<main class="bg-paper text-ink min-h-screen px-2 py-8 font-sans sm:px-8">
	<h1 class="text-heading font-bold" data-testid="tunes-title">{t('nav.tunes')}</h1>
	<SongManager heading={false} />
</main>
