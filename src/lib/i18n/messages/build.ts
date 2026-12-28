import type { LocaleDict } from './index';

/**
 * Build-domain dictionary (I18N-02, Plan 20-03): every literal BuildSession
 * (the constructable picker + step/WHY/reveal loop) and the /build page
 * render. Interval long-names themselves are NOT duplicated here - chord
 * steps read `IntervalInfo.longFr` straight from `theory/interval.ts` at
 * render time; only the SURROUNDING English words (prefixes, connectors,
 * role nouns, unit words) are keyed. Scale steps are always consecutive
 * major/minor seconds (whole/half steps), which have no existing French seed
 * in interval.ts, so `build.interval.wholeStep`/`.halfStep` introduce that
 * vocabulary here (Build's own domain, not a re-derivation of the
 * degree/quality noun-and-adjective machinery already in interval.ts).
 */
export const build = {
	en: {
		'build.kind.chords': 'Chords',
		'build.kind.scales': 'Scales',
		'build.aria.kindGroup': 'Build kind',

		'build.caption.root': 'Root',
		'build.caption.quality': 'Quality',
		'build.caption.tonic': 'Tonic',

		'build.word.major': 'major',

		'build.quality.minor': 'minor',
		'build.quality.diminished': 'diminished',
		'build.quality.major7': 'major 7th',
		'build.quality.minor7': 'minor 7th',
		'build.quality.dominant7': 'dominant 7th',
		'build.quality.halfDiminished': 'half-diminished',
		'build.quality.diminished7': 'diminished 7th',

		'build.step.step': 'Step',
		'build.step.of': 'of',
		'build.step.chordsPrefix': 'Stack a',
		'build.step.chordsInfix': 'up from',
		'build.step.scalesPrefix': 'Take a',
		'build.step.scalesInfix': 'up from',

		'build.interval.wholeStep': 'whole step',
		'build.interval.halfStep': 'half step',

		'build.why.chordsPrefix': "That's the",
		'build.why.chordsInfix': 'of',
		'build.why.scalesPrefix': "That's degree",
		'build.why.scalesInfix': 'of',

		'build.role.root': 'root',
		'build.role.second': 'second',
		'build.role.third': 'third',
		'build.role.fourth': 'fourth',
		'build.role.fifth': 'fifth',
		'build.role.sixth': 'sixth',
		'build.role.seventh': 'seventh',

		'build.button.showCountUp': 'Show the count-up hint',
		'build.countUp.suffix': 'Count it out.',

		'build.unit.halfStep': 'half step',
		'build.unit.halfSteps': 'half steps',
		'build.diagnostic.too': 'too',
		'build.direction.high': 'high',
		'build.direction.low': 'low',

		'build.restatement.needChordsPrefix': 'You need a',
		'build.restatement.needScalesPrefix': 'You need a',
		'build.restatement.stackingPrefix': "You're stacking upward: try the next",
		'build.restatement.down': 'down',
		'build.restatement.up': 'up',

		'build.feedback.wrongOctave': 'Right note, wrong octave.',

		'build.enharmonic.a': "This key's usually called",
		'build.enharmonic.b': 'but',
		'build.enharmonic.c': 'spells it',
		'build.enharmonic.dChords': 'so the chord',
		'build.enharmonic.dScales': 'so the scale',
		'build.enharmonic.e': 'reads as a clean stack of',

		'build.rule.then': 'then',
		'build.unit.wholeBare': 'whole',
		'build.unit.halfBare': 'half',

		'build.complete.headingChordsPrefix': 'You built',
		'build.complete.headingScalesPrefix': 'Done.',
		'build.complete.headingScalesSuffix': 'built from scratch.',

		'build.status.saved': 'Saved to Recall as formula to build',

		'build.button.hearAgain': 'Hear again',
		'build.button.buildAnother': 'Build Another',
		'build.button.recallNow': 'Recall It Now',
		'build.button.next': 'Next',

		'build.confirm.0': 'Right.',
		'build.confirm.1': 'Correct.',
		'build.confirm.2': 'Yes.',
		'build.confirm.3': "That's it.",
		'build.wrong.0': 'Not quite.',
		'build.wrong.1': 'Not that one.',
		'build.wrong.2': 'Not this time.',

		'build.aria.inputGroup': 'Build input',
		'build.input.keyboard': 'Keyboard',
		'build.input.microphone': 'Microphone',

		'build.mic.start': 'Start listening',
		'build.mic.requesting': 'Asking for microphone access...',
		'build.mic.stop': 'Stop listening',
		'build.mic.statusWaiting': 'Listening. Play the next note.',
		'build.mic.statusMissing': 'Not yet. Missing {NOTES}.',
		'build.mic.statusExtra': 'Not yet. Extra {NOTE}.',
		'build.mic.statusHolding': 'Almost. Hold it: {RUN} of {STABILITY}.',
		'build.mic.statusConfirmed': 'Heard it.',
		'build.mic.statusMuted': 'Paused while the app plays its own sound.',
		'build.mic.hearingPrefix': 'Hearing:',
		'build.mic.hearingNone': 'nothing yet',
		'build.mic.unverifiableFifth':
			'The microphone cannot hear a fifth apart from the root. Play it, then tap it on the keyboard.',
		'build.mic.unavailableUnsupported':
			'Microphone input needs a browser with microphone support, such as Chrome or Firefox.',
		'build.mic.unavailableInsecure':
			'Microphone input needs a secure connection: https, or http://localhost during development.',
		'build.mic.unavailablePermissionDenied':
			"Microphone access was denied. Allow it in the browser's site settings to use this.",
		'build.mic.unavailableNoDevice': 'No microphone was found on this device.',
		'build.mic.unavailableUnknown': 'The microphone could not be started. Try again in a moment.'
	},
	fr: {
		'build.kind.chords': 'Accords',
		'build.kind.scales': 'Gammes',
		'build.aria.kindGroup': 'Type de construction',

		'build.caption.root': 'Fondamentale',
		'build.caption.quality': 'Qualité',
		'build.caption.tonic': 'Tonique',

		'build.word.major': 'majeur',

		'build.quality.minor': 'mineur',
		'build.quality.diminished': 'diminué',
		'build.quality.major7': 'majeur 7',
		'build.quality.minor7': 'mineur 7',
		'build.quality.dominant7': 'dominante 7',
		'build.quality.halfDiminished': 'demi-diminué',
		'build.quality.diminished7': 'diminué 7',

		'build.step.step': 'Étape',
		'build.step.of': 'sur',
		'build.step.chordsPrefix': 'Empile une',
		'build.step.chordsInfix': 'au-dessus de',
		'build.step.scalesPrefix': "Monte d'un",
		'build.step.scalesInfix': 'depuis',

		'build.interval.wholeStep': 'ton entier',
		'build.interval.halfStep': 'demi-ton',

		'build.why.chordsPrefix': "C'est la",
		'build.why.chordsInfix': 'de',
		'build.why.scalesPrefix': "C'est le degré",
		'build.why.scalesInfix': 'de',

		'build.role.root': 'fondamentale',
		'build.role.second': 'seconde',
		'build.role.third': 'tierce',
		'build.role.fourth': 'quarte',
		'build.role.fifth': 'quinte',
		'build.role.sixth': 'sixte',
		'build.role.seventh': 'septième',

		'build.button.showCountUp': "Afficher l'indice de comptage",
		'build.countUp.suffix': 'Compte à voix haute.',

		'build.unit.halfStep': 'demi-ton',
		'build.unit.halfSteps': 'demi-tons',
		'build.diagnostic.too': 'trop',
		'build.direction.high': 'haut',
		'build.direction.low': 'bas',

		'build.restatement.needChordsPrefix': 'Il te faut une',
		'build.restatement.needScalesPrefix': 'Il te faut un',
		'build.restatement.stackingPrefix': 'Tu empiles vers le haut : essaie la prochaine',
		'build.restatement.down': 'en dessous',
		'build.restatement.up': 'au-dessus',

		'build.feedback.wrongOctave': 'Bonne note, mauvaise octave.',

		'build.enharmonic.a': "Cette touche s'appelle généralement",
		'build.enharmonic.b': 'mais',
		'build.enharmonic.c': "l'écrit",
		'build.enharmonic.dChords': "donc l'accord",
		'build.enharmonic.dScales': 'donc la gamme',
		'build.enharmonic.e': 'se lit comme un empilement net de',

		'build.rule.then': 'puis',
		'build.unit.wholeBare': 'ton',
		'build.unit.halfBare': 'demi-ton',

		'build.complete.headingChordsPrefix': 'Tu as construit',
		'build.complete.headingScalesPrefix': "C'est fait.",
		'build.complete.headingScalesSuffix': 'construite du début à la fin.',

		'build.status.saved': 'Enregistré dans Révision, formule à construire',

		'build.button.hearAgain': 'Réécouter',
		'build.button.buildAnother': 'Construire un autre',
		'build.button.recallNow': 'Réviser maintenant',
		'build.button.next': 'Suivant',

		'build.confirm.0': 'Juste.',
		'build.confirm.1': 'Correct.',
		'build.confirm.2': 'Oui.',
		'build.confirm.3': "C'est ça.",
		'build.wrong.0': 'Pas tout à fait.',
		'build.wrong.1': "Ce n'est pas ça.",
		'build.wrong.2': 'Pas cette fois-ci.',

		'build.aria.inputGroup': 'Mode de saisie',
		'build.input.keyboard': 'Clavier',
		'build.input.microphone': 'Microphone',

		'build.mic.start': 'Commencer à écouter',
		'build.mic.requesting': "Demande d'accès au microphone...",
		'build.mic.stop': "Arrêter l'écoute",
		'build.mic.statusWaiting': 'En écoute. Jouez la note suivante.',
		'build.mic.statusMissing': 'Pas encore. Il manque {NOTES}.',
		'build.mic.statusExtra': 'Pas encore. En trop : {NOTE}.',
		'build.mic.statusHolding': 'Presque. Tenez : {RUN} sur {STABILITY}.',
		'build.mic.statusConfirmed': 'Entendu.',
		'build.mic.statusMuted': "En pause pendant que l'application joue son propre son.",
		'build.mic.hearingPrefix': 'Entendu :',
		'build.mic.hearingNone': "rien pour l'instant",
		'build.mic.unverifiableFifth':
			'Le microphone ne distingue pas la quinte de la fondamentale. Jouez-la, puis touchez-la sur le clavier.',
		'build.mic.unavailableUnsupported':
			'La saisie au microphone nécessite un navigateur compatible, comme Chrome ou Firefox.',
		'build.mic.unavailableInsecure':
			'La saisie au microphone nécessite une connexion sécurisée : https, ou http://localhost en développement.',
		'build.mic.unavailablePermissionDenied':
			"L'accès au microphone a été refusé. Autorisez-le dans les réglages du site de votre navigateur pour l'utiliser.",
		'build.mic.unavailableNoDevice': 'Aucun microphone trouvé sur cet appareil.',
		'build.mic.unavailableUnknown': "Le microphone n'a pas pu démarrer. Réessayez dans un instant."
	}
} satisfies LocaleDict;
