# SONIC.OS

SONIC.OS is an offline-first musician studio that runs in the browser as a Progressive Web App. It bundles **31 studio views** for tuning, theory, practice, looping, drums, synth, session recording, performance, and local audio tools. The app works fully without an account and without a network connection.

Live site: [https://sonic-os-musician-toolkit.vercel.app/](https://sonic-os-musician-toolkit.vercel.app/)

## Tech stack

- React 19 + TypeScript
- Vite 6
- Tailwind CSS 4
- `vite-plugin-pwa` (installable offline PWA)
- Vitest
- ESLint (TypeScript + React)
- Web Audio API and Web MIDI
- Optional Supabase client for cloud sync (`@supabase/supabase-js`)

## Run locally

On Windows PowerShell, use `npm.cmd` if `npm.ps1` is blocked:

```bash
npm.cmd install
npm.cmd run dev
```

Other scripts:

```bash
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

`npm run preview` serves the production build at `http://127.0.0.1:4173/`.

## Main feature areas

**Play & Tune:** Studio Cockpit, Tuner & Live Chord, Kalimba Studio & Coach, Learn Piano & MIDI.

**Chords & Theory:** Chord Dictionary, Chord Book & 30 Songs, Circle of Fifths, Scale Dictionary, Theory Guide.

**Learn & Practice:** Note Trainer, Ear & Drone Pad, Metronome Lab, Timing Practice Takes, Audio Slowdowner & Stems, Groove & Telemetry Lab.

**Create & Perform:** Transposer & Band, 4-Track Looper, Drum Machine & Pads, Songwriter & MIDI, Songbook & Stage, FX Pedalboard & 3D, Audio→MIDI & TAB, Microtonal & .SCL, Resynth & Riff Reel, Band Mesh & SysEx, Waterfall / Cam / AI Hub, Subtractive Synth & Studio FX, Progression Builder, Session Recorder, Studio Snapshots, MIDI Learn.

A Profile screen handles optional sign-in and cloud sync. It is separate from the 31 studio views. MIDI Learn maps sliders, knobs, checkboxes, and menus across tools. One-tap export can bounce a full session WAV and write MIDI from the current tool or arrangement without a recorded take.

## Local data

Saved studio data lives in the browser `localStorage`. Clearing site data clears songs, progressions, mastery progress, custom beats, and preferences. Core keys include:

- `sonic-os-musician-store-v1` — preferences, saved progressions, songbook
- `sonic-os-kalimba-mastery-v1` and `sonic-os-kalimba-saved-tabs-v1`
- `sonic-os-custom-beats-v1`
- `sonic-os-chordbook-v1`
- `sonic-os-piano-mastery-v1`
- `sonic-os-practice-streak-v1`
- `sonic-os-theme-v1`
- `sonic-os-sysex-patches-v1`
- `sonic-os-timing-telemetry-v1`

Songbook JSON backup can export and import the core store. `localStorage` remains the offline cache even if optional cloud sync is enabled.

## Optional cloud sync

Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` after applying `supabase/schema.sql` in a Supabase project. Without those values, sign-in stays disabled and every studio view still works offline.

## Design docs

- [Design spec](docs/superpowers/specs/2026-12-08-musician-toolkit-design.md)
- [Implementation plan](docs/superpowers/plans/2026-12-08-musician-toolkit.md)
