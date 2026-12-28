import type { LocaleDict } from './index';

/**
 * Home (Lookup) domain dictionary (I18N-02): the app's landing page, the
 * shared inspect register's idle line + semitone word, and the recent-lookup
 * chip row's accessible group heading.
 *
 * Chord symbols, the STARTER_CHORDS examples embedded in copy, the
 * {symbol}-style placeholder tokens, note letters, and interval shorthand
 * are NEVER keyed here - they render verbatim from the theory engine
 * regardless of locale (20-UI-SPEC "Chord Glyph & Symbol Immunity").
 *
 * No em dashes anywhere in this file's copy (periods/colons/commas only, per
 * the project's standing copy rule). The duo labels and the disambiguation
 * chip suffixes used to carry them; both now read with a colon, in en and fr
 * alike. French keeps its spaced colon convention (" : "), matching the
 * placeholder and third-step copy above.
 */
export const home = {
	en: {
		'home.title': 'Chord lookup',
		'home.input.placeholder': 'Type a chord: Cm7, F♯ø7, B♭maj7...',
		'home.insert.sharp': 'Insert sharp',
		'home.insert.flat': 'Insert flat',
		'home.action.stamp': 'Show',
		'home.action.hear-it': 'Hear it',
		'home.action.drill-it': 'Drill it',
		'home.empty.title': 'No chord yet',
		'home.empty.body': 'Type a symbol like Cm7 to see its notes.',
		'home.recent.heading': 'Recent lookups',
		'home.recent.chip-aria': 'Look up {symbol} again',
		'home.inspect.idle': 'Tap a key to inspect it.',
		'home.inspect.semitones.singular': 'semitone',
		'home.inspect.semitones.plural': 'semitones',
		'home.why.toggle': 'Why these notes?',
		'home.why.third-step':
			'is a {QUALITY}: {SEMI} semitones above {ROOT}. A third always spans three letter names, {ROOT} up to {DEGREE}, so those {SEMI} semitones get spelled with the letter {DEGREE} and whatever accidental that takes.',
		'home.why.number-vs-quality':
			'The number counts letter names. The quality counts half steps.',
		'home.why.key-signature':
			'builds the chord from the root using its own interval formula. The scale/key signature does not impose accidentals here.',
		'home.why.duo-heading': 'Do not mix up:',
		'home.why.duo-minor-label': 'minor: low third',
		'home.why.duo-major-label': 'major: high third',
		'home.why.duo-closing': 'The key of the scale never changes the notes of the symbol.',
		'home.why.escape-hatch-prefix': 'See',
		'home.disambig.heading-prefix': '"',
		'home.disambig.heading-suffix': '" is ambiguous',
		'home.disambig.body': 'Casing matters in chord symbols:',
		'home.disambig.chip-minor-prefix': '',
		'home.disambig.chip-minor-suffix': ': minor',
		'home.disambig.chip-major-prefix': '',
		'home.disambig.chip-major-suffix': ': major',
		'home.slash.explain':
			'The slash means {BASS} is the lowest note: play {CHORD} with {BASS} at the bottom.',
		'home.mic.label': 'Mic check',
		'home.mic.heading': 'Check it on your piano',
		'home.mic.intro':
			'Play the chord on a piano near this device. The microphone confirms it.',
		'home.mic.fifthNote':
			'The fifth is not checked: the microphone cannot hear it apart from the root.',
		'home.mic.start': 'Start listening',
		'home.mic.requesting': 'Asking for microphone access...',
		'home.mic.stop': 'Stop listening',
		'home.mic.status-waiting': 'Listening. Play the chord.',
		'home.mic.status-missing': 'Not yet. Missing {NOTES}.',
		'home.mic.status-extra': 'Not yet. Extra {NOTE}.',
		'home.mic.status-holding': 'Almost. Hold it: {RUN} of {STABILITY}.',
		'home.mic.status-confirmed': 'Yes. That is the chord.',
		'home.mic.status-muted': 'Paused while the app plays its own sound.',
		'home.mic.hearing-prefix': 'Hearing:',
		'home.mic.hearing-none': 'nothing yet',
		'home.mic.unavailable-unsupported':
			'Microphone check needs a browser with microphone support, such as Chrome or Firefox.',
		'home.mic.unavailable-insecure':
			'Microphone check needs a secure connection: https, or http://localhost during development.',
		'home.mic.unavailable-permission-denied':
			"Microphone access was denied. Allow it in the browser's site settings to use this check.",
		'home.mic.unavailable-no-device': 'No microphone was found on this device.',
		'home.mic.unavailable-unknown': 'The microphone could not be started. Try again in a moment.'
	},
	fr: {
		'home.title': "Recherche d'accord",
		'home.input.placeholder': 'Tapez un accord : Cm7, F♯ø7, B♭maj7...',
		'home.insert.sharp': 'Insérer un dièse',
		'home.insert.flat': 'Insérer un bémol',
		'home.action.stamp': 'Voir',
		'home.action.hear-it': 'Écouter',
		'home.action.drill-it': "S'entraîner",
		'home.empty.title': "Pas encore d'accord",
		'home.empty.body':
			'Tape un symbole comme Cm7 pour voir ses notes.',
		'home.recent.heading': 'Recherches récentes',
		'home.recent.chip-aria': 'Rechercher {symbol} à nouveau',
		'home.inspect.idle': "Touche une note pour l'inspecter.",
		'home.inspect.semitones.singular': 'demi-ton',
		'home.inspect.semitones.plural': 'demi-tons',
		'home.why.toggle': 'Pourquoi ces notes ?',
		'home.why.third-step':
			"= {QUALITY} : {SEMI} demi-tons au-dessus de {ROOT}. Une tierce enjambe toujours trois noms de notes, de {ROOT} à {DEGREE}, donc ces {SEMI} demi-tons s'écrivent forcément sur la lettre {DEGREE}, avec l'altération qu'il faut.",
		'home.why.number-vs-quality':
			'Le chiffre compte les noms de notes. La qualité compte les demi-tons.',
		'home.why.key-signature':
			"construit l'accord depuis la fondamentale avec sa propre formule d'intervalles. La gamme (la clé) n'impose rien ici.",
		'home.why.duo-heading': 'Ne pas confondre :',
		'home.why.duo-minor-label': 'mineur : tierce basse',
		'home.why.duo-major-label': 'majeur : tierce haute',
		'home.why.duo-closing': "La clé de la gamme ne change pas les notes du symbole.",
		'home.why.escape-hatch-prefix': 'Voir',
		'home.disambig.heading-prefix': '«',
		'home.disambig.heading-suffix': '» est ambigu',
		'home.disambig.body': 'La casse compte dans les symboles d’accords :',
		'home.disambig.chip-minor-prefix': '',
		'home.disambig.chip-minor-suffix': ': mineur',
		'home.disambig.chip-major-prefix': '',
		'home.disambig.chip-major-suffix': ': majeur',
		'home.slash.explain':
			'La barre oblique indique que {BASS} est la note la plus basse : jouez {CHORD} en plaçant {BASS} en bas.',
		'home.mic.label': 'Vérif micro',
		'home.mic.heading': 'Vérifier au piano',
		'home.mic.intro':
			'Joue l’accord sur un piano près de cet appareil. Le microphone confirme.',
		'home.mic.fifthNote':
			'La quinte n’est pas vérifiée : le microphone ne la distingue pas de la fondamentale.',
		'home.mic.start': 'Commencer à écouter',
		'home.mic.requesting': "Demande d'accès au microphone...",
		'home.mic.stop': "Arrêter l'écoute",
		'home.mic.status-waiting': "En écoute. Jouez l'accord.",
		'home.mic.status-missing': 'Pas encore. Il manque {NOTES}.',
		'home.mic.status-extra': 'Pas encore. En trop : {NOTE}.',
		'home.mic.status-holding': 'Presque. Tenez : {RUN} sur {STABILITY}.',
		'home.mic.status-confirmed': "Oui. C'est le bon accord.",
		'home.mic.status-muted': "En pause pendant que l'application joue son propre son.",
		'home.mic.hearing-prefix': 'Entendu :',
		'home.mic.hearing-none': "rien pour l'instant",
		'home.mic.unavailable-unsupported':
			'La vérification au micro nécessite un navigateur compatible, comme Chrome ou Firefox.',
		'home.mic.unavailable-insecure':
			'La vérification au micro nécessite une connexion sécurisée : https, ou http://localhost en développement.',
		'home.mic.unavailable-permission-denied':
			"L'accès au microphone a été refusé. Autorisez-le dans les réglages du site de votre navigateur pour utiliser ce test.",
		'home.mic.unavailable-no-device': 'Aucun microphone trouvé sur cet appareil.',
		'home.mic.unavailable-unknown': "Le microphone n'a pas pu démarrer. Réessayez dans un instant."
	}
} satisfies LocaleDict;
