export interface GuideSection {
  heading: string;
  body: string;
  keyFormula?: string;
  drill: string;
}

export interface KnowledgeChapter {
  id: string;
  category: 'Guitar' | 'Vocals' | 'Piano' | 'Theory' | 'Rhythm' | 'Ear' | 'Sight-Reading' | 'Songwriting';
  title: string;
  summary: string;
  readTimeMin: number;
  accent: string;
  sections: GuideSection[];
}

export const KNOWLEDGE_BASE_CHAPTERS: KnowledgeChapter[] = [
  {
    id: 'kb-guitar',
    category: 'Guitar',
    title: 'Guitar Mastery, CAGED & Melodic Soloing Playbook',
    summary: 'From clean barre chords and fret-hand ergonomics to chord-tone targeting, expressive bends, and phrasing.',
    readTimeMin: 6,
    accent: 'border-cyan-500/35 text-cyan-300',
    sections: [
      {
        heading: '1. Clean Chords & Barre Leverage Physics',
        body: 'Do not squeeze the neck like a vise with your thumb. Pull gently back with your fretting arm while anchoring the guitar body with your strumming forearm, and roll your index finger slightly onto its bony outer edge right behind the fret wire.',
        keyFormula: 'Thumb behind 2nd fret • Finger 2–3 mm behind fret wire • Relaxed wrist (<20° tilt)',
        drill: 'Fret an F major barre chord, pluck all 6 strings one by one, release completely for 2 seconds, and re-fret cleanly 10 times.',
      },
      {
        heading: '2. The CAGED Fretboard Map',
        body: 'Every chord and scale repeats across the neck in 5 interlocking shapes named after open C, A, G, E, and D chords. Memorizing where the Root sits inside each shape unlocks the entire 22-fret neck in any key.',
        keyFormula: 'C → A → G → E → D (always cycles in this order up the neck)',
        drill: 'Play a C major triad in all 5 CAGED positions up to the 12th fret without breaking tempo at 70 BPM.',
      },
      {
        heading: '3. Soloing Beyond Scales: Chord-Tone Targeting',
        body: 'Running pentatonic scales up and down sounds mechanical because it ignores chord changes. Great soloists land on the 3rd or 7th of the active chord on beat 1—the 3rd defines major/minor color and creates instant melodic resolution.',
        keyFormula: 'Strong Beats (1 & 3) = Chord Tones (1, 3, 5, 7) • Weak Beats = Scale Passing Tones',
        drill: 'Open Guitar Solo Lab in Music Academy, turn on Slow Blues in A, and end every 2-bar phrase on a gold highlighted chord tone.',
      },
      {
        heading: '4. Expressive Bends, Vibrato & Space',
        body: 'Always support string bends with 2 or 3 fingers behind the bending finger and rotate from the wrist (like turning a doorknob), not just finger strength. Leave 30–40% silence between phrases so your solo breathes like a vocalist.',
        keyFormula: 'Half-step bend = +100¢ • Whole-step bend = +200¢ • Pitch before vibrato',
        drill: 'Use the String Bend Trainer in Guitar Solo Lab to lock 5 whole-step bends in a row within ±15 cents.',
      },
      {
        heading: '5. Angelic & Unconventional Alternate Tunings (Open C, FACGCE, Orkney)',
        body: 'Standard EADGBE is built for versatility, but alternate tunings turn the guitar into an orchestral harp. Open C (CGCGCE) gives a massive low-C drone where 1-finger barres at frets 5 and 7 create soaring F and G chords. Angelic Cmaj9 (CGDGBE), FACGCE (Fmaj9), DAEAC#E (Open Aadd9), and Orkney (CGDGAD) let open strings ring continuously as shimmering drones behind simple 1–2 finger melodies.',
        keyFormula: 'Open C: C–G–C–G–C–E • Angelic Cmaj9: C–G–D–G–B–E • FACGCE: F–A–C–G–C–E • Orkney: C–G–D–G–A–D',
        drill: 'Select Guitar Open C (CGCGCE) in Tuner & Live Chord, tune all 6 strings, then slide 0-2-0-2-0-0 → 0-4-0-4-0-0 → 0-5-0-5-0-0 letting open C & G strings ring like a harp.',
      },
    ],
  },
  {
    id: 'kb-vocals',
    category: 'Vocals',
    title: 'Vocal Technique, Breath Control & Pitch Mastery',
    summary: 'A practical singer’s blueprint covering diaphragmatic support, eliminating pitch scoop, mixed voice, and daily warm-ups.',
    readTimeMin: 6,
    accent: 'border-rose-500/35 text-rose-300',
    sections: [
      {
        heading: '1. Diaphragmatic Breath Support (The Engine)',
        body: 'Pitch wobble and flat high notes almost always come from shallow chest breathing or pushing too much air. Inhale low so your ribs and belly expand 360° while your shoulders stay completely still, then meter out a steady, narrow stream of air.',
        keyFormula: '4s Silent Low Inhale → 2s Suspended Hold → 6–8s Steady Exhale on "sss" or lip trill',
        drill: 'Run 4 cycles of the Breath Support Pacer in Vocal Coach before singing a single lyric.',
      },
      {
        heading: '2. Eliminating Pitch Scooping & Sharp/Flat Drift',
        body: 'Scooping happens when your ear hears the pitch after you start singing instead of before. Audiate (hear mentally) the exact pitch for half a second before releasing sound, and keep your larynx neutral rather than reaching your chin upward on high notes.',
        keyFormula: 'Think pitch first → Neutral jaw/chin → Steady air speed = ±15¢ pitch lock',
        drill: 'In Vocal Coach, hold 5 sustained notes in your calibrated range until the Pitch Lock meter hits 100% emerald.',
      },
      {
        heading: '3. Chest, Head & Mixed Voice Transitions',
        body: 'Your "break" (passaggio) occurs when you pull heavy chest voice too high. Lighten the vocal weight gradually as you ascend—imagine the resonance shifting forward behind your nose and cheekbones ("mask resonance") with slightly taller vowel shapes ("uh" / "oh").',
        keyFormula: 'Lower Notes = Chest Warmth • Bridge = Forward Mask Mix • High Notes = Light Head Resonance',
        drill: 'Sing gentle Octave Siren Glides on "ng" or lip trills from the bottom to the top of your measured range with zero strain.',
      },
      {
        heading: '4. Record-and-Review Habit & Vocal Health',
        body: 'Because skull bone conduction distorts how you hear your own voice, recording 15-second takes and reviewing them against a pitch trace accelerates improvement 5× faster than singing blindly. Hydrate continuously and stop immediately if your throat feels scratchy.',
        keyFormula: '10–15 min focused daily practice > 2-hour strained marathon',
        drill: 'Use Record & Review in Vocal Coach on a 5-note scale, listen back, and correct any note that drifted rose/flat.',
      },
    ],
  },
  {
    id: 'kb-piano',
    category: 'Piano',
    title: 'Piano Technique, Shell Voicings & Two-Hand Independence',
    summary: 'Ergonomic hand posture, smooth voice leading, left-hand comping, and modern R&B/Jazz chord voicings.',
    readTimeMin: 5,
    accent: 'border-fuchsia-500/35 text-fuchsia-300',
    sections: [
      {
        heading: '1. Curved Fingers & Arm Weight',
        body: 'Keep wrists level with the keybed and knuckles gently arched as if holding a small ball. Generate volume by dropping relaxed arm weight into the key rather than slapping from stiff fingers.',
        keyFormula: 'Neutral wrist • Curved knuckles • Relaxed shoulders',
        drill: 'Play a 5-finger C–G scale hands together at 60 BPM, alternating soft (pp) and full (f) arm weight.',
      },
      {
        heading: '2. Voice Leading & Closest Inversions',
        body: 'Instead of jumping your right hand between root-position chords, keep common tones stationary and move other notes by just 1 or 2 semitones. For C → G → Am → F, try C (C-E-G) → G/B (B-D-G) → Am (C-E-A) → F (C-F-A).',
        keyFormula: 'Keep shared notes on the same keys → move remaining voices by step',
        drill: 'Practice I–V–vi–IV in C, G, and F using inversions that stay inside a single octave.',
      },
      {
        heading: '3. Shell Voicings (1–3–7) & Neo-Soul Color',
        body: 'The 5th is the least essential note in a 7th chord. Playing Root + 7th in the left hand and 3rd + 9th (or 13th) in the right hand instantly produces wide, pro-sounding studio voicings without muddy low-end clutter.',
        keyFormula: 'LH: Root + 7th (or Root + 3rd) • RH: 3rd + 5th + 9th',
        drill: 'Play Dm9 → G13 → Cmaj9 using LH shells and RH upper extensions.',
      },
    ],
  },
  {
    id: 'kb-theory',
    category: 'Theory',
    title: 'Functional Harmony, Modes & Pro Reharmonization',
    summary: 'Master diatonic chord functions, secondary dominants, modal interchange, and the 7 modes with clear formulas.',
    readTimeMin: 7,
    accent: 'border-amber-500/35 text-amber-300',
    sections: [
      {
        heading: '1. The Three Harmonic Functions',
        body: 'Every diatonic chord belongs to one of three gravity families: Tonic (home/rest: I, iii, vi), Subdominant (departure/lift: ii, IV), and Dominant (tension pulling home: V, vii°). Great progressions create an arc: Home → Departure → Tension → Home.',
        keyFormula: 'Major Diatonic: Imaj7 – ii7 – iii7 – IVmaj7 – V7 – vi7 – viiø7',
        drill: 'Analyze any song in Chord Book by labeling each chord T (Tonic), S (Subdominant), or D (Dominant).',
      },
      {
        heading: '2. Secondary Dominants & Modal Interchange',
        body: 'To make any chord feel momentarily like home, precede it with its own V7 chord (e.g., E7 before Am in C major = V7/vi). To add cinematic bittersweet emotion, borrow chords from the parallel minor key: iv (Fm), bVI (Abmaj7), or bVII (Bb).',
        keyFormula: 'V7/x = Dominant 7th a 5th above target • Borrowed Minor Colors = iv, bVImaj7, bVII',
        drill: 'In AI Coach & Songwriter, take C – G – Am – F and click Secondary Dominants and Modal Interchange to hear the shift.',
      },
      {
        heading: '3. The 7 Modes by Emotional Brightness',
        body: 'Order the 7 modes from brightest to darkest by flattening one note at a time: Lydian (#4, dreamy) → Ionian (natural, happy) → Mixolydian (b7, rock/blues) → Dorian (b3 b7, funky/cool) → Aeolian (b3 b6 b7, sad) → Phrygian (b2, dark/Spanish) → Locrian (b2 b5, tense).',
        keyFormula: 'Brightest → Darkest: Lydian > Ionian > Mixolydian > Dorian > Aeolian > Phrygian > Locrian',
        drill: 'Turn on a D drone in Ear & Drone Pad and play D Lydian, D Dorian, and D Phrygian over the same D bass note.',
      },
    ],
  },
  {
    id: 'kb-rhythm',
    category: 'Rhythm',
    title: 'Rhythm, Subdivision & Internal Pocket Science',
    summary: 'Build rock-solid timing with 16th-note subdivisions, gap-click training, swing feel, and polyrhythms.',
    readTimeMin: 5,
    accent: 'border-emerald-500/35 text-emerald-300',
    sections: [
      {
        heading: '1. Subdivide Everything Internally',
        body: 'Rushing and dragging happen when you guess the space between slow beats. Counting "1-e-&-a, 2-e-&-a" locks every transient onto a fine grid so slow ballads feel just as tight as fast grooves.',
        keyFormula: 'Quarters: 1 2 3 4 • Eighths: 1 & 2 & • Sixteenths: 1 e & a',
        drill: 'Practice the Driving Eighth-Note and Syncopated Neo-Soul patterns in Music Academy Rhythm Coach until you hit Grade S.',
      },
      {
        heading: '2. Backbeat Metronome & Gap-Click Method',
        body: 'Stop hearing the metronome on beats 1–2–3–4. Hear the click as a drummer’s snare on beats 2 and 4 instead, or enable Gap-Click (2 bars on, 2 bars silent) in Metronome Lab to expose whether your internal clock drifts early or late.',
        keyFormula: 'Click on 2 & 4 = Instant pocket • Gap Click = True internal clock test',
        drill: 'Record 16 taps in Groove & Telemetry Lab and check whether your mean drift is negative (rushing) or positive (dragging).',
      },
    ],
  },
  {
    id: 'kb-ear',
    category: 'Ear',
    title: 'Ear Training & 4-Step Song Transcription Method',
    summary: 'Develop relative pitch systematically using interval anchors, bass-line tracking, and functional hearing.',
    readTimeMin: 5,
    accent: 'border-cyan-500/35 text-cyan-300',
    sections: [
      {
        heading: '1. Hear Scale Degrees & Bass First',
        body: 'When figuring out a song by ear, always find the lowest bass note first—90% of the time it is the chord root. Next, test whether the chord sounds bright (Major), melancholic (Minor), or tense/bluesy (Dominant 7th).',
        keyFormula: 'Step 1: Find Key Center → Step 2: Sing Bass Line → Step 3: Match Quality (Maj/Min/7th) → Step 4: Melody',
        drill: 'Load a track in Audio Slowdowner & Stems, solo the Bass stem at 75% speed, and transcribe the root movement.',
      },
      {
        heading: '2. Spaced-Repetition Ear Mastery',
        body: 'Short 5-minute daily sessions targeting only the 2–3 intervals or chord qualities you confuse (such as m6 vs M6 or maj7 vs dom7) rewire auditory recognition dramatically faster than random quizzes.',
        keyFormula: 'Confused Pairs to Contrast: m3/M3 • P4/P5 • m6/M6 • maj7/dom7/m7b5',
        drill: 'Run 15 drills in Music Academy Adaptive Ear Lab and 4 rounds in Chord-Progression Dictation.',
      },
    ],
  },
  {
    id: 'kb-sight',
    category: 'Sight-Reading',
    title: 'Sight-Reading & Standard Notation Blueprint',
    summary: 'Read treble and bass clefs effortlessly using landmark notes, interval shapes, and looking one beat ahead.',
    readTimeMin: 4,
    accent: 'border-indigo-500/35 text-indigo-300',
    sections: [
      {
        heading: '1. Landmark Notes Beat Mnemonics',
        body: 'Instead of counting up from the bottom line every time, memorize 5 instant visual anchors: Middle C (ledger line), Treble G4 (curl of G-clef), Treble C5 (3rd space), Bass F3 (between the two dots of F-clef), and Bass C3 (2nd space). Read nearby notes by step/skip from the nearest landmark.',
        keyFormula: 'Treble Spaces: F-A-C-E • Treble Lines: E-G-B-D-F • Bass Spaces: A-C-E-G • Bass Lines: G-B-D-F-A',
        drill: 'Spend 3 minutes daily in Music Academy Grand Staff Sight-Reading targeting <1.5s response time.',
      },
      {
        heading: '2. Read Intervals & Scan Ahead',
        body: 'Line-to-line or space-to-space is always a 3rd; line-to-next-space is a 2nd. Keep your eyes 1–2 beats ahead of your hands and never stop the pulse when you miss a note.',
        keyFormula: 'Same type (line→line) = Odd interval (3rd, 5th) • Mixed (line→space) = Even interval (2nd, 4th)',
        drill: 'Complete a 60-Second Fluency Sprint after each sight-reading session to cement note-to-instrument reflexes.',
      },
    ],
  },
  {
    id: 'kb-songwriting',
    category: 'Songwriting',
    title: 'Songwriting, Arrangement & Clean Home Recording',
    summary: 'Structure memorable hooks, match lyric prosody to rhythm, and capture clean studio takes.',
    readTimeMin: 5,
    accent: 'border-fuchsia-500/35 text-fuchsia-300',
    sections: [
      {
        heading: '1. Dynamic Energy Arc & Contrast',
        body: 'A chorus only feels explosive if the verse leaves room for it. Keep verses lower in vocal register, sparser in instrumentation, and narrower in chord rhythm; open the chorus higher in melody, wider in stereo, and stronger on beat 1.',
        keyFormula: 'Verse (Story / Low / Sparse) → Pre-Chorus (Lift / Tension) → Chorus (Hook / High / Wide) → Bridge (New Perspective)',
        drill: 'Use AI Coach & Songwriter to generate a Verse + Chorus progression, then contrast the Chorus by raising your vocal melody a 4th or 5th.',
      },
      {
        heading: '2. Clean Recording & Acoustic Soundcheck',
        body: 'Record at healthy input levels peaking around -12 dB to -6 dB so you never clip digitally. Before tracking vocals or acoustic guitar, run the RT60 clap meter in AI Hub—if room decay exceeds 0.8s, move closer to soft furnishings or curtains.',
        keyFormula: 'Target Input Peak: -12 dBFS to -6 dBFS • Ideal Bedroom RT60: 0.3s – 0.6s',
        drill: 'Run a 5-second clap test in Waterfall & AI Hub before recording your next looper or vocal take.',
      },
    ],
  },
];
