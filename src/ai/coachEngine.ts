import { LIVE_SONGWRITER_KEY } from '../studio/currentMidi';
import { parseChordSymbol } from '../theory/chords';
import { mod12, pitchClassToName, shouldUseFlatsForKey } from '../theory/notes';

export const DEFAULT_NEURAL_COACH_MODEL = 'onnx-community/SmolLM2-135M-Instruct-ONNX';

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
      const parsed = JSON.parse(raw) as { count?: number; streak?: number };
      practiceStreakDays = parsed.count ?? parsed.streak ?? 0;
    }
  } catch {
    // ignore
  }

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

export function generateOfflineSongwriterDraft(
  title: string,
  theme: string,
  chords: string[],
  style: CoachStyle
): string {
  const safeChords = chords.length >= 4 ? chords : ['C', 'G', 'Am7', 'Fmaj7'];
  const c0 = safeChords[0];
  const c1 = safeChords[1 % safeChords.length];
  const c2 = safeChords[2 % safeChords.length];
  const c3 = safeChords[3 % safeChords.length];
  const topic = theme.trim() || 'midnight city lights';
  const vibeWord =
    style === 'neo-soul' || style === 'lofi-jazz'
      ? 'velvet'
      : style === 'cinematic'
        ? 'echoing'
        : style === 'alt-rock'
          ? 'electric'
          : 'golden';

  return [
    `# ${title.trim() || 'Untitled Studio Sketch'} (${style})`,
    '',
    '[Verse 1]',
    `[${c0}]Shadows stretching slow across the ${vibeWord} floor`,
    `[${c1}]Thinking about ${topic} like I've been here before`,
    `[${c2}]Every little melody is pulling me back home`,
    `[${c3}]Holding onto quiet sparks when the night feels alone`,
    '',
    '[Chorus]',
    `[${c0}]Turn it up and let the ${topic} glow`,
    `[${c1}]Every chord we're playing tells the story that we know`,
    `[${c2}]Nothing left to hide under the ${vibeWord} sky`,
    `[${c3}]Stay right in the pocket till the morning rolls by`,
    '',
    '[Bridge]',
    `[${c2}]Drop the drums to half-time, let the chords breathe wide`,
    `[${c3}]Build back on the snare roll and let the chorus collide`,
  ].join('\n');
}

// --- Opt-In Offline Micro-LLM Worker Client ---

let coachWorker: Worker | null = null;
const coachPending = new Map<
  string,
  {
    resolve: (v: Record<string, unknown>) => void;
    reject: (err: Error) => void;
    onProgress?: (p: { status: string; progress?: number; file?: string }) => void;
  }
>();

function getCoachWorker(): Worker {
  if (!coachWorker) {
    coachWorker = new Worker(new URL('./llmCoach.worker.ts', import.meta.url), {
      type: 'module',
    });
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
  const id = `load-${Date.now()}`;
  const worker = getCoachWorker();
  const res = await new Promise<Record<string, unknown>>((resolve, reject) => {
    coachPending.set(id, { resolve, reject, onProgress });
    worker.postMessage({ id, type: 'load', modelId });
  });
  return {
    device: String(res.device || 'wasm'),
    modelId: String(res.modelId || modelId),
  };
}

export async function askNeuralCoach(
  userPrompt: string,
  telemetry: StudioTelemetrySummary,
  activeChords: string[]
): Promise<string> {
  const id = `gen-${Date.now()}`;
  const worker = getCoachWorker();
  const systemPrompt = [
    'You are SONIC.OS Offline Music Coach and Songwriter. Be concise, practical, and musical.',
    `User telemetry: ${telemetry.headline} (avg BPM ${telemetry.averageBpm}, streak ${telemetry.practiceStreakDays}d).`,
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
  const id = `unload-${Date.now()}`;
  await new Promise<void>(resolve => {
    coachPending.set(id, { resolve: () => resolve(), reject: () => resolve() });
    coachWorker?.postMessage({ id, type: 'unload' });
  });
}
