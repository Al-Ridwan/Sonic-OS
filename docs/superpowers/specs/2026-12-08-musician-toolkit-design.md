# SONIC.OS — Design Document

**Date:** 2026-12-08  
**Updated:** 2026-12-23 (synced to the shipped 25-view studio)  
**Target Platforms:** Mobile (iOS / Android) & Windows Desktop  
**Architecture:** Offline-first Progressive Web App (React 19 + TypeScript + Vite + Web Audio API + Web MIDI)

---

## 1. Intent & Why

Musicians switching between guitar, piano, kalimba, drums, and general practice typically juggle separate apps for tuning, chord voicings, transposition, theory, timing, looping, and performance — many of which require internet access or break offline.

SONIC.OS is a single 100% offline cross-platform studio with a shared music-theory engine, real-time local audio processing, and 25 shipped views. It works reliably on Mobile and Windows. Optional cloud sync can be enabled later with a signed-in account; the studio remains fully usable unsigned-in and offline.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Offline-first operation:** Theory data, audio synthesis, pitch detection, UI icons, and saved data live locally. Installable as a PWA via Service Worker (`vite-plugin-pwa`) on Windows and Mobile. The app must work fully unsigned-in and offline.
- **Unified Music-Theory Engine:** One pure TypeScript theory module (`src/theory/`) powers chord, scale, circle, transpose, kalimba, piano curriculum, and MIDI helpers so enharmonics, intervals, and voicings stay consistent.
- **Real-Time Audio Processing:** Low-latency microphone pitch detection, FFT spectrum analysis, procedural instrument synthesis, stem isolation, FX, looping, and sample-accurate metronome scheduling via Web Audio API.
- **Cross-Tool Integration:** Key, chord, scale, BPM, and song context can move between tools (Circle → Chord Dictionary / Scale Dictionary, Transposer jam playback, Command Palette jumps).
- **Responsive Layout:** Bottom tab navigation on mobile viewports and sidebar navigation on Windows desktop viewports.
- **Local persistence:** `localStorage` is the source of truth for saved studio data. Optional cloud sync, when configured and signed in, mirrors those blobs without replacing the offline cache.

### Non-Goals
- Requiring an account or network connection to use any of the 25 studio views.
- Native app-store binary packaging (Capacitor / Electron) — architecture stays cleanly wrappable for a later phase.
- Bundling large recorded audio sample packs or external web fonts.
- Rebuilding band mesh sync on the cloud realtime layer (band sync stays local P2P; cloud realtime is designed so that layer can be shared later).

### Anti-Goals
- Jittery or unreadable tuner needle/frequency display.
- Silent failures when microphone access is denied or unavailable (must show a clear recovery prompt and still allow reference-tone tuning).
- Broken touch targets on mobile or cramped layouts on Windows desktop.
- Any required dependency on external CDNs, Google Fonts, or remote APIs for core studio use.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. React + TypeScript PWA (Chosen)** | Single TypeScript codebase with Web Audio API, Web MIDI, SVG/Canvas visuals, and a Service Worker. | App-store packaging is a separate wrapper step. | **Chosen** — works immediately as an offline PWA on Mobile and Windows. |
| **2. React Native + Expo (with Windows/Web)** | Native mobile apps from one TypeScript codebase. | Real-time mic PCM streaming and low-latency audio across iOS, Android, and Windows need native bridges. | Rejected |
| **3. Flutter (Dart)** | Native iOS, Android, and Windows from one Dart codebase. | Flutter SDK and C++/mobile toolchains were not the installed stack. | Rejected |

---

## 4. Architecture Overview

```
src/
├── theory/          # Pure TypeScript music theory, curricula, MIDI import/export
├── audio/           # Web Audio engine, synth, metronome, drums, stems, kalimba playback
├── storage/         # localStorage persistence and JSON backup
├── sync/            # Optional cloud document sync; localStorage remains the offline cache
├── context/         # App shell: tabs, metronome, MIDI, store, practice streak
├── components/      # Shared visuals, transport, command palette, UI kit
│   └── ui/          # Button, Knob, Panel, Transport, Select, Notice
└── features/        # 25 shipped studio views + profile/cloud screen
    ├── home/            Studio Cockpit
    ├── tuner/           Tuner & Live Chord
    ├── kalimba/         Kalimba Studio & Coach
    ├── midi/            Learn Piano & MIDI
    ├── chords/          Chord Dictionary
    ├── chordbook/       Chord Book & 30 Songs
    ├── circle/          Circle of Fifths
    ├── scales/          Scale Dictionary
    ├── reference/       Theory Guide
    ├── trainer/         Note Trainer
    ├── practice/        Ear & Drone Pad
    ├── metronome/       Metronome Lab
    ├── slowdowner/      Audio Slowdowner & Stems
    ├── telemetry/       Groove & Telemetry Lab
    ├── transposer/      Transposer & Band
    ├── looper/          4-Track Looper
    ├── drummachine/     Drum Machine & Pads
    ├── songwriter/      Songwriter & MIDI
    ├── songbook/        Songbook & Stage
    ├── fxrack/          FX Pedalboard & 3D
    ├── transcriber/     Audio→MIDI & TAB
    ├── microtonal/      Microtonal & .SCL
    ├── resynth/         Resynth & Riff Reel
    ├── bandsync/        Band Mesh & SysEx
    ├── ailabs/          Waterfall, Cam & AI Hub
    └── profile/         Profile & optional cloud sync
```

Hash routing (`#/tuner`, `#/kalimba`, …) selects the active view. Feature modules are lazy-loaded.

---

## 5. Shipped Feature Specifications (25 views)

### 5.1 Studio Cockpit (Home)
Launch dashboard with flagship tools, practice streak, piano/kalimba mastery progress, saved-song counts, and instant chord/kalimba pads.

### 5.2 Instrument Tuner & Spectrum Analyzer
- Microphone `getUserMedia` with echo cancellation / noise suppression / auto-gain disabled.
- Autocorrelation pitch detection with RMS noise gate and smoothing.
- Note, Hz, cents meter, spectrum analyzer, instrument presets, A4 calibration, and mic-denied fallback with reference tones.
- Live chord identification from the detected pitch set.

### 5.3 Kalimba Studio & Coach
Playable 17-key and 21-key boards, chord shapes, mastery lessons, saved KTabs, public-domain KTab library, QWERTY play, and microphone verification. Playback lives in `src/audio/kalimbaEngine.ts`; theory lives in `src/theory/kalimba.ts`.

### 5.4 Learn Piano & MIDI
88-key piano conservatory with tiered lessons, Web MIDI input, and local mastery progress.

### 5.5 Chord Dictionary (Guitar & Piano)
Chromatic roots, large quality library, search, guitar voicings, piano inversions, sustained playback, and reverse chord finder by tapping frets or keys.

### 5.6 Chord Book & Public-Domain Songs
Personal chord collections plus a built-in public-domain song library, persisted locally.

### 5.7 Circle of Fifths
Interactive major/minor wheel, diatonic chords, key signatures, and jumps into Chord Dictionary and Scale Dictionary.

### 5.8 Scale Dictionary
Root and scale selection, guitar fretboard and piano keyboard maps, note/interval labels, and scale playback. Includes modes and common guitar/bass tunings.

### 5.9 Music Theory Quick Reference
Intervals cheat sheet, common progressions, and modes guide, linked into other theory tools.

### 5.10 Note Trainer
88-key / fretboard note recognition practice with local scoring.

### 5.11 Ear Trainer & Key Drone Pad
Interval and chord-quality recognition plus a continuous key drone for ear training and improvisation.

### 5.12 Metronome Lab
Global background metronome with tap tempo, time signatures, subdivisions, gap click, speed trainer, polyrhythms, and a floating controller that stays visible across tabs.

### 5.13 Audio Slowdowner & Stem Isolator
Load local audio, slow down without chipmunking where supported, A-B loop, and isolate vocal/bass/guitar/drum-style stems in the browser.

### 5.14 Groove & Telemetry Lab
Timing telemetry, groove extraction, and practice stats stored locally.

### 5.15 Transposer, Capo Calculator & Backing Band
Transpose chord sheets without mangling English words, capo suggestions, saved progressions, and loopable jam playback locked to global BPM.

### 5.16 4-Track Looper
Quantized multi-track looping, overdub, mix, and WAV export.

### 5.17 Drum Machine & Pads
Step sequencer, MPC-style pads, acoustic kit view, and locally saved custom beats.

### 5.18 Visual Songwriter & MIDI Arranger
Arrange song sections and export MIDI.

### 5.19 Songbook & OLED Stage Mode
Saved chord-and-lyric sheets, auto-scroll, clickable chords, and a high-contrast stage view. JSON backup export/import covers core studio data.

### 5.20 FX Pedalboard & 3D Room
Modular effects, convolution IR, and binaural/HRTF panning.

### 5.21 Audio→MIDI, Guitar TAB & Kalimba Transcriber
Live or loaded-audio transcription into MIDI, TAB, or kalimba notation.

### 5.22 Microtonal & Scala (.scl) Lab
Alternate tunings and Scala file support.

### 5.23 Granular Resynth & Riff Reel
Granular resynthesis and a riff-reel video export path.

### 5.24 Band Mesh & Hardware SysEx
Local WebRTC band sync (no cloud STUN required) plus MIDI SysEx patch storage. This remains a local mesh; it is not rebuilt on the cloud realtime helper.

### 5.25 Waterfall, Cam & AI Hub
Harmonic waterfall, RT60 estimate, posture camera, and a modular local AI/pack hub.

### 5.26 Profile & optional cloud sync
Not one of the 25 studio tools. Sign-in/sign-up and sync status live here. Sync stays off until Supabase is configured and the user is signed in.

---

## 6. Original core-tool detail (still in force)

The original six-tool design remains the contract for tuner accuracy, chord coverage, transposer lyric safety, circle/scale linking, and background metronome behavior. Later views reuse the same theory engine, audio context, global BPM, and neon shell.

**Tuner:** YIN-style autocorrelation, `±5¢` in-tune zone, A4 `430–450 Hz`, presets for chromatic/guitar/bass/ukulele/violin.  
**Chords:** Guitar and piano modes, reverse finder, ~3.2–3.5s ring-out.  
**Transposer:** Bracketed `[C]` and chord-over-lyric sheets; English words such as `A` in lyrics are not transposed. Capo frets `0–9`.  
**Metronome:** Lookahead scheduler on `AudioContext.currentTime`; continues across tab switches.

---

## 7. Visual Direction

Dark futuristic neon: `#060912` / `#0c1221` surfaces, cyan `#00f0ff`, violet `#d078ff`, emerald `#00ff9d`, native system UI + monospace fonts, no external font downloads.

Shared controls live in `src/components/ui/` so tools can share buttons, knobs, panels, transport, selects, and notices without changing behavior.

---

## 8. Persistence

`localStorage` holds studio data, including:

- `sonic-os-musician-store-v1` — preferences, progressions, songs
- Kalimba mastery and saved tabs
- Custom drum beats
- Chord book collections
- Piano mastery
- Practice streak
- Theme
- SysEx patches
- Timing telemetry

JSON backup export/import covers the core store plus a subset of auxiliary keys. Clearing site data clears this local studio.

Optional cloud sync, when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, stores the same blobs as generic per-user documents. Unsigned-in and offline use never depends on that path.

---

## 9. Left to the Builder

- Exact Tailwind/CSS tokens and responsive breakpoints.
- Guitar voicing dataset details (playable fret spans, mute/open markings).
- Unit tests (`vitest`) for theory, pitch, storage, and later shipped helpers.
- PWA icons generated locally as SVG.
- Live Supabase project setup (schema apply + env keys) when cloud sync is turned on.
