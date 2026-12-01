import type { LocaleDict } from './index';

/**
 * Homework domain dictionary: the /homework page where the teacher's book
 * exercises are opened by PDF page and exercise number: notes to read, or a
 * metronome for a rhythm played from the book.
 *
 * IMMUNITY: note letters, octave numbers, tempo numbers and PDF page and
 * exercise numbers stay raw values, never routed through t(). `{name}`
 * placeholders are filled by the component with those immune values.
 */
export const homework = {
	en: {
		'homework.practiceLink': "Your teacher's homework",
		'homework.page.title': 'Homework',
		'homework.page.intro':
			"Type the PDF page and the exercise number from your teacher's book and it opens here: notes to read, or a metronome to play a rhythm along with. The PDF page is the page number a PDF preview shows, not the number printed on the page.",
		'homework.pending':
			'The exercises here are transcribed by hand from the books and are still waiting to be checked against them. If something looks different from your book, trust the book.',
		'homework.kind.label': 'Book',
		'homework.kind.reading': 'Note reading',
		'homework.kind.rhythm': 'Rhythm',
		'homework.book.reading': 'Dandelot, Manuel pratique (Eschig, 1928)',
		'homework.book.rhythm': 'Dandelot, Etude du rythme, cahier 1 (Leduc)',
		'homework.field.page': 'PDF page',
		'homework.field.exercise': 'Exercise',
		'homework.open': 'Open',
		'homework.error.badInput': 'Type the PDF page and the exercise as whole numbers, like 12 and 64.',
		'homework.error.noPage': 'That PDF page is not in the app yet. Pages available: {PAGES}.',
		'homework.error.noExercise':
			'PDF page {PAGE} has no such exercise here. Exercises available on that page: {EXERCISES}.',
		'homework.catalog.label': 'Available now',
		'homework.catalog.page': 'PDF page {PAGE}',
		'homework.exercise.title': 'PDF page {PAGE}, exercise {N}',

		// Metronome
		'homework.metronome.tempo': 'Tempo',
		'homework.metronome.unit': 'BPM',
		'homework.metronome.slower': 'Slower',
		'homework.metronome.faster': 'Faster',
		'homework.metronome.slider': 'Tempo in beats per minute',
		'homework.metronome.countIn': 'Count-in',
		'homework.metronome.countIn.none': 'None',
		'homework.metronome.countIn.one': '1 bar',
		'homework.metronome.countIn.two': '2 bars',

		// Rhythm drill
		'homework.rhythm.instruction':
			'Read the rhythm, then play or clap it on the pulse, in {SIGNATURE}. Nothing on the page shows where the pulse is, so you keep it yourself.',
		'homework.rhythm.notation': 'Written rhythm, {BARS} bars in {SIGNATURE}',
		'homework.rhythm.start': 'Start the metronome',
		'homework.rhythm.stop': 'Stop',
		'homework.rhythm.reveal.label': 'Correction',
		'homework.rhythm.reveal.off': 'Hidden',
		'homework.rhythm.reveal.on': 'Show the pulse on the rhythm',
		'homework.rhythm.reveal.hint':
			'Try it first. Turn this on afterwards to see where each beat falls in the written rhythm. It switches off again on every new exercise.'
	},
	fr: {
		'homework.practiceLink': 'Les devoirs de ton prof',
		'homework.page.title': 'Devoirs',
		'homework.page.intro':
			'Tape la page du PDF et le numéro de l’exercice du livre de ton prof : il s’ouvre ici, des notes à lire ou un métronome pour jouer un rythme. La page du PDF est le numéro que montre un aperçu PDF, pas celui imprimé sur la page.',
		'homework.pending':
			'Les exercices ici sont recopiés à la main depuis les livres et attendent encore d’être vérifiés avec eux. Si quelque chose diffère de ton livre, fais confiance au livre.',
		'homework.kind.label': 'Livre',
		'homework.kind.reading': 'Lecture de notes',
		'homework.kind.rhythm': 'Rythme',
		'homework.book.reading': 'Dandelot, Manuel pratique (Eschig, 1928)',
		'homework.book.rhythm': 'Dandelot, Étude du rythme, cahier 1 (Leduc)',
		'homework.field.page': 'Page du PDF',
		'homework.field.exercise': 'Exercice',
		'homework.open': 'Ouvrir',
		'homework.error.badInput':
			'Tape la page du PDF et l’exercice en nombres entiers, par exemple 12 et 64.',
		'homework.error.noPage':
			'Cette page du PDF n’est pas encore dans l’appli. Pages disponibles : {PAGES}.',
		'homework.error.noExercise':
			'La page {PAGE} du PDF n’a pas cet exercice ici. Exercices disponibles sur cette page : {EXERCISES}.',
		'homework.catalog.label': 'Disponible maintenant',
		'homework.catalog.page': 'Page {PAGE} du PDF',
		'homework.exercise.title': 'Page {PAGE} du PDF, exercice {N}',

		'homework.metronome.tempo': 'Tempo',
		'homework.metronome.unit': 'BPM',
		'homework.metronome.slower': 'Plus lent',
		'homework.metronome.faster': 'Plus vite',
		'homework.metronome.slider': 'Tempo en battements par minute',
		'homework.metronome.countIn': 'Décompte',
		'homework.metronome.countIn.none': 'Aucun',
		'homework.metronome.countIn.one': '1 mesure',
		'homework.metronome.countIn.two': '2 mesures',

		'homework.rhythm.instruction':
			'Lis le rythme, puis joue-le ou frappe-le sur la pulsation, en {SIGNATURE}. Rien sur la page ne montre où en est la pulsation : tu la tiens toi-même.',
		'homework.rhythm.notation': 'Rythme écrit, {BARS} mesures en {SIGNATURE}',
		'homework.rhythm.start': 'Lancer le métronome',
		'homework.rhythm.stop': 'Arrêter',
		'homework.rhythm.reveal.label': 'Correction',
		'homework.rhythm.reveal.off': 'Masquée',
		'homework.rhythm.reveal.on': 'Montrer la pulsation sur le rythme',
		'homework.rhythm.reveal.hint':
			'Essaie d’abord. Active-la ensuite pour voir où tombe chaque temps dans le rythme écrit. Elle se désactive à chaque nouvel exercice.'
	}
} satisfies LocaleDict;
