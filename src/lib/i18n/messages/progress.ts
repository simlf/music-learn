import type { LocaleDict } from './index';

/**
 * Progress domain dictionary (I18N-02, Phase 20 Plan 08): the /progress page
 * (page title, all four fetch-state cards, the streak hero card's static
 * copy, Practice Settings incl. the SOUND/STUDY MODE toggles), the
 * AccuracyTable column headers, and PracticeItemRow's KIND-cell category
 * word (CHORD/SCALE/INTERVAL). Also covers StreakBadge's compact "{N} DAY
 * STREAK" chip (rendered both on this page's hero and in the masthead).
 *
 * IMMUNITY (never keyed here): streak counts, accuracy percentages, attempt
 * counts, chord/scale symbols (e.g. `Cm7`), and interval shorthand stay raw
 * numbers/notation in both locales. The tier unlock aria-labels' numeric id
 * stays untouched/language-neutral. `progress.settings.tierPrefix` keeps the
 * "NIVEAU" wording used by 20-04's drills.ts for the same concept.
 * `progress.table.kind.*` mirrors 20-02's recall.map.kind.* precedent of
 * translating the chord/scale/interval CATEGORY word (not the symbol
 * itself).
 *
 * `progress.tier.{1..6}.name`/`.blurb` (Phase 20 addendum): the 6-tier ladder
 * data in `tiers.ts` stays an English-only pure data module (IDs, roots,
 * qualities, `available` are engine facts, not copy - `tiers.test.ts` asserts
 * the `name`/`blurb` string literals directly, so they must stay untouched
 * there). These keys are the locale-aware presentation strings every
 * consumer (LevelPicker.svelte on /drills, the Practice Settings card on
 * /progress) renders through instead of the raw `tier.name`/`tier.blurb`
 * fields, keyed by the tier's stable numeric id.
 *
 * `progress.calibration.*` (Phase 25 Plan 08, sketch 020-C): the confidence
 * calibration card - the 3-bar accuracy chart, the MISCALIBRATED flag, and
 * the confident-but-wrong danger-card list. IMMUNITY addendum:
 * `progress.calibration.danger.meta`'s `{MODE}` substitution is a raw drill
 * mode code (`formula`, `see-play`, `hear-name`), never translated - same
 * treatment as chord symbols and interval shorthand elsewhere in this file.
 */
export const progress = {
	en: {

		// Token-missing state.
		'progress.standalone.heading': 'Your progress stays on this phone',
		'progress.standalone.body': 'Reviews and streak are kept on this device. Nothing is sent and there is no account.',
		'progress.token.heading': 'Enter your access key',
		'progress.token.ariaLabel': 'Access key',
		'progress.token.save': 'Save',

		// Loading state.
		'progress.loading.label': 'Loading your stats...',

		// Empty state.
		'progress.empty.heading': 'No stats yet.',
		'progress.empty.body':
			'Play a few drills to see your weakest spots.',
		'progress.empty.cta': 'Start a Drill',

		// Error state.
		'progress.error.body':
			"Couldn't reach the server. Check your connection and try again.",
		'progress.error.cta': 'Try Again',

		// Streak hero card.
		'progress.streak.cta': 'Practice Now',

		// 7-day practiced strip (UX-1C): {DATE} substituted client-side.
		'progress.streak.last7.practicedAria': '{DATE}: practiced',
		'progress.streak.last7.missedAria': '{DATE}: not practiced',
		'progress.streak.last7.todayAria': '{DATE}: today, not yet practiced',

		// Weakest Spots card.
		'progress.weakest.heading': 'Weakest Spots',
		'progress.weakest.body': 'The chords and scales tripping you up most. Give these extra reps.',
		'progress.weakest.ctaAllN': 'Drill all {N}',
		'progress.weakest.drillOne': 'Drill',
		'progress.weakest.drillOneAria': 'Drill {ITEM}',

		// All Stats section.
		'progress.stats.heading': 'All Stats',

		// AccuracyTable column headers.
		'progress.table.header.symbol': 'Symbol',
		'progress.table.header.kind': 'Kind',
		'progress.table.header.attempts': 'Attempts',
		'progress.table.header.accuracy': 'Accuracy',

		// PracticeItemRow KIND-cell category word.
		'progress.table.kind.chord': 'Chord',
		'progress.table.kind.scale': 'Scale',
		'progress.table.kind.interval': 'Interval',

		// Practice Settings card.
		'progress.settings.heading': 'Practice Settings',
		'progress.settings.tierPrefix': 'Level',
		'progress.settings.setTierAria': 'Set level {N}',

		'progress.settings.sound.label': 'Sound',
		'progress.settings.sound.on': 'Sound on',
		'progress.settings.sound.off': 'Sound off',
		'progress.settings.sound.aria': 'Toggle sound',

		'progress.settings.studyMode.label': 'Study mode',
		'progress.settings.studyMode.on': 'Study mode on',
		'progress.settings.studyMode.off': 'Study mode off',
		'progress.settings.studyMode.aria': 'Toggle study mode',

		// StreakBadge compact chip (masthead + hero card context).
		'progress.streakBadge.compactCount': '{N} day streak',

		// Tier ladder name/blurb (Phase 20 addendum, rendered on /drills'
		// LevelPicker and /progress' Practice Settings card). Mirrors the
		// English literals in tiers.ts's TierDef.name/blurb exactly.
		'progress.tier.1.name': 'White-key triads',
		'progress.tier.1.blurb':
			'Just the white-key major and minor chords: C D E F G A B. No sharps or flats yet. Start here.',
		'progress.tier.2.name': 'All-key triads',
		'progress.tier.2.blurb': 'All twelve roots now: major, minor, and diminished triads.',
		'progress.tier.3.name': 'The big three sevenths',
		'progress.tier.3.blurb':
			'The seventh chords that show up everywhere: maj7, m7, and dominant 7.',
		'progress.tier.4.name': 'Minor ii-V colors',
		'progress.tier.4.blurb':
			'Half-diminished and diminished seventh chords, the color of a minor ii-V-i.',
		'progress.tier.5.name': 'Sixths and sus',
		'progress.tier.5.blurb': 'Sixth chords and sus chords.',
		'progress.tier.6.name': 'Extensions and alterations',
		'progress.tier.6.blurb': 'Altered dominant colors: the flat nine and the sharp five.',

		// Confidence calibration card (sketch 020-C).
		'progress.calibration.heading': 'Confidence Check',
		'progress.calibration.body':
			'How sure you felt against how often you were right.',
		'progress.calibration.level.unsure': 'Not sure',
		'progress.calibration.level.somewhat': 'Somewhat',
		'progress.calibration.level.certain': 'Certain',
		'progress.calibration.miscalibrated': 'Your confidence does not match your answers.',
		'progress.calibration.danger.heading': 'Confident but wrong',
		'progress.calibration.danger.meta': 'certain {N}× wrong · {MODE}',
		'progress.calibration.danger.cta': 'Drill the danger cards'
	},
	fr: {

		'progress.standalone.heading': 'Ta progression reste sur ce téléphone',
		'progress.standalone.body': 'Les révisions et la série restent sur cet appareil. Rien n’est envoyé et il n’y a aucun compte.',
		'progress.token.heading': "Entre ta clé d'accès",
		'progress.token.ariaLabel': "Clé d'accès",
		'progress.token.save': 'Enregistrer',

		'progress.loading.label': 'Chargement des statistiques...',

		'progress.empty.heading': 'Pas encore de statistiques.',
		'progress.empty.body':
			'Fais quelques exercices pour voir tes points faibles.',
		'progress.empty.cta': 'Lancer un exercice',

		'progress.error.body':
			'Impossible de joindre le serveur. Vérifie ta connexion et réessaie.',
		'progress.error.cta': 'Réessayer',

		'progress.streak.cta': 'Pratiquer maintenant',

		'progress.streak.last7.practicedAria': '{DATE} : pratiqué',
		'progress.streak.last7.missedAria': '{DATE} : pas pratiqué',
		'progress.streak.last7.todayAria': "{DATE} : aujourd'hui, pas encore pratiqué",

		'progress.weakest.heading': 'Points faibles',
		'progress.weakest.body':
			'Les accords et les gammes qui te posent le plus de souci. Fais-en quelques reprises de plus.',
		'progress.weakest.ctaAllN': 'Exercer les {N}',
		'progress.weakest.drillOne': 'Exercer',
		'progress.weakest.drillOneAria': 'Exercer {ITEM}',

		'progress.stats.heading': 'Toutes les statistiques',

		'progress.table.header.symbol': 'Symbole',
		'progress.table.header.kind': 'Type',
		'progress.table.header.attempts': 'Essais',
		'progress.table.header.accuracy': 'Précision',

		'progress.table.kind.chord': 'Accord',
		'progress.table.kind.scale': 'Gamme',
		'progress.table.kind.interval': 'Intervalle',

		'progress.settings.heading': 'Réglages de pratique',
		'progress.settings.tierPrefix': 'Niveau',
		'progress.settings.setTierAria': 'Définir le niveau {N}',

		'progress.settings.sound.label': 'Son',
		'progress.settings.sound.on': 'Son activé',
		'progress.settings.sound.off': 'Son désactivé',
		'progress.settings.sound.aria': 'Activer ou désactiver le son',

		'progress.settings.studyMode.label': 'Mode étude',
		'progress.settings.studyMode.on': 'Mode étude activé',
		'progress.settings.studyMode.off': 'Mode étude désactivé',
		'progress.settings.studyMode.aria': "Activer ou désactiver le mode étude",

		'progress.streakBadge.compactCount': '{N} jours de suite',

		'progress.tier.1.name': 'Triades aux touches blanches',
		'progress.tier.1.blurb':
			'Seulement les accords majeurs et mineurs des touches blanches : C D E F G A B. Pas encore de dièses ni de bémols. Commence ici.',
		'progress.tier.2.name': 'Triades sur toutes les touches',
		'progress.tier.2.blurb':
			'Les douze fondamentales maintenant : accords majeurs, mineurs et diminués.',
		'progress.tier.3.name': 'Les trois grandes septièmes',
		'progress.tier.3.blurb':
			"Les accords de septième qu'on croise partout : maj7, m7 et la septième de dominante.",
		'progress.tier.4.name': 'Les couleurs du ii-V mineur',
		'progress.tier.4.blurb':
			"Les accords demi-diminués et diminués de septième, la couleur d'un ii-V-i mineur.",
		'progress.tier.5.name': 'Sixtes et sus',
		'progress.tier.5.blurb': 'Les accords de sixte et les accords sus.',
		'progress.tier.6.name': 'Extensions et altérations',
		'progress.tier.6.blurb':
			'Couleurs de dominante altérée : la neuvième bémol et la quinte augmentée.',

		'progress.calibration.heading': 'Vérification de confiance',
		'progress.calibration.body':
			'Ta certitude comparée à tes réponses justes.',
		'progress.calibration.level.unsure': 'Pas sûr·e',
		'progress.calibration.level.somewhat': 'Plutôt sûr·e',
		'progress.calibration.level.certain': 'Certain·e',
		'progress.calibration.miscalibrated': 'Ta confiance ne correspond pas à tes réponses.',
		'progress.calibration.danger.heading': 'Sûr·e, mais faux',
		'progress.calibration.danger.meta': 'certain·e {N}× faux · {MODE}',
		'progress.calibration.danger.cta': 'Exercer les cartes à risque'
	}
} satisfies LocaleDict;
