# Homework exercise data

The `/homework` page opens exercises from the teacher's two books by **PDF page
index** and the book's exercise number. The exercises are **transcribed as
data**, not shipped as scans: both books are still under copyright, so no PDF
or page image is in the repo. Only pitches and note values are stored.

- Note reading: Georges Dandelot, *Manuel pratique pour l'etude des cles de
  Sol, Fa et Ut* (Eschig, 1928). Data: `src/lib/homework/data/readingData.ts`.
  The page shows the notes to read, nothing else: no answer input, no score.
- Rhythm: Georges Dandelot, *Etude du rythme*, cahier 1 (Leduc). Data:
  `src/lib/homework/data/rhythmData.ts`. The page engraves the written rhythm
  and runs a metronome (count-in, tempo, endless click) under it. While it
  runs nothing shows where the pulse falls in the rhythm, so the user keeps
  the pulse themself; an opt-in "Correction" toggle (off by default, reset on
  every new exercise) draws the beat cursor on the notation afterwards.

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
