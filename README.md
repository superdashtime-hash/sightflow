# SightFlow

Learn to read sheet music with short, adaptive drills. A static, offline-capable web app: React, TypeScript, Vite, Tailwind CSS and VexFlow. No server and no accounts; progress stays in the browser.

## What is in it

- **Instruments:** keyboards, fretted and bowed strings, voices, woodwind, brass and percussion. Choosing one sets the clefs, playable range, transposition, lesson path and drills, including TAB, fretboard, chord diagrams, valves, slide positions and string fingerings where they apply.
- **Lessons:** short cards with sound, each ending in a five-question quiz.
- **Drills:** notes, keys, scales, harmony, ear training, terms and more. Any reading drill can also be played as a 60-second sprint or with three lives.
- **Flow:** name notes on a staff that keeps moving.
- **Rhythm tapper:** generated rhythms, plus fixed grooves such as swing, son clave and habanera.

## Put it on GitHub Pages

1. Create a GitHub repository and push this folder to its `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open the **Actions** tab and re-run "Deploy to GitHub Pages" if the first run started before step 2.

The site appears at `https://<you>.github.io/<repo>/`. Every later push to `main` tests, builds and publishes. The repository name does not matter: asset paths are relative and routes live in the URL hash.

## Run it locally

```sh
npm install
npm run dev        # development server
npm test           # unit tests
npm run build      # type-check and build to dist/
npm run preview    # serve the build, including offline support
```

The microphone, MIDI and installing need `https://` or `localhost`.

## Where things are

| Path | What it does |
|---|---|
| `src/music/theory.ts` | Pitches, clefs, landmarks, keys, chords, tunings |
| `src/music/instruments.ts` | Every instrument: clefs, range, transposition, fingering charts |
| `src/music/questions.ts`, `questions-more.ts` | Build every question from a drill configuration |
| `src/music/rhythm.ts` | Rhythm vocabulary, pattern generator, tap scoring |
| `src/music/lessons.ts`, `presets.ts`, `symbols.ts` | Lessons, ready-made drills, instrument paths, markings |
| `src/engine/srs.ts` | Spaced repetition, mastery and adaptive unlocking |
| `src/audio/` | Synth, microphone pitch detection, MIDI |
| `src/components/ScoreView.tsx` | Notation rendering |
| `src/components/Boards.tsx` | Fretboard, chord diagrams and valves |
| `src/views/Flow.tsx` | The moving-staff game |
| `src/store.ts` | Saved state, backup validation and merging |

To add an instrument, add a line to `INSTRUMENTS` in `instruments.ts`; its drills and lesson path follow from that. To add a lesson, add an entry to `UNITS` in `lessons.ts`; the tests check that its rhythms fill the bar and its quiz works.

## Browser support

| Feature | Chrome, Edge | Firefox | Safari, iPhone, iPad |
|---|---|---|---|
| Drills, sound, offline | Yes | Yes | Yes |
| Microphone answers | Yes | Yes | Yes |
| MIDI keyboard | Yes | Yes | No, the app says so and offers other inputs |
| Install | Button in the app | From the browser menu where offered | Share → Add to Home Screen |
