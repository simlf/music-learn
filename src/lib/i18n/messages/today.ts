import type { LocaleDict } from './index';

/**
 * Today, Tunes and Settings domain dictionary: the front door (the tune on
 * the stand, its chart and the button that plays the next phrase), the chart's
 * accessible words, the round-done chart lines, the first-run preset shelf,
 * the Tunes page's stand control and the settings page.
 *
 * Chord symbols and tune names render verbatim, never from here. No em dashes
 * anywhere (periods, commas and colons only).
 */
export const today = {
	en: {
		'today.onStand': 'On the stand',
		'today.barsInInk': '{N} of {M} bars in ink',
		'today.cta.play': 'Play bars {FROM} to {TO}',
		'today.cta.reviews': "Do today's reviews",
		'today.loading': "Counting today's cards...",
		'today.chords.one': '1 chord',
		'today.chords.many': '{N} chords',
		'today.reviews.none': 'nothing else due',
		'today.reviews.one': 'up to 1 review',
		'today.reviews.many': 'up to {N} reviews',
		'today.then': '{CHORDS}, then {REVIEWS}',
		'today.extra': "Today's target is done. This is an extra round.",
		'today.row.homework': "Teacher's homework",
		'today.row.game': "Today's game",
		'today.game.back': 'Back to Today',
		'today.complete.heading': 'Every bar is in ink',
		'today.complete.body': 'You know every chord of this tune.',
		'today.complete.whole': 'Play the whole tune',
		'today.complete.next': 'Put {TUNE} on the stand',
		'today.complete.another': 'Add another tune',
		'today.shelf.heading': 'Pick a tune',
		'today.shelf.hint':
			'Each tune shows how many of its chords sit at or below your level, closest first.',
		'today.shelf.fit': '{N} of {M} chords at your level',
		'today.chart.chordAria': 'Look up {SYMBOL}',
		'today.chart.ink': 'in ink',
		'today.chart.pencil': 'in pencil',
		'today.chart.newInk': 'new in ink',
		'today.end.noneInked': 'No new bars in ink this time. A bar turns to ink once its chords come back right.',
		'today.end.inkedOne': '1 bar went into ink.',
		'today.end.inkedMany': '{N} bars went into ink.',
		'today.end.done': 'Done',
		'today.sheet.close': 'Close',
		'tunes.onStand': 'On the stand',
		'tunes.putOnStand': 'Put on the stand',
		'settings.title': 'Settings',
		'settings.language': 'Language',
		'settings.midi': 'MIDI',
		'settings.aria.sections': 'Settings sections',
		'settings.section.level': 'Level'
	},
	fr: {
		'today.onStand': 'Sur le pupitre',
		'today.barsInInk': '{N} mesures sur {M} à l\'encre',
		'today.cta.play': 'Jouer les mesures {FROM} à {TO}',
		'today.cta.reviews': 'Faire les révisions du jour',
		'today.loading': 'Comptage des cartes du jour...',
		'today.chords.one': '1 accord',
		'today.chords.many': '{N} accords',
		'today.reviews.none': 'rien d\'autre à revoir',
		'today.reviews.one': 'jusqu\'à 1 révision',
		'today.reviews.many': 'jusqu\'à {N} révisions',
		'today.then': '{CHORDS}, puis {REVIEWS}',
		'today.extra': 'L\'objectif du jour est atteint. Voici une manche en plus.',
		'today.row.homework': 'Devoirs du prof',
		'today.row.game': 'Le jeu du jour',
		'today.game.back': 'Retour à Aujourd\'hui',
		'today.complete.heading': 'Toutes les mesures sont à l\'encre',
		'today.complete.body': 'Tu connais chaque accord de ce morceau.',
		'today.complete.whole': 'Jouer tout le morceau',
		'today.complete.next': 'Mettre {TUNE} sur le pupitre',
		'today.complete.another': 'Ajouter un autre morceau',
		'today.shelf.heading': 'Choisis un morceau',
		'today.shelf.hint':
			'Chaque morceau indique combien de ses accords sont à ton niveau ou en dessous, les plus proches d\'abord.',
		'today.shelf.fit': '{N} accords sur {M} à ton niveau',
		'today.chart.chordAria': 'Voir {SYMBOL}',
		'today.chart.ink': 'à l\'encre',
		'today.chart.pencil': 'au crayon',
		'today.chart.newInk': 'nouveau à l\'encre',
		'today.end.noneInked':
			'Aucune nouvelle mesure à l\'encre cette fois. Une mesure passe à l\'encre quand ses accords reviennent justes.',
		'today.end.inkedOne': '1 mesure est passée à l\'encre.',
		'today.end.inkedMany': '{N} mesures sont passées à l\'encre.',
		'today.end.done': 'Terminé',
		'today.sheet.close': 'Fermer',
		'tunes.onStand': 'Sur le pupitre',
		'tunes.putOnStand': 'Mettre sur le pupitre',
		'settings.title': 'Réglages',
		'settings.language': 'Langue',
		'settings.midi': 'MIDI',
		'settings.aria.sections': 'Sections des réglages',
		'settings.section.level': 'Niveau'
	}
} satisfies LocaleDict;
