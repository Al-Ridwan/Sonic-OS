# SONIC.OS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a 100% offline, cross-platform (Mobile & Windows) dark futuristic neon Progressive Web App with **25 studio views**: Studio Cockpit, Tuner & Live Chord, Kalimba Studio & Coach, Learn Piano & MIDI, Chord Dictionary, Chord Book & 30 Songs, Circle of Fifths, Scale Dictionary, Theory Guide, Note Trainer, Ear & Drone Pad, Metronome Lab, Audio Slowdowner & Stems, Groove & Telemetry Lab, Transposer & Band, 4-Track Looper, Drum Machine & Pads, Songwriter & MIDI, Songbook & Stage, FX Pedalboard & 3D, Audio→MIDI & TAB, Microtonal & .SCL, Resynth & Riff Reel, Band Mesh & SysEx, and Waterfall/Cam/AI Hub.

**Architecture:** React + TypeScript + Vite PWA (`vite-plugin-pwa`) with a pure TypeScript music-theory core (`src/theory/`), procedural Web Audio API engine (`src/audio/`), `localStorage` persistence with JSON backup (`src/storage/`), shared app-shell context (`src/context/`) hosting global instrument mode and background metronome state, reusable interactive SVG/Canvas visuals (`src/components/`), shared UI kit (`src/components/ui/`), and modular tool views (`src/features/`). Optional cloud sync lives in `src/sync/` and never replaces the offline cache.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS, `vite-plugin-pwa`, Vitest, ESLint, Web Audio API, Web MIDI, inline SVG/Canvas.

**Spec:** [2026-12-08-musician-toolkit-design.md](./2026-12-08-musician-toolkit-design.md)

**Status (2026-12-23):** All tasks below that correspond to the shipped 25-view studio are complete. Optional cloud sync is implemented in the client; live backend keys are a separate setup step.

## Global Constraints

- **Offline-first:** Core studio use has zero required external runtime URLs, CDNs, Google Fonts, or remote audio samples; assets are bundled and cached by the Service Worker. The app must work unsigned-in and offline.
- **Visual Direction:** Dark futuristic neon vibe with subtle, refined glow (`#060912` obsidian canvas, `#0c1221` glass panels, `#00f0ff` cyan, `#d078ff` violet, `#00ff9d` emerald accents), native system UI + monospace typography.
- **Chord Sustain:** Chord playback rings out naturally for ~3.2–3.5 seconds with a warm low-pass harmonic decay.
- **Background Metronome:** Metronome continues playing across tabs with a floating neon pop-up controller (beat LED, BPM `+/-`, Play/Stop, jump-to-tab).
- **Cross-Platform Responsive:** Bottom navigation bar on mobile (`< 768px`), sidebar navigation on Windows desktop (`>= 768px`).
- **Windows Shell Note:** Use `npm.cmd` / `npx.cmd` in PowerShell if `npm.ps1` is blocked by execution policy.

## Review Focus

1. **Chord Transposer mixed lyrics vs. chord words:** Words like `"Am"` or `"A"` inside normal English lyrics (e.g., `"A day in the life"`) must not be mangled when transposing chord-over-lyric or bracketed `[A]` sheets (pinned in Task 4).
2. **Guitar voicing playability:** Generated voicings for complex chords (`add9`, `m7b5`, `7#9`, `13`) must never require impossible fret stretches (`> 4` frets) or produce empty/broken diagrams (pinned in Task 3).
3. **Tuner silence & denied mic permission:** Silence or low-amplitude noise must not flicker random notes (RMS gate), and denied `getUserMedia` must display a recovery message while keeping reference tones working (pinned in Task 5 & Task 8).
4. **Corrupted or partial JSON backup import:** Importing malformed JSON or missing fields must fail gracefully with an error toast without wiping existing `localStorage` data (pinned in Task 6).
5. **Enharmonic consistency across Circle of Fifths & Transposer:** Flat keys (`F`, `Bb`, `Eb`, `Ab`, `Db`) must spell notes with flats rather than awkward sharps like `A#` in `F Major` (pinned in Task 2 & Task 4).

---

### Task 1: Project Scaffold, PWA Configuration & Global Neon Theme

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/index.css`, `public/icon.svg`
- Test: `src/theory/smoke.test.ts`

**Interfaces:**
- Produces: Configured Vite + React + TypeScript + Tailwind + `vite-plugin-pwa` + Vitest workspace and global neon utility classes (`.glass`, `.neon-cyan`, `.neon-emerald`, `.neon-violet`, `.btn-neon`, `.pill-active`).

- [x] **Step 1: Initialize npm project and install dependencies**
  Run: `npm.cmd init -y` and install `react react-dom lucide-react` plus dev deps `typescript @types/react @types/react-dom vite @vitejs/plugin-react vite-plugin-pwa tailwindcss @tailwindcss/vite vitest`.
- [x] **Step 2: Configure `vite.config.ts`, `tsconfig.json`, `index.html`, `public/icon.svg`, and `src/index.css`**
  Configure `VitePWA({ registerType: 'autoUpdate', workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico}'] }, manifest: { name: 'SONIC.OS Musician Toolkit', short_name: 'SONIC.OS', theme_color: '#060912', background_color: '#060912', display: 'standalone', icons: [...] } })`.
  Define the subtle refined dark futuristic neon styles in `src/index.css`.
- [x] **Step 3: Write and run smoke test & build check**
  Verify `npx.cmd vitest run` passes and `npx.cmd vite build` outputs `dist/sw.js` and `dist/manifest.webmanifest`.
- [x] **Step 4: Commit**
  `git init` (if needed), add `.gitignore`, and commit scaffold.

---

### Task 2: Music Theory Core — Notes, Intervals & Scales

**Files:**
- Create: `src/theory/notes.ts`, `src/theory/scales.ts`
- Test: `src/theory/notes.test.ts`, `src/theory/scales.test.ts`

**Interfaces:**
- Produces in `src/theory/notes.ts`:
  - `SHARP_NOTES: readonly string[]`, `FLAT_NOTES: readonly string[]`
  - `normalizePitchClass(note: string): number` (0–11, returns `-1` if invalid)
  - `pitchClassToName(pc: number, preferFlats?: boolean): string`
  - `midiToFreq(midi: number, a4Hz?: number): number`
  - `freqToNoteInfo(freq: number, a4Hz?: number): { note: string; octave: number; midi: number; cents: number; exactFreq: number }`
  - `shouldUseFlatsForKey(rootPc: number, isMinor?: boolean): boolean`
- Produces in `src/theory/scales.ts`:
  - `SCALE_DEFINITIONS: Record<string, { name: string; intervals: number[]; modeInfo?: string }>` (Major, Natural Minor, Harmonic Minor, Melodic Minor, Major Pentatonic, Minor Pentatonic, Blues, Dorian, Phrygian, Lydian, Mixolydian, Locrian)
  - `getScaleNotes(rootPc: number, scaleKey: string, preferFlats?: boolean): { pitchClasses: number[]; noteNames: string[]; intervals: string[] }`
  - `getFretboardScalePositions(rootPc: number, scaleKey: string, maxFrets?: number, tuningMidi?: number[]): FretPosition[]`

- [x] **Step 1: Write failing tests in `src/theory/notes.test.ts` and `src/theory/scales.test.ts`**
  Assert: `midiToFreq(69, 440) === 440`, `freqToNoteInfo(82.41).note === 'E'` with `octave === 2` and `Math.abs(cents) < 1`, `shouldUseFlatsForKey(5, false) === true` (F Major uses flats, so `Bb` not `A#`), `getScaleNotes(5, 'Major', true).noteNames` equals `['F','G','A','Bb','C','D','E']`, and `getFretboardScalePositions` marks roots accurately across 15 frets.
- [x] **Step 2: Run tests to verify failure**
  Run: `npx.cmd vitest run src/theory/notes.test.ts src/theory/scales.test.ts`
- [x] **Step 3: Implement `src/theory/notes.ts` and `src/theory/scales.ts`**
- [x] **Step 4: Run tests to verify pass**
  Run: `npx.cmd vitest run src/theory/notes.test.ts src/theory/scales.test.ts`
- [x] **Step 5: Commit**

---

### Task 3: Complete Chord Library, Voicings, Inversions & Reverse Chord Finder

**Files:**
- Create: `src/theory/chords.ts`
- Test: `src/theory/chords.test.ts`

**Interfaces:**
- Consumes: `src/theory/notes.ts` (`normalizePitchClass`, `pitchClassToName`)
- Produces in `src/theory/chords.ts`:
  - `CHORD_CATEGORIES: ('Triads & Power' | '6th & Add' | '7th' | 'Extended & Altered')[]`
  - `CHORD_QUALITIES: ChordQualityDef[]` (36+ qualities including `Major, Minor, 5, dim, aug, sus2, sus4, 6, m6, 6/9, m6/9, add9, madd9, add11, 7, maj7, m7, mMaj7, dim7, m7b5, 7sus4, 7sus2, aug7, augMaj7, 7b5, 7#5, 9, maj9, m9, 9sus4, 7b9, 7#9, 7#11, 7b13, 11, maj11, m11, 13, maj13, m13`)
  - `getChordData(rootPc: number, qualityId: string, preferFlats?: boolean): ChordData`
  - `parseChordSymbol(symbol: string): { rootPc: number; qualityId: string; bassPc?: number } | null`
  - `getGuitarVoicings(rootPc: number, qualityId: string): GuitarVoicing[]` (guarantees `>= 3` playable voicings per chord, each with non-open fret span `<= 4`, valid muted/open markers, optional barre detection)
  - `getPianoInversions(rootPc: number, qualityId: string): PianoVoicing[]` (Root, 1st, 2nd, and 3rd inversion for 4+ note chords)
  - `identifyChords(pitchClasses: number[], bassPc?: number, preferFlats?: boolean): IdentifiedChord[]` (Reverse Chord Finder returning ranked matches including slash chords)

- [x] **Step 1: Write failing tests in `src/theory/chords.test.ts`**
  Assert: `CHORD_QUALITIES.length >= 35`, `getChordData(0, 'add9')` returns intervals `[0,4,7,14]` and notes `['C','E','G','D']`, `parseChordSymbol('F#m7b5')` and `parseChordSymbol('Cadd9')` parse accurately, every chord quality across sample roots produces playable guitar voicings with max non-open fret span `<= 4`, `getPianoInversions(0, 'maj7')` returns 4 inversions, and `identifyChords([0, 4, 7, 2], 0)` returns `Cadd9` as top match.
- [x] **Step 2: Run test to verify failure**
- [x] **Step 3: Implement `src/theory/chords.ts`**
- [x] **Step 4: Run test to verify pass**
- [x] **Step 5: Commit**

---

### Task 4: Circle of Fifths, Transposer, Capo Calculator & Theory Reference Data

**Files:**
- Create: `src/theory/circle.ts`, `src/theory/transpose.ts`, `src/theory/reference.ts`
- Test: `src/theory/circle.test.ts`, `src/theory/transpose.test.ts`

**Interfaces:**
- Consumes: `src/theory/notes.ts`, `src/theory/chords.ts`
- Produces:
  - `CIRCLE_OF_FIFTHS: CircleKeyDef[]` (12 keys with `majorName`, `minorName`, `rootPc`, `minorRootPc`, `accidentals`, `preferFlats`, `diatonicMajor`, `diatonicMinor`)
  - `transposeText(input: string, semitones: number, spellingMode?: 'auto' | 'sharps' | 'flats'): { output: string; chords: ParsedChordToken[] }`
  - `calculateCapoOptions(chords: ParsedChordToken[]): CapoSuggestion[]` (frets `0..9`, sorted by open-chord playability score)
  - `INTERVAL_REFERENCE`, `COMMON_PROGRESSIONS`, `MODES_GUIDE` in `src/theory/reference.ts`

- [x] **Step 1: Write failing tests in `src/theory/circle.test.ts` and `src/theory/transpose.test.ts`**
  Assert: Circle of Fifths `F Major` has 1 flat and diatonic IV chord `Bb`; `transposeText('C G Am F', 2)` outputs `'D A Bm G'`; `transposeText('[C]A day in the [G]life', 2)` outputs `'[D]A day in the [A]life'` (does NOT transpose the English word `A`); `calculateCapoOptions` for `Bb F Gm Eb` recommends `Capo 3` (`G D Em C`) at the top.
- [x] **Step 2: Run tests to verify failure**
- [x] **Step 3: Implement `circle.ts`, `transpose.ts`, and `reference.ts`**
- [x] **Step 4: Run tests to verify pass**
- [x] **Step 5: Commit**

---

### Task 5: Web Audio Engine (Sustained Synth, Pitch Detector, Drone & Lookahead Metronome)

**Files:**
- Create: `src/audio/context.ts`, `src/audio/pitch.ts`, `src/audio/synth.ts`, `src/audio/drone.ts`, `src/audio/metronome.ts`
- Test: `src/audio/pitch.test.ts`

**Interfaces:**
- Produces:
  - `getAudioContext(): AudioContext`
  - `detectPitchFromBuffer(buffer: Float32Array, sampleRate: number): { freq: number | null; rms: number }` (autocorrelation + RMS noise gate `< 0.015` returns `null`)
  - `playChordAudio(midiNotes: number[], instrument: 'guitar' | 'piano'): void` (strummed/arpeggiated with **3.2–3.5s natural ring-out sustain** and low-pass harmonic decay)
  - `playScaleAudio(midiNotes: number[], instrument: 'guitar' | 'piano'): void`
  - `playReferenceTone(freq: number, durationSec?: number): void`
  - `DroneEngine` (`start(rootPc, volume)`, `setRoot(rootPc)`, `setVolume(v)`, `stop()`)
  - `MetronomeEngine` (Web Audio lookahead scheduler: 25ms timer / 100ms lookahead on `AudioContext.currentTime`, supports `bpm`, `beatsPerBar`, `subdivision`, and `onBeat(beatIndex, isAccent)` callback)

- [x] **Step 1: Write failing tests in `src/audio/pitch.test.ts`**
  Assert: Pure 440 Hz synthetic sine wave buffer detects `440 ± 1.5 Hz`; pure 82.41 Hz (Guitar low E) detects `82.41 ± 1.0 Hz`; silent / low-noise buffer (`amplitude 0.001`) returns `freq: null`.
- [x] **Step 2: Run test to verify failure**
- [x] **Step 3: Implement `context.ts`, `pitch.ts`, `synth.ts`, `drone.ts`, `metronome.ts`**
- [x] **Step 4: Run test to verify pass**
- [x] **Step 5: Commit**

---

### Task 6: Offline Storage, Backup Export/Import & Global App Shell

**Files:**
- Create: `src/storage/store.ts`, `src/context/AppContext.tsx`, `src/components/FloatingMetronome.tsx`, `src/App.tsx`
- Test: `src/storage/store.test.ts`

**Interfaces:**
- Produces:
  - `loadStore()`, `saveStore()`, `exportBackupJson(): string`, `importBackupJson(raw: string): { ok: true; data: AppStore } | { ok: false; error: string }` (validates JSON without mutating existing store on failure)
  - `AppProvider` & `useApp()` exposing: `activeTab`, `setActiveTab`, `instrument`, `setInstrument`, `bpm`, `setBpm`, `metroRunning`, `metroBeat`, `beatsPerBar`, `setBeatsPerBar`, `subdivision`, `setSubdivision`, `toggleMetronome`, `openChord(rootPc, qualityId)`, `openScale(rootPc, scaleKey)`, `sendToTransposer(progressionText)`, `store`, and store mutators.
  - `FloatingMetronome` rendered globally whenever `metroRunning && activeTab !== 'metronome'`.

- [x] **Step 1: Write failing tests in `src/storage/store.test.ts`**
  Assert: Round-trip `exportBackupJson` -> `importBackupJson` preserves progressions, songs, and settings; malformed JSON and missing required keys return `{ ok: false, error }` without throwing or overwriting existing state.
- [x] **Step 2: Run test to verify failure**
- [x] **Step 3: Implement `store.ts`, `AppContext.tsx`, `FloatingMetronome.tsx`, and `App.tsx` shell**
- [x] **Step 4: Run test to verify pass**
- [x] **Step 5: Commit**

---

### Task 7: Shared Interactive SVG & Canvas Visual Components

**Files:**
- Create: `src/components/GuitarChordSVG.tsx`, `src/components/GuitarFretboardSVG.tsx`, `src/components/PianoKeyboardSVG.tsx`, `src/components/CircleOfFifthsSVG.tsx`, `src/components/SpectrumCanvas.tsx`

**Interfaces:**
- Produces reusable dark-neon visual components supporting both display mode (Chord/Scale diagrams) and interactive click/tap mode (`onToggleNote` / `onToggleFret` for Reverse Chord Finder).

- [x] **Step 1: Implement all 5 SVG/Canvas components with subtle neon glow styling and responsive containers**
- [x] **Step 2: Verify TypeScript compilation** (`npx.cmd tsc --noEmit`)
- [x] **Step 3: Commit**

---

### Task 8: Feature Views — Tuner & Spectrum, Chord Dictionary (+ Reverse Finder), Transposer (+ Capo & Jam Loop)

**Files:**
- Create: `src/features/tuner/TunerView.tsx`
- Create: `src/features/chords/ChordDictionaryView.tsx`
- Create: `src/features/transposer/TransposerView.tsx`

**Interfaces:**
- Consumes: `src/theory/*`, `src/audio/*`, `src/components/*`, `src/context/AppContext.tsx`

- [x] **Step 1: Implement `TunerView.tsx`** (live mic `getUserMedia` with raw audio constraints, RMS gate, cents gauge with ±5¢ emerald in-tune zone, live `SpectrumCanvas` with peak Hz, A4 calibration 430–450 Hz, instrument presets with clickable reference tones, clear mic-denied fallback).
- [x] **Step 2: Implement `ChordDictionaryView.tsx`** (12 roots + `#/♭` toggle, search box, category tabs covering all 36+ chord qualities, Guitar voicings `< Prev | Next >` & Piano inversions, sustained ~3.2–3.5s Play Chord button, plus **Reverse Chord Finder** sub-mode where tapping frets/keys identifies chords live).
- [x] **Step 3: Implement `TransposerView.tsx`** (multiline progression/lyric input, `-1/+1` semitones & target key, sharp/flat toggle, clickable transposed chords, **Loopable Jam Playback** with Loop toggle + `2/4/8` beats-per-chord + active chord highlight + metronome sync, Capo Calculator, and Saved Progressions list).
- [x] **Step 4: Verify TypeScript compilation** (`npx.cmd tsc --noEmit`)
- [x] **Step 5: Commit**

---

### Task 9: Feature Views — Circle of Fifths, Scale Dictionary, Metronome, Practice (Ear Trainer & Drone), Reference & Songbook

**Files:**
- Create: `src/features/circle/CircleView.tsx`
- Create: `src/features/scales/ScaleDictionaryView.tsx`
- Create: `src/features/metronome/MetronomeView.tsx`
- Create: `src/features/practice/PracticeView.tsx` (Ear Trainer + Key Drone Pad)
- Create: `src/features/reference/ReferenceView.tsx` (Intervals Cheat Sheet, Common Progressions Library, Modes Guide)
- Create: `src/features/songbook/SongbookView.tsx` (Saved Songbook with Auto-Scroll + Offline JSON Export/Import Backup)
- Modify: `src/App.tsx` (wire all views into navigation)

- [x] **Step 1: Implement `CircleView.tsx`, `ScaleDictionaryView.tsx`, and `MetronomeView.tsx`**
- [x] **Step 2: Implement `PracticeView.tsx`, `ReferenceView.tsx`, and `SongbookView.tsx`**
- [x] **Step 3: Wire all views into `src/App.tsx` desktop sidebar and mobile bottom nav**
- [x] **Step 4: Verify TypeScript compilation** (`npx.cmd tsc --noEmit`)
- [x] **Step 5: Commit**

---

### Task 10: Full Verification, Offline PWA Build Audit & Live Launch

**Files:**
- Verify: `dist/sw.js`, `dist/manifest.webmanifest`, all unit tests, TypeScript check

- [x] **Step 1: Run full test suite**
  Run: `npx.cmd vitest run` — Expected: all tests PASS.
- [x] **Step 2: Run TypeScript type check & production PWA build**
  Run: `npx.cmd tsc --noEmit` and `npx.cmd vite build` — Expected: 0 errors, `dist/sw.js` and `dist/manifest.webmanifest` generated, zero external CDN URLs in `dist/index.html`.
- [x] **Step 3: Start preview server outside sandbox (`BypassSandbox: true`, `IsDaemon: true`) so user can open the live app directly in their browser**
- [x] **Step 4: Final commit**

---

### Task 11: Expand to the shipped 25-view studio

**Files:**
- Create: remaining `src/features/*` views listed in the design spec
- Modify: `src/App.tsx`, `src/context/AppContext.tsx`, `src/components/CommandPalette.tsx`

The original six-tool plan shipped, then the studio grew to 25 views. Each view below is implemented and wired into hash routing, sidebar/bottom nav, and the command palette.

- [x] **Studio Cockpit (Home)** — `src/features/home/StudioDashboardView.tsx`
- [x] **Kalimba Studio & Coach** — `src/features/kalimba/KalimbaView.tsx`
- [x] **Learn Piano & MIDI** — `src/features/midi/PianoCoachView.tsx`
- [x] **Chord Book & 30 Songs** — `src/features/chordbook/ChordBookView.tsx`
- [x] **Note Trainer** — `src/features/trainer/TrainerView.tsx`
- [x] **Audio Slowdowner & Stems** — `src/features/slowdowner/SlowdownerView.tsx`
- [x] **Groove & Telemetry Lab** — `src/features/telemetry/TelemetryGrooveView.tsx`
- [x] **4-Track Looper** — `src/features/looper/LooperView.tsx`
- [x] **Drum Machine & Pads** — `src/features/drummachine/DrumMachineView.tsx`
- [x] **Songwriter & MIDI** — `src/features/songwriter/SongwriterView.tsx`
- [x] **FX Pedalboard & 3D** — `src/features/fxrack/FxRackView.tsx`
- [x] **Audio→MIDI & TAB** — `src/features/transcriber/TranscriberView.tsx`
- [x] **Microtonal & .SCL** — `src/features/microtonal/MicrotonalView.tsx`
- [x] **Resynth & Riff Reel** — `src/features/resynth/ResynthReelView.tsx`
- [x] **Band Mesh & SysEx** — `src/features/bandsync/BandSyncView.tsx`
- [x] **Waterfall, Cam & AI Hub** — `src/features/ailabs/AiLabsView.tsx`
- [x] **Shared UI kit + Kalimba engine split** — `src/components/ui/`, `src/audio/kalimbaEngine.ts`
- [x] **Verify** — `npm test` and `npm run build` remain green after the 25-view studio shipped

---

### Task 12: Docs, README, and ESLint

- [x] **Sync design docs and marketing copy to 25 shipped views**
- [x] **Add root `README.md`**
- [x] **Add TypeScript-aware React ESLint config and make `npm run lint` pass**
