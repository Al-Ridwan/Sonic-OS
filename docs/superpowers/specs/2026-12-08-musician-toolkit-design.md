# Offline Cross-Platform Musician Toolkit — Design Document

**Date:** 2026-12-08
**Target Platforms:** Mobile (iOS / Android) & Windows Desktop
**Architecture:** Offline-First Progressive Web App (React + TypeScript + Vite + Web Audio API)

---

## 1. Intent & Why

Musicians switching between guitar, piano, and general practice typically juggle separate apps for tuning, looking up chord voicings, transposing songs, checking the Circle of Fifths, practicing scales, and keeping time — many of which require internet access or break offline.

This app brings all six tools into a single, 100% offline cross-platform toolkit with a shared music-theory engine and real-time local audio processing, so it works reliably anywhere on both Mobile and Windows.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **100% Offline Operation:** Zero runtime network requests. All theory data, audio synthesis, pitch detection, UI icons, and saved data live locally. Installable as a PWA via Service Worker (`vite-plugin-pwa`) on Windows and Mobile.
- **Unified Music-Theory Engine:** One pure TypeScript theory module (`src/theory/`) powers the Chord Dictionary, Transposer, Circle of Fifths, and Scale Explorer so enharmonics, intervals, and voicings stay consistent everywhere.
- **Real-Time Audio Processing:** Low-latency microphone pitch detection + FFT frequency spectrum analyzer, procedural guitar/piano chord playback, and sample-accurate metronome scheduling via Web Audio API.
- **Cross-Tool Integration:** Selecting a key or chord in the Circle of Fifths or Transposer links directly to the Chord Dictionary and Scale Explorer.
- **Responsive Layout:** Clean bottom tab navigation on mobile viewports and sidebar navigation on Windows desktop viewports.

### Non-Goals (v1)
- Cloud sync, user accounts, or backend APIs.
- Multitrack audio recording or DAW editing.
- Bundling large recorded audio sample packs or external web fonts.
- Native app-store binary packaging (Capacitor / Electron) — architecture stays cleanly wrappable for a later phase.

### Anti-Goals
- Jittery or unreadable tuner needle/frequency display.
- Silent failures when microphone access is denied or unavailable (must show a clear recovery prompt and still allow reference-tone tuning).
- Broken touch targets on mobile or cramped layouts on Windows desktop.
- Any dependency on external CDNs, Google Fonts, or remote APIs.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. React + TypeScript PWA (Chosen)** | Single TypeScript codebase with Web Audio API (`AnalyserNode`, autocorrelation pitch detection, procedural synthesis) and SVG/Canvas visuals. Installable offline via Service Worker; wrappable with Capacitor/Electron later. | App-store packaging is a separate wrapper step. | **Chosen** — Node.js is already installed, Web Audio handles real-time FFT and synthesis cleanly across Mobile & Windows, and 100% offline PWA works immediately. |
| **2. React Native + Expo (with Windows/Web)** | Native mobile apps from one TypeScript codebase. | Real-time mic PCM streaming and low-latency audio synthesis across iOS, Android, and Windows require native audio bridges and heavier platform setup. | Rejected |
| **3. Flutter (Dart)** | Native iOS, Android, and Windows from one Dart codebase. | Flutter SDK and C++/mobile toolchains are not installed on this machine. | Rejected |

---

## 4. Architecture Overview

```
src/
├── theory/          # Pure TypeScript music theory engine (unit-tested)
│   ├── notes.ts     # Chromatic scale, enharmonic spelling, MIDI/Hz conversion
│   ├── chords.ts    # Chord formulas, intervals, parser, guitar voicings & piano inversions
│   ├── scales.ts    # Scale definitions, fretboard/keyboard note mapping
│   ├── circle.ts    # Circle of Fifths keys, signatures, diatonic chords
│   └── transpose.ts # Chord progression parser, key transposition, capo calculator
├── audio/           # Web Audio API engine (zero external audio files)
│   ├── context.ts   # Shared lazy AudioContext manager (unlocks on user gesture)
│   ├── tuner.ts     # Mic stream, autocorrelation pitch detector, FFT spectrum reader
│   ├── synth.ts     # Procedural guitar (plucked) & piano (warm electric/acoustic) synth + reference tone
│   └── metronome.ts # Lookahead scheduler (AudioContext.currentTime) for drift-free beats
├── storage/         # localStorage persistence for saved progressions & user preferences
├── components/      # Reusable visual components (GuitarFretboardSVG, PianoKeyboardSVG, SpectrumCanvas, CircleSVG)
└── features/        # Six top-level tool views + shared navigation state
    ├── tuner/
    ├── chords/
    ├── transposer/
    ├── circle/
    ├── scales/
    └── metronome/
```

---

## 5. Feature Specifications

### 5.1 Instrument Tuner & Spectrum Analyzer
- **Input:** Browser `navigator.mediaDevices.getUserMedia({ audio: true })` with echoCancellation/noiseSuppression/autoGainControl disabled for raw pitch accuracy.
- **Pitch Detection:** Normalized autocorrelation (YIN-style) with RMS noise gate and short median/moving-average smoothing to eliminate needle jitter.
- **Display:**
  - Large detected note name + octave (e.g., `E2`), exact frequency in Hz (e.g., `82.41 Hz`), and cents offset (`-50¢` to `+50¢`).
  - Visual tuning meter with green in-tune zone (`±5¢`).
  - Real-time Canvas **Spectrum Analyzer** showing frequency magnitude across audible instrument range (50 Hz – 2000 Hz logarithmic scale) with peak frequency readout.
- **Controls:**
  - Instrument presets: Chromatic, Guitar (Standard, Drop D, DADGAD, Half-Step Down), Bass (4-string Standard), Ukulele (GCEA), Violin (GDAE). Clicking any preset string plays its reference tone.
  - Adjustable A4 calibration (`430 Hz – 450 Hz`, default `440 Hz`).
  - Graceful fallback UI if microphone permission is denied.

### 5.2 Chord Dictionary (Guitar & Piano Modes)
- **Coverage:** All 12 chromatic roots (with `#` / `♭` enharmonic toggle) × comprehensive chord quality library (~35+ qualities grouped by category: Triads & Power `Major, Minor, 5, dim, aug, sus2, sus4`; 6th & Add `6, m6, 6/9, m6/9, add9, madd9, add11`; 7th `7, maj7, m7, mMaj7, dim7, m7b5, 7sus4, 7sus2, aug7, augMaj7, 7b5, 7#5`; Extended & Altered `9, maj9, m9, 9sus4, 7b9, 7#9, 7#11, 7b13, 11, maj11, m11, 13, maj13, m13`), plus search/quick-filter input (e.g., typing `Cadd9`, `F#m7b5`, `G7#9`) and slash-chord/inversion support.
- **Mode Toggle — Guitar:**
  - Interactive SVG fretboard diagram showing fret range, muted (`×`) and open (`○`) strings, finger dots with finger numbers, barre arcs, and root-note accent color.
  - Multiple playable voicing variants per chord (open shapes, barre shapes, higher-neck voicings) generated/curated with a `< Prev | Variant 1 of N | Next >` selector.
- **Mode Toggle — Piano:**
  - Interactive 2-octave SVG keyboard highlighting chord tones with root note distinct from chord tones.
  - Voicing/inversion selector (`Root Position`, `1st Inversion`, `2nd Inversion`, and `3rd Inversion` for 4+ note chords).
- **Details & Audio:**
  - Displays note names and interval formula (e.g., `1 – ♭3 – 5 – ♭7`).
  - **Play** button synthesizes a realistic strummed guitar sound (in Guitar mode) or chord/arpeggio piano sound (in Piano mode) with a warm, natural ring-out sustain (~3–3.5 seconds with gradual harmonic decay).
- **Reverse Chord Finder (Sub-mode inside Chord Dictionary):**
  - Toggle to **Identify Chord** mode: tap frets on the interactive Guitar fretboard or keys on the Piano keyboard, and the theory engine identifies matching chord names (including inversions/slash chords) ranked by closest fit, with a Play button to hear the tapped voicing.

### 5.3 Chord Transposer, Capo Calculator & Saved Progressions
- **Input:** Multiline text area accepting either plain chord sequences (`C G Am F`) or chord-and-lyric sheets with bracketed chords (`[C]Let it [G]be`) or chord-over-lyric lines.
- **Transposition Controls:**
  - Shift by semitones (`-11` to `+11`) via `-1` / `+1` steppers or target key dropdown.
  - Enharmonic preference toggle (`Auto`, `Sharps #`, `Flats ♭`).
- **Output & Loopable Jam Playback:**
  - Live transposed preview where every detected chord is clickable (opens a quick chord diagram preview or jumps to the Chord Dictionary).
  - **Play / Loop Progression** controls step through detected chords in sync with the global BPM, with a **Loop** toggle, selectable beats per chord (`2`, `4`, or `8`), optional metronome click sync, and live highlighting of the currently playing chord so the user can jam or practice scales over it.
- **Capo Calculator (Guitar):**
  - Evaluates capo frets `0` through `9`, shows the resulting chord shapes for each fret, and highlights the easiest open-chord positions (e.g., `Capo 3: G – D – Em – C`).
- **Saved Progressions:**
  - Save, rename, load, and delete progressions in `localStorage`. Includes 3 built-in starter progressions so the tool is immediately interactive.

### 5.4 Circle of Fifths
- **Visual:** Interactive SVG wheel with 12 outer Major keys (`C` at 12 o'clock) and 12 inner relative Minor keys (`Am` inside `C`).
- **Interaction:**
  - Clicking any Major or Minor wedge selects that key and highlights its 7 diatonic chords (`I, ii, iii, IV, V, vi, vii°` for Major; `i, ii°, III, iv, v, VI, VII` for Minor) plus key signature accidentals.
  - Clicking a diatonic chord pill plays the chord and offers one-click navigation to **Open in Chord Dictionary**.
  - One-click **Explore Scale** button jumps to the Scale Explorer preloaded with that key and Major/Minor scale.

### 5.5 Scale Explorer
- **Controls:** Root note selector (12 roots), Scale selector (`Major`, `Natural Minor`, `Harmonic Minor`, `Melodic Minor`, `Major Pentatonic`, `Minor Pentatonic`, `Blues`, `Dorian`, `Phrygian`, `Lydian`, `Mixolydian`), Instrument mode toggle (`Guitar` / `Piano`), and label toggle (`Notes` vs `Intervals`).
- **Visual:**
  - **Guitar:** Horizontal scrollable 15-fret SVG fretboard with fret inlays, root notes highlighted in accent color, and other scale tones clearly marked.
  - **Piano:** 2-octave SVG keyboard with root and scale tones highlighted.
- **Audio:** **Play Scale** button plays the scale ascending (and optionally descending) using the active instrument synth.

### 5.6 Metronome & Tap Tempo (Global Background Playback)
- **Architecture:** Metronome scheduler and playback state live at the app-shell level (`src/audio/metronome.ts` + global React context) so the metronome continues running seamlessly when switching to any other tool (e.g., practicing scales or chords). Global BPM is shared with the Transposer's **Play Progression** feature.
- **Floating Background Pop-up:** Whenever the metronome is actively running and the user is on any other tab, a compact floating neon pop-up pill appears in the corner (bottom-right on desktop, above the bottom nav on mobile) showing a pulsing beat LED, current BPM with quick `-` / `+` controls, **Play/Stop** toggle, and a click-to-open shortcut back to the Metronome tab.
- **Timing Engine:** Web Audio API lookahead scheduler (25ms JS timer scheduling audio clicks 100ms ahead on `AudioContext.currentTime`) so beats never drift.
- **Controls:**
  - BPM (`30 – 240`) with slider, `-1` / `+1` / `-5` / `+5` buttons, and **Tap Tempo** button (averages last 4 taps).
  - Time signatures: `2/4`, `3/4`, `4/4`, `5/4`, `6/8`.
  - Subdivisions: Quarter, Eighth, Triplet.
  - Visual beat pulses with distinct accent pitch and color on beat 1.

### 5.7 Ear Trainer & Key Drone Pad (Offline Practice)
- **Ear Trainer Modes:** Interval Recognition (Minor 2nd through Octave) and Chord Quality Recognition (Major, Minor, dim, aug, sus2, sus4, 7, maj7, m7, add9). Plays a random prompt using the active instrument synth (with sustained ring-out), **Replay** button, multiple-choice answer buttons with instant visual feedback, and local session/best streak tracking in `localStorage`.
- **Key Drone Pad:** Continuous warm root-and-fifth Web Audio drone in any of the 12 keys with volume slider and smooth fade-in/fade-out, ideal for ear tuning, scale practice, and improvisation.

### 5.8 Music Theory Quick Reference (Integrated with Circle & Scales)
- **Intervals Cheat Sheet:** All 12 intervals with semitone count, formula, and one-tap audio preview.
- **Common Progressions Library:** Curated Pop, Rock, Blues, and Jazz progressions (`I–V–vi–IV`, `ii–V–I`, `12-Bar Blues`, `i–VI–III–VII`, `I–vi–IV–V`, etc.) auditionable in any key with a one-click **Send to Transposer / Jam Player** action.
- **Modes & Key Signatures Guide:** Quick breakdown of all 7 modes (Ionian through Locrian) with characteristic intervals and mood, linked straight into the Scale Dictionary.

### 5.9 Songbook (Auto-Scroll) & Offline Backup
- **Songbook:** Save full chord-and-lyric sheets locally in `localStorage` with title, artist, key, BPM, and capo. Includes a clean performance view with **Auto-Scroll** (play/pause + speed slider) and clickable chords.
- **Offline Backup Export / Import:** Export all saved songs, progressions, and preferences to a single `.json` file and import them back on Windows or Mobile without needing cloud sync.

---

## 6. Visual Direction (User-Decided) & Agent Calls

### User-Decided Visual Direction
- **Dark Futuristic Neon Vibe (Subtle, Refined Glow):** Deep obsidian/midnight surfaces (`#060912` / `#0c1221`), glassmorphic panels with subtle luminous cyan/violet edge glows and soft ambient halos (tasteful and balanced — not overdone), electric cyan (`#00f0ff`), neon violet (`#d078ff`), and neon emerald (`#00ff9d` for in-tune indicators and active beats) accents, and crisp geometric typography using native system UI + monospace fonts (zero external font downloads offline).

### Design Calls Made by Agent (Review & Override Welcome)
1. **Audio Synthesis:** Procedural Web Audio synthesis (plucked Karplus-Strong/filtered sawtooth for guitar, warm harmonic envelope for piano) rather than large MP3/WAV sample libraries, keeping the offline PWA bundle tiny (<500 KB) and instant to load.
2. **Storage:** `localStorage` for saved progressions and user settings (instrument mode, A4 calibration, enharmonic preference) — simple, synchronous, and completely offline.
3. **Navigation:** Persistent global instrument-mode preference (Guitar/Piano) synced across Chord Dictionary, Scale Explorer, and Transposer playback, while still switchable inside each tool.

---

## 7. Left to the Builder

- Exact Tailwind/CSS styling tokens and responsive breakpoints.
- Guitar voicing algorithm / curated voicing dataset details (must guarantee playable fret spans `<= 4` frets and valid muted/open string markings).
- Unit test suite layout (`vitest`) covering `src/theory/` (notes, chords, scales, circle, transposer, capo calculator) and verification builds.
- PWA manifest icons (generated locally as SVG/PNG assets).
