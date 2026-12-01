# Homework exercise data

The `/homework` page opens exercises from the teacher's two books by **PDF page
index** and the book's exercise number. The exercises are **transcribed as
data**, not shipped as scans: both books are still under copyright, so no PDF
or page image is in the repo. Only pitches and note values are stored.

- Note reading: Georges Dandelot, *Manuel pratique pour l'etude des cles de
  Sol, Fa et Ut* (Eschig, 1928). Data: `src/lib/homework/data/readingData.ts`.
  An opened exercise is a full-screen drill ("page at a glance"): the engraved
  exercise is fitted to the screen (see below), a cursor marks the note to
  read, and the user answers with the seven note-name keys or a connected MIDI
  keyboard. A wrong answer is recorded and the right letter is printed under
  the note; the cursor moves on. It is not scheduled (no FSRS) and keeps no
  history: the data is still unverified against the book.
- Rhythm: Georges Dandelot, *Etude du rythme*, cahier 1 (Leduc). Data:
  `src/lib/homework/data/rhythmData.ts`. The page engraves the written rhythm
  and runs a metronome (count-in, tempo, endless click) under it. While it
  runs nothing shows where the pulse falls in the rhythm, so the user keeps
  the pulse themself; an opt-in "Correction" toggle (off by default, reset on
  every new exercise) draws the beat cursor on the notation afterwards.

An opened exercise (either book) replaces the picker and hides the app header
and tab bar (`HIDE_APP_CHROME_IN_DRILL`, `src/lib/ui/appChrome.svelte.ts`), so
the staff or the written rhythm is what is on screen; Back returns to the
picker and previous/next step through the book.

`page` is always the **PDF page index**, the physical page a PDF preview shows,
not the printed page number (printed = PDF index - 2 for the Manuel pratique,
- 1 for the rhythm book).

## Formats

Both files document their own format in the header comment; in short:

- Reading: `staves` is one string per printed system, notes separated by
  spaces, `|` between groups. A note is letter, optional `#`/`b`, octave digit
  (C4 = middle C), duration `w`/`h`/`q`, e.g. `G4h A4q`. A `clef` of `grand` is
  a grand staff (hybrid reading): every token is prefixed with its staff,
  `t:C5q` or `b:A3q`, and durations are not transcribed (all `q`).
- Rhythm: `timeSignature` plus `measures`, one string per bar. A note is
  `[r]<w|h|q|e|s>[.][~]` (`r` rest, `.` dotted, `~` tied to the next note). A
  bar may start with `@3/4 ` to change the time signature.

A test (`data/data.test.ts`) fails if any bar does not add up to its time
signature, any note token is malformed or any exercise falls off the staff.

## How the note-reading page is laid out

`src/lib/homework/readingLayout.ts` turns the data into geometry for the
screen it is given: each printed line is split into balanced systems that fit
the width, the biggest staff space (13 px down to 8 px; printed music is about
11 px) that still shows the whole exercise on one page is chosen (else one
printed line per page), and a note is spaced by what its neighbour is (two
notes on the same staff need more room than two on different staves of a grand
staff). Nothing scrolls: when an exercise needs several pages the drill pages
by printed line and the page follows the cursor. In landscape one printed line
is one system. `ReadingStaff.svelte` draws it from the baked Bravura outlines
in `smufl.ts`. Two product switches are single constants: `MIDI_OCTAVE_RULE`
(`src/lib/homework/readingDrill.ts`: `any` octave or `exact` pitch on MIDI;
the keys only ever check the letter) and `HIDE_APP_CHROME_IN_DRILL`.

## Adding exercises by hand

1. Add an object to the array (copy a neighbour).
2. Run `npm test`: the data tests tell you which bar or note is malformed.
3. Open the exercise on `/homework` and compare it with the book page.

Status: all exercise data is hand-transcribed from the books and still pending
verification against them. The app says so on the `/homework` page. Known
uncertain spots (ledger-line notes in the hybrid reading exercises) are listed in
the pull request that added them.

Transcription is by eye, so check each new exercise against the printed page
before trusting it.

## Filling the data automatically later

The formats are plain strings on purpose: an extractor (optical music
recognition over the PDF) only has to emit these same strings, and everything
downstream (engraving, the page/exercise lookup) works unchanged.
`data.test.ts` is the validator for its output.
