import {
  getPillarMastery,
  getRankInfo,
  loadAcademyProfile,
  type AcademyPillar,
} from '../academy/masteryEngine';
import { LIVE_SONGWRITER_KEY } from '../studio/currentMidi';
import { parseChordSymbol } from '../theory/chords';
import { mod12, pitchClassToName, shouldUseFlatsForKey } from '../theory/notes';

export interface NeuralModelOption {
  id: string;
  label: string;
  sizeLabel: string;
  note: string;
}

export const NEURAL_COACH_MODELS: NeuralModelOption[] = [
  {
    id: 'onnx-community/Qwen2.5-0.5B-Instruct',
    label: 'Qwen 2.5 0.5B (Best Lyrics)',
    sizeLabel: '~350 MB q4',
    note: 'Recommended for creative, non-repetitive lyrics & coaching (great on iPhone 17 Pro & desktop).',
  },
  {
    id: 'onnx-community/SmolLM2-360M-Instruct',
    label: 'SmolLM2 360M (Balanced)',
    sizeLabel: '~220 MB q4',
    note: 'Faster download with solid lyric variety and songwriting structure.',
  },
  {
    id: 'onnx-community/SmolLM2-135M-Instruct-ONNX',
    label: 'SmolLM2 135M (Ultra-Light)',
    sizeLabel: '~105 MB q4',
    note: 'Smallest footprint for low-RAM devices.',
  },
];

export const DEFAULT_NEURAL_COACH_MODEL = NEURAL_COACH_MODELS[0].id;

export interface TimingSampleRecord {
  beat: number;
  driftMs: number;
  bpm: number;
}

export interface StudioTelemetrySummary {
  sampleCount: number;
  meanDriftMs: number;
  jitterMs: number;
  tendency: 'rushing' | 'dragging' | 'locked' | 'no-data';
  averageBpm: number;
  practiceStreakDays: number;
  kalimbaMastered: number;
  pianoMastered: number;
  currentSongwriterBars: number;
  academyRank?: string;
  academyXp?: number;
  vocalVoiceType?: string;
  weakestPillar?: string;
  recommendedDrillBpm: number;
  headline: string;
  drills: { title: string; durationMin: number; focus: string; targetBpm: number }[];
}

export type CoachStyle = 'pop' | 'neo-soul' | 'lofi-jazz' | 'cinematic' | 'acoustic-folk' | 'alt-rock';
export type ReharmFlavor = 'jazz-extensions' | 'modal-interchange' | 'secondary-dominants' | 'neo-soul';

export interface GeneratedProgression {
  style: CoachStyle;
  keyLabel: string;
  chords: { symbol: string; rootPc: number; qualityId: string; roman: string; section: 'Verse' | 'Chorus' | 'Bridge' }[];
  explanation: string;
}

export function analyzeStudioTelemetry(fallbackBpm = 100): StudioTelemetrySummary {
  let samples: TimingSampleRecord[] = [];
  try {
    const raw = localStorage.getItem('sonic-os-timing-telemetry-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as TimingSampleRecord[];
      if (Array.isArray(parsed)) samples = parsed;
    }
  } catch {
    // ignore
  }

  let practiceStreakDays = 0;
  try {
    const raw = localStorage.getItem('sonic-os-practice-streak-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { currentDays?: number; count?: number; streak?: number };
      practiceStreakDays = parsed.currentDays ?? parsed.count ?? parsed.streak ?? 0;
    }
  } catch {
    // ignore
  }

  // Pull live Music Academy mastery so AI Coach & LLM know rank, vocal range, and weakest pillar
  const academy = loadAcademyProfile();
  const rank = getRankInfo(academy.xp);
  const corePillars: { id: AcademyPillar; label: string }[] = [
    { id: 'solo', label: 'Guitar Soloing' },
    { id: 'vocal', label: 'Vocal Pitch' },
    { id: 'ear', label: 'Ear Training' },
    { id: 'rhythm', label: 'Rhythm Pocket' },
    { id: 'sight', label: 'Sight-Reading' },
    { id: 'theory', label: 'Music Theory' },
  ];
  const practicedPillars = corePillars
    .map(p => ({ ...p, ...getPillarMastery(academy, p.id) }))
    .filter(p => p.attempts > 0)
    .sort((a, b) => a.pct - b.pct);
  const weakestPillar = practicedPillars[0]
    ? `${practicedPillars[0].label} (${practicedPillars[0].pct}%)`
    : undefined;
  const vocalVoiceType = academy.vocalRange?.voiceType;

  let kalimbaMastered = 0;
  try {
    const raw = localStorage.getItem('sonic-os-kalimba-mastery-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      kalimbaMastered = Object.keys(parsed).length;
    }
  } catch {
    // ignore
  }

  let pianoMastered = 0;
  try {
    const raw = localStorage.getItem('sonic-os-piano-mastery-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      pianoMastered = Object.keys(parsed).length;
    }
  } catch {
    // ignore
  }

  let currentSongwriterBars = 0;
  try {
    const raw = localStorage.getItem(LIVE_SONGWRITER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown[];
      if (Array.isArray(parsed)) currentSongwriterBars = parsed.length;
    }
  } catch {
    // ignore
  }

  if (samples.length === 0) {
    const drillBpm = Math.max(60, Math.min(130, fallbackBpm - 8));
    return {
      sampleCount: 0,
      meanDriftMs: 0,
      jitterMs: 0,
      tendency: 'no-data',
      averageBpm: fallbackBpm,
      practiceStreakDays,
      kalimbaMastered,
      pianoMastered,
      currentSongwriterBars,
      academyRank: `Lv.${rank.level} ${rank.title}`,
      academyXp: academy.xp,
      vocalVoiceType,
      weakestPillar,
      recommendedDrillBpm: drillBpm,
      headline: 'No timing telemetry recorded yet — start with a 5-minute pocket warm-up.',
      drills: [
        {
          title: 'Backbeat 2 & 4 Pocket Drill',
          durationMin: 5,
          focus: 'Set metronome to click on beats 2 & 4 only and tap/strum dead-center.',
          targetBpm: drillBpm,
        },
        {
          title: 'Chord Transition Ladder',
          durationMin: 5,
          focus: 'Switch between I – V – vi – IV on beat 1 with zero mute gaps.',
          targetBpm: Math.max(55, drillBpm - 10),
        },
        {
          title: 'Ear + Sing-Before-You-Play',
          durationMin: 5,
          focus: 'Hum the chord root and 3rd before fretting or pressing keys.',
          targetBpm: drillBpm,
        },
      ],
    };
  }

  const meanDriftMs = Math.round(samples.reduce((s, x) => s + x.driftMs, 0) / samples.length);
  const variance = samples.reduce((s, x) => s + Math.pow(x.driftMs - meanDriftMs, 2), 0) / samples.length;
  const jitterMs = Math.round(Math.sqrt(variance));
  const averageBpm = Math.round(samples.reduce((s, x) => s + x.bpm, 0) / samples.length);

  let tendency: StudioTelemetrySummary['tendency'] = 'locked';
  let headline = `Tight pocket! Average drift is ${meanDriftMs} ms (±${jitterMs} ms jitter).`;
  let recommendedDrillBpm = Math.min(160, averageBpm + 6);

  if (meanDriftMs <= -14) {
    tendency = 'rushing';
    recommendedDrillBpm = Math.max(58, averageBpm - 12);
    headline = `You tend to rush by ${Math.abs(meanDriftMs)} ms (±${jitterMs} ms jitter). Pull back into the pocket.`;
  } else if (meanDriftMs >= 14) {
    tendency = 'dragging';
    recommendedDrillBpm = Math.max(60, averageBpm - 8);
    headline = `You tend to drag by +${meanDriftMs} ms (±${jitterMs} ms jitter). Focus on crisp attack anticipation.`;
  } else if (jitterMs > 28) {
    recommendedDrillBpm = Math.max(60, averageBpm - 10);
    headline = `Center timing is solid (${meanDriftMs} ms), but consistency varies by ±${jitterMs} ms.`;
  }

  const drills =
    tendency === 'rushing'
      ? [
          {
            title: 'Anti-Rush Half-Time Subdivision',
            durationMin: 5,
            focus: 'Count "1-e-&-a" aloud and deliberately aim for the back edge of the snare.',
            targetBpm: recommendedDrillBpm,
          },
          {
            title: '2-Bar Gap Click Test',
            durationMin: 5,
            focus: 'Play 2 bars with click, 1 bar silent—check if you land early on bar 4.',
            targetBpm: averageBpm,
          },
          {
            title: 'Relaxed Wrist Groove Loop',
            durationMin: 5,
            focus: 'Loop your current progression at low tension so adrenaline does not push tempo.',
            targetBpm: Math.max(60, averageBpm - 6),
          },
        ]
      : tendency === 'dragging'
        ? [
            {
              title: 'Crisp 16th-Note Subdivision Lock',
              durationMin: 5,
              focus: 'Subdivide 16ths lightly to prep chord switches half a beat earlier.',
              targetBpm: recommendedDrillBpm,
            },
            {
              title: 'Early-Finger Prep Drill',
              durationMin: 5,
              focus: 'Lift fingers on the "&" of beat 4 so your chord lands cleanly on beat 1.',
              targetBpm: averageBpm,
            },
            {
              title: 'Tempo Push Ladder (+4 BPM)',
              durationMin: 5,
              focus: 'Play 4 clean bars, then step up +4 BPM to sharpen transient reflexes.',
              targetBpm: Math.min(160, averageBpm + 4),
            },
          ]
        : [
            {
              title: 'Speed & Dynamics Expansion',
              durationMin: 5,
              focus: 'Your pocket is locked—push tempo +6 BPM while alternating pp and ff bars.',
              targetBpm: recommendedDrillBpm,
            },
            {
              title: 'Syncopated Accent Displacements',
              durationMin: 5,
              focus: 'Shift accents onto the "&" of 2 and "&" of 4 without losing center timing.',
              targetBpm: averageBpm,
            },
            {
              title: 'Creative Reharmonization Jam',
              durationMin: 5,
              focus: 'Improvise over a Neo-Soul or Jazz progression generated below.',
              targetBpm: averageBpm,
            },
          ];

  return {
    sampleCount: samples.length,
    meanDriftMs,
    jitterMs,
    tendency,
    averageBpm,
    practiceStreakDays,
    kalimbaMastered,
    pianoMastered,
    currentSongwriterBars,
    recommendedDrillBpm,
    headline,
    drills,
  };
}

function qualitySuffix(qualityId: string): string {
  if (qualityId === 'Major') return '';
  if (qualityId === 'Minor') return 'm';
  return qualityId;
}

export function generateStyleProgression(keyRoot: number, style: CoachStyle): GeneratedProgression {
  const preferFlats = shouldUseFlatsForKey(keyRoot, false);
  const keyName = pitchClassToName(mod12(keyRoot), preferFlats);
  const make = (
    offset: number,
    qualityId: string,
    roman: string,
    section: 'Verse' | 'Chorus' | 'Bridge' = 'Verse'
  ) => {
    const rootPc = mod12(keyRoot + offset);
    const symbol = `${pitchClassToName(rootPc, preferFlats)}${qualitySuffix(qualityId)}`;
    return { symbol, rootPc, qualityId, roman, section };
  };

  switch (style) {
    case 'neo-soul':
      return {
        style,
        keyLabel: `${keyName} Major`,
        chords: [
          make(5, 'maj7', 'IVmaj7', 'Verse'),
          make(4, 'm7', 'iii7', 'Verse'),
          make(2, 'm9', 'ii9', 'Verse'),
          make(0, 'maj7', 'Imaj7', 'Verse'),
          make(9, 'm7', 'vi7', 'Chorus'),
          make(2, '7', 'V7/V', 'Chorus'),
          make(7, '9', 'V9', 'Chorus'),
          make(0, 'maj7', 'Imaj7', 'Chorus'),
        ],
        explanation: 'Starts on IVmaj7 for warm lift, walks smoothly down iii7 → ii9 → Imaj7, and uses a V7/V secondary dominant in the chorus.',
      };
    case 'lofi-jazz':
      return {
        style,
        keyLabel: `${keyName} Major`,
        chords: [
          make(2, 'm9', 'ii9', 'Verse'),
          make(7, '9', 'V9', 'Verse'),
          make(0, 'maj7', 'Imaj7', 'Verse'),
          make(9, '7', 'VI7', 'Verse'),
          make(5, 'maj7', 'IVmaj7', 'Bridge'),
          make(5, 'm7', 'iv7', 'Bridge'),
          make(4, 'm7', 'iii7', 'Bridge'),
          make(9, 'm7', 'vi7', 'Bridge'),
        ],
        explanation: 'Classic ii9–V9–Imaj7 turnaround with a bittersweet borrowed iv7 in the bridge for nostalgic lo-fi color.',
      };
    case 'cinematic':
      return {
        style,
        keyLabel: `${keyName} Minor`,
        chords: [
          make(0, 'Minor', 'i', 'Verse'),
          make(8, 'maj7', 'bVImaj7', 'Verse'),
          make(3, 'Major', 'bIII', 'Verse'),
          make(10, 'sus4', 'bVIIsus4', 'Verse'),
          make(5, 'm7', 'iv7', 'Chorus'),
          make(8, 'Major', 'bVI', 'Chorus'),
          make(10, 'Major', 'bVII', 'Chorus'),
          make(0, 'Minor', 'i', 'Chorus'),
        ],
        explanation: 'Wide epic minor-mode movement using bVImaj7 and bVIIsus4 for soaring film-score tension and release.',
      };
    case 'acoustic-folk':
      return {
        style,
        keyLabel: `${keyName} Major`,
        chords: [
          make(0, 'add9', 'Iadd9', 'Verse'),
          make(5, 'maj7', 'IVmaj7', 'Verse'),
          make(9, 'm7', 'vi7', 'Verse'),
          make(7, 'sus4', 'Vsus4', 'Verse'),
          make(5, 'Major', 'IV', 'Chorus'),
          make(0, 'Major', 'I', 'Chorus'),
          make(7, 'Major', 'V', 'Chorus'),
          make(9, 'Minor', 'vi', 'Chorus'),
        ],
        explanation: 'Open ring-out voicings (add9, maj7, sus4) built for fingerstyle acoustic guitar, piano, or kalimba.',
      };
    case 'alt-rock':
      return {
        style,
        keyLabel: `${keyName} Major`,
        chords: [
          make(0, 'Major', 'I', 'Verse'),
          make(10, 'Major', 'bVII', 'Verse'),
          make(5, 'Major', 'IV', 'Verse'),
          make(5, 'Minor', 'iv', 'Verse'),
          make(9, 'Minor', 'vi', 'Chorus'),
          make(5, 'Major', 'IV', 'Chorus'),
          make(0, 'Major', 'I', 'Chorus'),
          make(7, 'Major', 'V', 'Chorus'),
        ],
        explanation: 'Mixolydian bVII punch paired with a dramatic IV → iv minor plagal cadence back to the tonic.',
      };
    default:
      return {
        style: 'pop',
        keyLabel: `${keyName} Major`,
        chords: [
          make(0, 'Major', 'I', 'Verse'),
          make(7, 'Major', 'V', 'Verse'),
          make(9, 'm7', 'vi7', 'Verse'),
          make(5, 'maj7', 'IVmaj7', 'Verse'),
          make(5, 'Major', 'IV', 'Chorus'),
          make(7, 'Major', 'V', 'Chorus'),
          make(4, 'm7', 'iii7', 'Chorus'),
          make(9, 'm7', 'vi7', 'Chorus'),
        ],
        explanation: 'Radio-ready hook progression with maj7/m7 shimmer and a lifting IV–V–iii7–vi7 chorus.',
      };
  }
}

export function reharmonizeChordSymbols(chords: string[], flavor: ReharmFlavor): { chords: string[]; notes: string } {
  if (chords.length === 0) return { chords: [], notes: 'Add chords first to reharmonize.' };
  const result: string[] = [];

  for (let i = 0; i < chords.length; i++) {
    const parsed = parseChordSymbol(chords[i]);
    if (!parsed) {
      result.push(chords[i]);
      continue;
    }
    const name = pitchClassToName(parsed.rootPc, false);
    const isMinor = parsed.qualityId === 'Minor' || parsed.qualityId.startsWith('m');

    if (flavor === 'jazz-extensions') {
      if (isMinor) result.push(`${name}m9`);
      else if (i === chords.length - 1) result.push(`${name}maj7`);
      else if (i === chords.length - 2) result.push(`${name}9`);
      else result.push(`${name}maj7`);
    } else if (flavor === 'modal-interchange') {
      if (i === chords.length - 1 && !isMinor) {
        const bVI = pitchClassToName(mod12(parsed.rootPc + 8), true);
        result.push(`${bVI}maj7`);
      } else if (i === Math.floor(chords.length / 2) && !isMinor) {
        result.push(`${name}m7`);
      } else {
        result.push(isMinor ? `${name}m7` : `${name}add9`);
      }
    } else if (flavor === 'secondary-dominants') {
      result.push(chords[i]);
      if (i === 1 && chords.length >= 3) {
        const nextParsed = parseChordSymbol(chords[i + 1]);
        if (nextParsed) {
          const domRoot = pitchClassToName(mod12(nextParsed.rootPc + 7), false);
          result.push(`${domRoot}7`);
        }
      }
    } else {
      // neo-soul
      if (isMinor) result.push(`${name}m9`);
      else result.push(i % 2 === 0 ? `${name}maj7` : `${name}sus4`);
    }
  }

  const notesMap: Record<ReharmFlavor, string> = {
    'jazz-extensions': 'Upgraded triads to lush maj7, m9, and dominant 9 extensions for smoother voice leading.',
    'modal-interchange': 'Borrowed minor-key colors (iv7 / bVImaj7) for emotional contrast.',
    'secondary-dominants': 'Inserted a V7 secondary dominant to pull strongly into your target chord.',
    'neo-soul': 'Applied m9, maj7, and sus4 color tones for warm R&B/Neo-Soul movement.',
  };

  return { chords: result, notes: notesMap[flavor] };
}

const VERSE_BANKS: Record<CoachStyle, string[][]> = {
  'neo-soul': [
    [
      'Warm Rhodes humming low beneath the amber street',
      'Counting every heartbeat on the back edge of the beat',
      'Static in the skyline fading out to blue',
      'Every minor ninth keeps leading back to you',
    ],
    [
      'Coffee getting cold beside the window sill',
      'City traffic breathing slow and standing still',
      'Fingers tracing chords I never meant to play',
      'Watching all the heavy hours melt away',
    ],
    [
      'Velvet shadows drifting down the hallway wall',
      'Voices in the stairwell barely heard at all',
      'Leave the amp on standby, let the silence ring',
      'There is something honest in the notes we bring',
    ],
  ],
  'lofi-jazz': [
    [
      'Raindrops tapping triplets on the bedroom pane',
      'Vinyl crackle spinning through a midnight train',
      'No one in a hurry, nowhere left to be',
      'Just a dusty snare and quiet company',
    ],
    [
      'Neon reflection swimming in the puddle glass',
      'Headlights painting gold on every cab that passed',
      'Sipping on the quiet till the morning breaks',
      'Finding little beauty in the small mistakes',
    ],
  ],
  pop: [
    [
      'Caught a sudden spark across a crowded room',
      'Turned an ordinary night into a boom',
      'Heartbeat racing faster than the stereo',
      'Saying everything we never dared to show',
    ],
    [
      'Windows rolled all down along the boulevard',
      'Laughing at the times we thought we had it hard',
      'Every traffic light is turning green tonight',
      'Chasing down the horizon in the fading light',
    ],
  ],
  cinematic: [
    [
      'Distant thunder rolling past the mountain ridge',
      'Footsteps echoing across the iron bridge',
      'Ash and silver floating in the open air',
      'Calling out a promise into everywhere',
    ],
    [
      'Maps we drew in pencil blowing out to sea',
      'Standing on the edge of who we used to be',
      'Horizons waking up beneath a violet sky',
      'No more looking backward as the years go by',
    ],
  ],
  'acoustic-folk': [
    [
      'Cedar strings and gravel on a quiet road',
      'Carrying a lighter kind of heavy load',
      'Porch light flickering against the evening chill',
      'Crickets keeping tempo from the western hill',
    ],
    [
      'Polaroids and postcards in a wooden box',
      'River water smoothing down the jagged rocks',
      'Every mile behind us taught us how to stay',
      'Singing simple truths to keep the dark at bay',
    ],
  ],
  'alt-rock': [
    [
      'Feedback humming sharp inside the basement door',
      'Chalk lines and distortion on the concrete floor',
      'Tired of pretending that the static is fine',
      'Breaking out of patterns every single time',
    ],
    [
      'Blinking streetlights buzzing on the empty block',
      'Counting down the seconds on a broken clock',
      'Turn the gain past seven till the rafters shake',
      'Wide awake and ready for the noise we make',
    ],
  ],
};

const CHORUS_BANK: string[][] = [
  [
    'Let the {topic} pull us out of the grey',
    'Sing it loud enough to carry yesterday away',
    'Every chord is burning brighter than before',
    'Leave the doubt and heavy weather at the door',
  ],
  [
    'Hold onto {topic} while the night is wide',
    'No more running circles from the voice inside',
    'Drop into the pocket, let the rhythm breathe',
    'Everything we needed was right underneath',
  ],
  [
    'We are chasing {topic} through the open dark',
    'Turning quiet embers to a blinding spark',
    'Play it till the walls remember every line',
    'Right here in the moment everything aligns',
  ],
];

const BRIDGE_BANK: string[][] = [
  [
    'Strip it back to bass and vocal, let the tension climb',
    'Hit the turnaround together right on beat one time',
  ],
  [
    'Half-time feel, let the harmony suspend and glow',
    'One bar breath before the final chorus starts to blow',
  ],
  [
    'Quiet out the cymbals, let the open chords ring clear',
    'Build it from a whisper till the whole room stops to hear',
  ],
];

let draftCounter = 0;

export function generateOfflineSongwriterDraft(
  title: string,
  theme: string,
  chords: string[],
  style: CoachStyle,
  variationSeed?: number
): string {
  const safeChords = chords.length >= 4 ? chords : ['C', 'G', 'Am7', 'Fmaj7'];
  const c0 = safeChords[0];
  const c1 = safeChords[1 % safeChords.length];
  const c2 = safeChords[2 % safeChords.length];
  const c3 = safeChords[3 % safeChords.length];
  const topic = theme.trim() || 'midnight city lights';

  const seed = variationSeed ?? draftCounter++;
  const verses = VERSE_BANKS[style] || VERSE_BANKS.pop;
  const verse = verses[seed % verses.length];
  const chorus = CHORUS_BANK[(seed + 1) % CHORUS_BANK.length].map(l => l.replace(/\{topic\}/g, topic));
  const bridge = BRIDGE_BANK[(seed + 2) % BRIDGE_BANK.length];

  return [
    `# ${title.trim() || 'Untitled Studio Sketch'} (${style})`,
    '',
    '[Verse 1]',
    `[${c0}]${verse[0]}`,
    `[${c1}]${verse[1]}`,
    `[${c2}]${verse[2]}`,
    `[${c3}]${verse[3]}`,
    '',
    '[Chorus]',
    `[${c0}]${chorus[0]}`,
    `[${c1}]${chorus[1]}`,
    `[${c2}]${chorus[2]}`,
    `[${c3}]${chorus[3]}`,
    '',
    '[Bridge]',
    `[${c2}]${bridge[0]}`,
    `[${c3}]${bridge[1]}`,
  ].join('\n');
}

const LYRIC_CREATIVE_ANGLES = [
  {
    name: 'First-Person Confessional',
    directive: 'Write from an intimate first-person perspective using concrete everyday details and conversational phrasing.',
  },
  {
    name: 'Cinematic Sensory Imagery',
    directive: 'Focus on vivid visual and sound imagery (light, weather, textures, movement) with an ABAB rhyme scheme.',
  },
  {
    name: 'Punchy Rhythmic Hook',
    directive: 'Use short, syncopated lines with internal rhymes and a tight, memorable, chantable chorus.',
  },
  {
    name: 'Direct Letter ("You")',
    directive: 'Address someone directly in second person ("you"), contrasting quiet vulnerability in the verse with bold honesty in the chorus.',
  },
  {
    name: 'Poetic Minimalist',
    directive: 'Use sparse, evocative lines with surprising metaphors and an unexpected emotional twist in the bridge.',
  },
  {
    name: 'Tension-to-Anthem Contrast',
    directive: 'Keep the verse restrained and moody, then open the chorus into wide, soaring, uplifting imagery.',
  },
];

const SECTION_HEADER_RE = /^\[?(intro|verse\s*\d*|pre-?chorus|chorus|bridge|outro|hook)\]?:?$/i;
const INLINE_CHORD_RE = /\[([A-G](?:#|b)?(?:maj7|min7|m7|m9|maj9|m|dim|aug|sus2|sus4|add9|7|9|6)?(?:\/[A-G](?:#|b)?)?)\]/g;

/**
 * Guarantees every lyric line in a generated song has Songbook [Chord] brackets,
 * and extracts any valid chords composed by the model.
 */
export function ensureChordsOnLyrics(
  rawText: string,
  fallbackChords: string[]
): { formatted: string; composedChords: string[] } {
  const safeFallback = fallbackChords.length >= 4 ? fallbackChords : ['C', 'G', 'Am7', 'Fmaj7'];
  const lines = rawText.split(/\r?\n/);

  // Extract any chords the model explicitly proposed on a CHORDS: line or inline brackets
  const extracted: string[] = [];
  const cleanedLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (/^chords\s*:/i.test(trimmed)) {
      const tokens = trimmed
        .replace(/^chords\s*:/i, '')
        .split(/[\s,|→-]+/)
        .map(t => t.replace(/[[\]]/g, '').trim())
        .filter(t => Boolean(parseChordSymbol(t)));
      extracted.push(...tokens);
      continue;
    }
    const matches = [...trimmed.matchAll(INLINE_CHORD_RE)];
    for (const m of matches) {
      if (m[1] && parseChordSymbol(m[1])) extracted.push(m[1]);
    }
    cleanedLines.push(rawLine);
  }

  const uniqueExtracted = Array.from(new Set(extracted));
  const chordPool = uniqueExtracted.length >= 3 ? uniqueExtracted : safeFallback;

  let lineChordIdx = 0;
  const formattedLines = cleanedLines.map(rawLine => {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#') || SECTION_HEADER_RE.test(trimmed)) {
      return rawLine;
    }
    // Reset chord index slightly on section starts handled above; check if line already has a valid chord bracket
    if (INLINE_CHORD_RE.test(trimmed)) {
      INLINE_CHORD_RE.lastIndex = 0;
      lineChordIdx++;
      return rawLine;
    }
    INLINE_CHORD_RE.lastIndex = 0;
    const primary = chordPool[lineChordIdx % chordPool.length];
    lineChordIdx++;

    // For longer lyric lines (7+ words), also place the next chord mid-line for natural harmonic movement
    const words = trimmed.split(/\s+/);
    if (words.length >= 7) {
      const splitAt = Math.floor(words.length / 2);
      const secondary = chordPool[lineChordIdx % chordPool.length];
      return `[${primary}]${words.slice(0, splitAt).join(' ')} [${secondary}]${words.slice(splitAt).join(' ')}`;
    }
    return `[${primary}]${trimmed}`;
  });

  return {
    formatted: formattedLines.join('\n').trim(),
    composedChords: chordPool.slice(0, 8),
  };
}

let neuralTakeCounter = 0;

export async function draftLyricsWithNeuralCoach(
  title: string,
  theme: string,
  chords: string[],
  style: CoachStyle,
  previousDraft?: string
): Promise<{ draft: string; composedChords: string[]; angleName: string; takeNumber: number }> {
  const safeChords = chords.length >= 4 ? chords.slice(0, 4) : ['C', 'G', 'Am7', 'Fmaj7'];
  const takeNumber = ++neuralTakeCounter;
  const angle = LYRIC_CREATIVE_ANGLES[(takeNumber - 1) % LYRIC_CREATIVE_ANGLES.length];

  const id = `lyrics-${Date.now()}-${Math.random()}`;
  const worker = getCoachWorker();
  const prevFirstLine = previousDraft
    ? previousDraft
        .split(/\r?\n/)
        .map(l => l.trim())
        .find(l => l.startsWith('[') && !/^\[(verse|chorus|bridge)/i.test(l))
    : undefined;

  const systemPrompt =
    'You are a songwriter who composes both chords and lyrics together. Put chord brackets like [Am7] or [Cmaj7] directly before the lyrics on EVERY line. Never repeat lines.';
  const userPrompt = [
    `Take #${takeNumber} (${angle.name}): ${angle.directive}`,
    `Compose chords and original ${style} lyrics titled "${title.trim() || 'Untitled'}" about "${theme.trim() || 'late night city glow'}".`,
    `Start with a line "CHORDS: ${safeChords.join(' ')}" (or compose your own 4 fitting chords), then write [Verse 1] (4 lines), [Chorus] (4 lines), [Bridge] (2 lines) with [Chord] brackets on every lyric line.`,
    prevFirstLine ? `Make this a totally different angle and do NOT reuse wording like "${prevFirstLine}".` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const res = await new Promise<Record<string, unknown>>((resolve, reject) => {
    coachPending.set(id, { resolve, reject });
    worker.postMessage({
      id,
      type: 'generate',
      systemPrompt,
      userPrompt,
      maxNewTokens: 280,
    });
  });

  const reply = String(res.reply || '').trim();
  if (!reply) {
    return {
      draft: generateOfflineSongwriterDraft(title, theme, chords, style),
      composedChords: safeChords,
      angleName: angle.name,
      takeNumber,
    };
  }

  const { formatted, composedChords } = ensureChordsOnLyrics(reply, safeChords);
  return {
    draft: formatted,
    composedChords,
    angleName: angle.name,
    takeNumber,
  };
}

// --- Opt-In Offline Micro-LLM Worker Client ---

let coachWorker: Worker | null = null;
let coachReqSeq = 0;
let loadedNeuralModel: { modelId: string; device: string } | null = null;

export function getLoadedNeuralCoachState(): { modelId: string; device: string } | null {
  return loadedNeuralModel;
}
const coachPending = new Map<
  string,
  {
    resolve: (v: Record<string, unknown>) => void;
    reject: (err: Error) => void;
    onProgress?: (p: { status: string; progress?: number; file?: string }) => void;
  }
>();

function rejectAllCoachPending(reason: string): void {
  coachPending.forEach(entry => entry.reject(new Error(reason)));
  coachPending.clear();
}

function getCoachWorker(): Worker {
  if (!coachWorker) {
    coachWorker = new Worker(new URL('./llmCoach.worker.ts', import.meta.url), {
      type: 'module',
    });
    coachWorker.onerror = e => {
      rejectAllCoachPending(e.message || 'Offline AI worker crashed (possibly out of memory)');
      coachWorker?.terminate();
      coachWorker = null;
    };
    coachWorker.onmessageerror = () => {
      rejectAllCoachPending('Offline AI worker message serialization error');
    };
    coachWorker.onmessage = (e: MessageEvent<Record<string, unknown>>) => {
      const id = String(e.data.id || '');
      const entry = coachPending.get(id);
      if (!entry) return;
      if (e.data.type === 'progress') {
        entry.onProgress?.({
          status: String(e.data.status || 'loading'),
          progress: typeof e.data.progress === 'number' ? e.data.progress : undefined,
          file: typeof e.data.file === 'string' ? e.data.file : undefined,
        });
        return;
      }
      coachPending.delete(id);
      if (e.data.ok) {
        entry.resolve(e.data);
      } else {
        entry.reject(new Error(String(e.data.error || 'Neural coach error')));
      }
    };
  }
  return coachWorker;
}

export async function loadNeuralCoachModel(
  modelId = DEFAULT_NEURAL_COACH_MODEL,
  onProgress?: (p: { status: string; progress?: number; file?: string }) => void
): Promise<{ device: string; modelId: string }> {
  const id = `load-${++coachReqSeq}-${Date.now()}`;
  const worker = getCoachWorker();
  const res = await new Promise<Record<string, unknown>>((resolve, reject) => {
    coachPending.set(id, { resolve, reject, onProgress });
    worker.postMessage({ id, type: 'load', modelId });
  });
  const device = String(res.device || 'wasm');
  const resolvedModelId = String(res.modelId || modelId);
  loadedNeuralModel = { modelId: resolvedModelId, device };
  return {
    device,
    modelId: resolvedModelId,
  };
}

export async function askNeuralCoach(
  userPrompt: string,
  telemetry: StudioTelemetrySummary,
  activeChords: string[]
): Promise<string> {
  const id = `gen-${++coachReqSeq}-${Date.now()}`;
  const worker = getCoachWorker();
  const systemPrompt = [
    'You are SONIC.OS Offline Music Coach and Songwriter. Be concise, practical, and musical.',
    `User telemetry: ${telemetry.headline} (avg BPM ${telemetry.averageBpm}, streak ${telemetry.practiceStreakDays}d).`,
    telemetry.academyRank ? `Academy Rank: ${telemetry.academyRank} (${telemetry.academyXp ?? 0} XP).` : '',
    telemetry.vocalVoiceType ? `Vocal Range: ${telemetry.vocalVoiceType}.` : '',
    telemetry.weakestPillar ? `Weakest skill pillar: ${telemetry.weakestPillar}.` : '',
    activeChords.length > 0 ? `Current chords: ${activeChords.join(' - ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const res = await new Promise<Record<string, unknown>>((resolve, reject) => {
    coachPending.set(id, { resolve, reject });
    worker.postMessage({
      id,
      type: 'generate',
      systemPrompt,
      userPrompt,
      maxNewTokens: 220,
    });
  });

  return String(res.reply || '').trim();
}

export async function unloadNeuralCoachModel(): Promise<void> {
  if (!coachWorker) return;
  const id = `unload-${++coachReqSeq}-${Date.now()}`;
  await new Promise<void>(resolve => {
    coachPending.set(id, { resolve: () => resolve(), reject: () => resolve() });
    coachWorker?.postMessage({ id, type: 'unload' });
  });
  // Terminate worker to genuinely reclaim WASM linear memory on mobile/iOS Safari
  coachWorker.terminate();
  coachWorker = null;
  coachPending.clear();
  loadedNeuralModel = null;
}
