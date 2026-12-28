import type { LocaleDict } from './index';

/**
 * Learn domain dictionary (I18N-02, Phase 28 Plan 03): the `/learn` hub page
 * (theory + scale explore + interval reference sections), the Scale practice
 * affordance on `/practice`, and the extracted TheoryLessons/ScaleExplorer
 * components when rendered outside their original routes.
 *
 * IMMUNITY: (same as theory.ts and scales.ts) chord symbols, interval
 * shorthand, solfège syllables, scale degree numbers - all stay as raw values,
 * never routed through t().
 */
export const learn = {
	en: {
		// /learn page
		'learn.page.title': 'Book',
		'learn.page.subtitle':
			'Theory, scales and intervals.',

		// Section eyebrow labels
		'learn.section.theory.label': 'Theory',
		'learn.section.explore.label': 'Scale Explore',
		'learn.section.explore.heading': 'Explore the major scale',
		'learn.section.interval.label': 'Interval Reference',
		'learn.section.interval.heading': 'How every seventh chord stacks',
		'learn.section.interval.intro':
			'Five qualities, one repeating pattern of thirds. Compare the gaps below.',

		// Interval reference quality labels (match /theory SEVENTH_SHAPES captions)
		'learn.interval.maj7': 'maj7',
		'learn.interval.dom7': '7',
		'learn.interval.m7': 'm7',
		'learn.interval.m7b5': 'm7♭5',
		'learn.interval.dim7': 'dim7',

		// Comping loop (the play-along companion). IMMUNITY: the roman-numeral
		// form shapes ("ii V I"), the 12 key letters, the chord symbols and the
		// BPM figure are all immune display values, assembled in
		// CompingLoop.svelte from the progression engine, never routed through
		// t(). Only the surrounding words are keyed here.
		'learn.comping.label': 'Play along',
		'learn.comping.heading': 'Comping loop',
		'learn.comping.intro':
			'The loop plays the changes and you improvise. Nothing is graded. There is no right answer.',
		'learn.comping.formLabel': 'Form',
		'learn.comping.keyLabel': 'Key',
		'learn.comping.tempoLabel': 'Tempo',
		'learn.comping.tempoUnit': 'BPM',
		'learn.comping.tempoDown': 'Slower',
		'learn.comping.tempoUp': 'Faster',
		'learn.comping.holdLabel': 'Hold',
		'learn.comping.holdBar': 'Loop this bar',
		'learn.comping.holdNote': 'Holding this bar. It repeats instead of moving through the form.',
		'learn.comping.scaleLabel': 'Scale',
		'learn.comping.scaleChip': 'Show the scale',
		// {BAR} is the bar number and {SCALE} the scale name, both assembled in
		// CompingLoop.svelte: the number is a figure and the name comes from the
		// shared improvise.scale.name.* dictionary.
		'learn.comping.scaleLine': 'Bar {BAR}: {SCALE}',
		'learn.comping.scaleCaption':
			'Hatched keys: the scale for this bar. A vermilion bar marks a note that rubs if held.',
		'learn.comping.start': 'Start the loop',
		'learn.comping.starting': 'Starting',
		'learn.comping.stop': 'Stop',
		'learn.comping.voicingCaption':
			'The loop plays the root low, then the guide tones above it: the 3rd, which says major or minor, and the 7th, which says which seventh. Everything above them is yours.',
		'learn.comping.voicingCaption-flat5':
			'On this bar the ♭5 stays in too. On a ♭5 symbol the fifth is the chord identity, not filler.',
		'learn.comping.keyboardCaption': 'The lit keys are what the loop plays on this bar.',
		'learn.comping.guideLine': 'Guide tones: {MOVES}.',
		'learn.comping.guideHold': '{FROM} holds',
		'learn.comping.guideHalf': '{FROM} falls a half step to {TO}',
		'learn.comping.guideWhole': '{FROM} falls a whole step to {TO}',
		'learn.comping.soundOff':
			'Sound is off. Turn it on in settings.',
		'learn.comping.studyNote':
			'Study mode is on, so each bar rolls one note at a time instead of landing as a block.',

		// Song mode (proposal 2's "Play over it", improvisation.md 4.3.2/5.2):
		// the loop plays a song's own chords instead of a template+key
		// progression. {SONG} is interpolated verbatim (song names are user
		// data, never localized).
		'learn.comping.songMode.label': 'Playing over',
		'learn.comping.songMode.exit': 'Back to progressions',
		'learn.comping.songMode.empty': "None of {SONG}'s chords can be played over here.",

		// Live code escape hatch (inspired by the Strudel live-coding
		// environment). IMMUNITY: the seeded pattern text itself is never
		// translated, and the raw engine error message onStrudelError reports
		// is technical text from Strudel's own parser, appended after
		// liveCodeErrorPrefix rather than translated.
		'learn.comping.liveCodeLabel': 'Live code',
		'learn.comping.liveCodeChip': 'Open in live code',
		'learn.comping.liveCodeIntro':
			'The same chords as code. Edit it and press play.',
		'learn.comping.liveCodePlay': 'Play the pattern',
		'learn.comping.liveCodeStop': 'Stop the pattern',
		'learn.comping.liveCodeReset': 'Reset',
		'learn.comping.liveCodeErrorPrefix': 'That pattern has a problem:',
		'learn.comping.liveCodeUnavailable':
			"Live code isn't available. Open it once online to use it offline.",
		'learn.comping.liveCodeVisualUnavailable':
			"The pianoroll can't be shown. Open it once online to use it offline.",

		// Footer CTA
		'learn.footer.practiceButton': 'Go to Practice',

		// Scale practice disclosure on /practice
		'learn.scale-practice.toggle': 'Scale practice',
		'learn.scale-practice.close': 'Hide scale practice',
		'learn.scale-practice.heading': 'Practice a major scale',
		'learn.scale-practice.body': 'Pick a tonic, then play its scale ascending and back down.'
	},
	fr: {
		// (Same structure, French translations)
		'learn.page.title': 'Livre',
		'learn.page.subtitle':
			'Théorie, gammes et intervalles.',
		'learn.section.theory.label': 'Théorie',
		'learn.section.explore.label': 'Explorer la gamme',
		'learn.section.explore.heading': 'Explorer la gamme majeure',
		'learn.section.interval.label': 'Référence des intervalles',
		'learn.section.interval.heading': "Comment s'empilent tous les accords de septième",
		'learn.section.interval.intro':
			'Cinq qualités, un motif répétitif de tierces. Compare les écarts ci-dessous.',
		'learn.interval.maj7': 'maj7',
		'learn.interval.dom7': '7',
		'learn.interval.m7': 'm7',
		'learn.interval.m7b5': 'm7♭5',
		'learn.interval.dim7': 'dim7',
		'learn.comping.label': 'Jouer dessus',
		'learn.comping.heading': "Boucle d'accompagnement",
		'learn.comping.intro':
			"La boucle joue la grille et tu improvises. Rien n'est noté. Il n'y a pas de bonne réponse.",
		'learn.comping.formLabel': 'Forme',
		'learn.comping.keyLabel': 'Ton',
		'learn.comping.tempoLabel': 'Tempo',
		'learn.comping.tempoUnit': 'BPM',
		'learn.comping.tempoDown': 'Plus lent',
		'learn.comping.tempoUp': 'Plus vite',
		'learn.comping.holdLabel': 'Boucle',
		'learn.comping.holdBar': 'Boucler cette mesure',
		'learn.comping.holdNote':
			"Cette mesure est bouclée. Elle se répète au lieu d'avancer dans la grille.",
		'learn.comping.scaleLabel': 'Gamme',
		'learn.comping.scaleChip': 'Afficher la gamme',
		'learn.comping.scaleLine': 'Mesure {BAR} : {SCALE}',
		'learn.comping.scaleCaption':
			'Touches hachurées : la gamme de la mesure. Une barre vermillon signale une note qui frotte si on la tient.',
		'learn.comping.start': 'Lancer la boucle',
		'learn.comping.starting': 'Démarrage',
		'learn.comping.stop': 'Arrêter',
		'learn.comping.voicingCaption':
			"La boucle joue la fondamentale en bas, puis les tons de guidage au-dessus : la tierce, qui dit majeur ou mineur, et la septième, qui dit quelle septième c'est. Tout ce qui est au-dessus est à toi.",
		'learn.comping.voicingCaption-flat5':
			"Sur cette mesure la ♭5 reste aussi. Sur un symbole en ♭5, la quinte fait l'identité de l'accord, ce n'est pas du remplissage.",
		'learn.comping.keyboardCaption': 'Les touches allumées sont ce que la boucle joue sur cette mesure.',
		'learn.comping.guideLine': 'Tons de guidage : {MOVES}.',
		'learn.comping.guideHold': '{FROM} tient',
		'learn.comping.guideHalf': "{FROM} descend d'un demi-ton vers {TO}",
		'learn.comping.guideWhole': "{FROM} descend d'un ton vers {TO}",
		'learn.comping.soundOff':
			'Le son est coupé. Active-le dans les réglages.',
		'learn.comping.studyNote':
			"Le mode étude est activé : chaque mesure est arpégée note par note au lieu d'être plaquée.",

		'learn.comping.songMode.label': 'Improvisation sur',
		'learn.comping.songMode.exit': 'Retour aux progressions',
		'learn.comping.songMode.empty': "Aucun accord de {SONG} ne peut être joué ici.",

		'learn.comping.liveCodeLabel': 'Live code',
		'learn.comping.liveCodeChip': 'Ouvrir en live code',
		'learn.comping.liveCodeIntro':
			'Les mêmes accords en code. Modifie-le puis lance la lecture.',
		'learn.comping.liveCodePlay': 'Jouer le motif',
		'learn.comping.liveCodeStop': 'Arrêter le motif',
		'learn.comping.liveCodeReset': 'Réinitialiser',
		'learn.comping.liveCodeErrorPrefix': 'Ce motif a un problème :',
		'learn.comping.liveCodeUnavailable':
			"Le live code n'est pas disponible. Ouvre-le une fois en ligne pour l'utiliser hors ligne.",
		'learn.comping.liveCodeVisualUnavailable':
			"Le pianoroll ne peut pas s'afficher. Ouvre-le une fois en ligne pour l'utiliser hors ligne.",

		'learn.footer.practiceButton': 'Direction la pratique',
		'learn.scale-practice.toggle': 'Pratique de gamme',
		'learn.scale-practice.close': 'Masquer la pratique de gamme',
		'learn.scale-practice.heading': 'Pratiquer une gamme majeure',
		'learn.scale-practice.body':
			'Choisis une tonique, puis joue sa gamme en montant puis en descendant.'
	}
} satisfies LocaleDict;
