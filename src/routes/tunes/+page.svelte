<script lang="ts">
	import { onMount } from 'svelte';
	import SetSlots from '$lib/components/SetSlots.svelte';
	import SongManager from '$lib/components/SongManager.svelte';
	import { joinSetFromDeck } from '$lib/practice/joinSet';
	import { readSet } from '$lib/practice/songSet';
	import { listSongs, type Song } from '$lib/practice/songs';
	import { t } from '$lib/i18n/locale.svelte';

	/**
	 * Tunes: every saved tune with its ink count and tempo marks, one of them
	 * on the stand (the tune Today plays), the set of up to three finished tunes,
	 * and the manager's add, edit and preset shelf.
	 */

	let setTunes = $state<Song[]>([]);

	function refresh(): void {
		const songs = listSongs();
		setTunes = readSet(songs).flatMap((id) => songs.find((song) => song.id === id) ?? []);
	}

	onMount(() => {
		refresh();
		void joinSetFromDeck().then(refresh);
	});
</script>

<main class="bg-paper text-ink min-h-screen px-2 py-8 font-sans sm:px-8">
	<h1 class="text-heading font-bold" data-testid="tunes-title">{t('nav.tunes')}</h1>
	<SetSlots tunes={setTunes} />
	<SongManager heading={false} />
</main>
