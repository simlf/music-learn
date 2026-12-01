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
			'Try it first. Turn this on afterwards to see where each beat falls in the written rhythm. It switches off again on every new exercise.',

		// Drill screen (an opened exercise fills the screen)
		'homework.drill.back': 'Back to the exercise list',
		'homework.drill.title': 'p.{PAGE} · No.{N}',
		'homework.drill.prev': 'Previous exercise',
		'homework.drill.next': 'Next exercise',
		'homework.drill.hint.show': 'Show the hint',
		'homework.drill.hint.hide': 'Hide the hint',
		'homework.drill.progress': 'Progress',

		// Note reading
		'homework.reading.sub.treble': 'Treble clef',
		'homework.reading.sub.bass': 'Bass clef',
		'homework.reading.sub.grand': 'Grand staff',
		'homework.reading.line': 'Line {N} of {TOTAL}',
		'homework.reading.staff': 'Staff, line {N} of {TOTAL}',
		'homework.reading.note': 'Note {N}',
		'homework.reading.page': 'Page {N} of {TOTAL}',
		'homework.reading.page.prev': 'Previous',
		'homework.reading.page.next': 'Next',
		'homework.reading.keys': 'Answer with the note name',
		'homework.reading.midi.listening': 'Play the highlighted note',
		'homework.reading.midi.chip': 'MIDI',
		'homework.reading.midi.connect': 'Connect a MIDI keyboard',
		'homework.reading.midi.connected': 'MIDI keyboard connected',
		'homework.reading.midi.toKeys': 'Keys',
		'homework.reading.answer.right': 'Right',
		'homework.reading.answer.wrong': 'Wrong, it was {NOTE}',
		'homework.reading.done.title': '{RIGHT} of {TOTAL} read right',
		'homework.reading.done.again': 'Again',
		'homework.reading.done.next': 'Next exercise',
		'homework.reading.done.list': 'Back to the list',

		// Rhythm drill header
		'homework.rhythm.sub': 'Rhythm in {SIGNATURE}'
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
			'Essaie d’abord. Active-la ensuite pour voir où tombe chaque temps dans le rythme écrit. Elle se désactive à chaque nouvel exercice.',

		'homework.drill.back': 'Retour à la liste des exercices',
		'homework.drill.title': 'p.{PAGE} · n°{N}',
		'homework.drill.prev': 'Exercice précédent',
		'homework.drill.next': 'Exercice suivant',
		'homework.drill.hint.show': 'Afficher l’indice',
		'homework.drill.hint.hide': 'Masquer l’indice',
		'homework.drill.progress': 'Progression',

		'homework.reading.sub.treble': 'Clé de sol',
		'homework.reading.sub.bass': 'Clé de fa',
		'homework.reading.sub.grand': 'Grande portée',
		'homework.reading.line': 'Ligne {N} sur {TOTAL}',
		'homework.reading.staff': 'Portée, ligne {N} sur {TOTAL}',
		'homework.reading.note': 'Note {N}',
		'homework.reading.page': 'Page {N} sur {TOTAL}',
		'homework.reading.page.prev': 'Précédente',
		'homework.reading.page.next': 'Suivante',
		'homework.reading.keys': 'Réponds avec le nom de la note',
		'homework.reading.midi.listening': 'Joue la note en surbrillance',
		'homework.reading.midi.chip': 'MIDI',
		'homework.reading.midi.connect': 'Connecter un clavier MIDI',
		'homework.reading.midi.connected': 'Clavier MIDI connecté',
		'homework.reading.midi.toKeys': 'Touches',
		'homework.reading.answer.right': 'Juste',
		'homework.reading.answer.wrong': 'Faux, c’était {NOTE}',
		'homework.reading.done.title': '{RIGHT} sur {TOTAL} lues juste',
		'homework.reading.done.again': 'Encore',
		'homework.reading.done.next': 'Exercice suivant',
		'homework.reading.done.list': 'Retour à la liste',

		'homework.rhythm.sub': 'Rythme en {SIGNATURE}'
	}
} satisfies LocaleDict;
