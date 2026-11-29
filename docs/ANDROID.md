# Android app (APK)

English first, [français plus bas](#application-android-apk).

The APK is the whole app inside an Android shell ([Capacitor](https://capacitorjs.com)).
It runs offline and keeps everything on the phone. It never contacts a server, so
nothing has to be exposed and the person using it needs no access to anything.

## Get the APK

The APK is built by GitHub Actions, never on a laptop.

1. Repo owner: open the **android-apk** workflow in the Actions tab and click
   **Run workflow** (or open a pull request touching `android/`).
2. When it is green, download the **music-learn-debug-apk** artifact (a zip
   holding `app-debug.apk`) and send the `.apk` file to the friend.

## Install it (sideloading)

1. Open the `.apk` on the phone.
2. Android asks to allow installs from this source (the browser or file app you
   opened it from): allow it. This is Settings, Apps, Special access, Install
   unknown apps.
3. Tap Install. If Play Protect warns about an unknown app, choose "Install anyway".

The APK is signed with a throwaway debug key, so it can be sideloaded but not
published, and updating means installing a newer APK over it. If the key ever
changes (a different CI run on a new runner can do that), Android refuses the
update: uninstall first, which also deletes the phone's progress. Release
signing is a later decision for the owner; no release keystore exists.

## What works, what does not

- Works: all lessons and drills, sound (piano samples are bundled), the
  metronome, touch tapping, the on-screen keyboard, progress and streak (stored
  on the phone).
- Microphone checks ask for the microphone permission the first time.
- Not available: **Web MIDI**. Android's WebView does not provide it, so the MIDI
  chip is simply not shown and the on-screen keyboard is used. Chrome on Android
  with the web app does support MIDI.
- No sync: progress is not shared with the browser version or other devices.
  Uninstalling the app erases it.

## How it is built

`npm run build:apk` builds the same app with `VITE_STANDALONE=1` into `build-apk/`:
a client-only app (no prerendered pages, no service worker) that never calls the
sync API. `npx cap sync android` copies it into `android/`, and Gradle's
`assembleDebug` produces the APK. The web and PWA builds are unchanged.
`npm run test:apk` checks the bundle in Chromium against a server that behaves
like Android's WebView.

# Application Android (APK)

L'APK contient toute l'appli dans une enveloppe Android
([Capacitor](https://capacitorjs.com)). Elle marche hors ligne et garde tout sur
le téléphone. Elle ne contacte aucun serveur : rien à exposer, et la personne qui
l'utilise n'a besoin d'accéder à rien.

## Récupérer l'APK

L'APK est construit par GitHub Actions, jamais sur un ordinateur.

1. Propriétaire du dépôt : ouvre le workflow **android-apk** dans l'onglet
   Actions et clique sur **Run workflow** (ou ouvre une pull request qui touche
   `android/`).
2. Quand il est vert, télécharge l'artefact **music-learn-debug-apk** (un zip qui
   contient `app-debug.apk`) et envoie le fichier `.apk` à ton ami.

## L'installer (hors Play Store)

1. Ouvre le fichier `.apk` sur le téléphone.
2. Android demande d'autoriser les installations depuis cette source (le
   navigateur ou l'appli de fichiers utilisée) : autorise. C'est dans Paramètres,
   Applications, Accès spécial, Installer des applis inconnues.
3. Appuie sur Installer. Si Play Protect signale une appli inconnue, choisis
   « Installer quand même ».

L'APK est signé avec une clé de debug jetable : on peut l'installer à la main
mais pas le publier, et mettre à jour revient à installer un APK plus récent par-
dessus. Si la clé change (un autre run CI sur un autre runner peut le faire),
Android refuse la mise à jour : désinstalle d'abord, ce qui efface aussi la
progression du téléphone. La signature de release est une décision ultérieure du
propriétaire ; aucune clé de release n'existe.

## Ce qui marche, ce qui ne marche pas

- Marche : toutes les leçons et exercices, le son (les échantillons de piano sont
  inclus), le métronome, le tactile, le clavier à l'écran, la progression et la
  série (stockées sur le téléphone).
- Les tests au micro demandent l'autorisation du micro à la première utilisation.
- Indisponible : le **MIDI Web**. Le WebView d'Android ne le fournit pas, donc la
  pastille MIDI n'apparaît pas et on utilise le clavier à l'écran. Chrome sur
  Android avec la version web gère le MIDI.
- Pas de synchronisation : la progression n'est pas partagée avec la version
  navigateur ni avec d'autres appareils. Désinstaller l'appli l'efface.

## Comment il est construit

`npm run build:apk` construit la même appli avec `VITE_STANDALONE=1` dans
`build-apk/` : une appli 100 % client (pas de pages prérendues, pas de service
worker) qui n'appelle jamais l'API de synchro. `npx cap sync android` la copie
dans `android/`, puis `assembleDebug` de Gradle produit l'APK. Les builds web et
PWA ne changent pas. `npm run test:apk` vérifie le bundle dans Chromium face à
un serveur qui se comporte comme le WebView d'Android.
