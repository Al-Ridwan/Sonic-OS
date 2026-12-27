import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Brain,
  Music,
  Play,
  Download,
  Trash2,
  Send,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  Cpu,
} from 'lucide-react';
import {
  analyzeStudioTelemetry,
  askNeuralCoach,
  DEFAULT_NEURAL_COACH_MODEL,
  draftLyricsWithNeuralCoach,
  generateOfflineSongwriterDraft,
  generateStyleProgression,
  getLoadedNeuralCoachState,
  loadNeuralCoachModel,
  NEURAL_COACH_MODELS,
  reharmonizeChordSymbols,
  unloadNeuralCoachModel,
  type CoachStyle,
  type ReharmFlavor,
} from '../../ai/coachEngine';
import { detectWebGpuSupport } from '../../ai/modelCache';
import { playChordAudio } from '../../audio/synth';
import { useStudio } from '../../context/AppContext';
import { LIVE_SONGWRITER_KEY } from '../../studio/currentMidi';
import { getChordData, parseChordSymbol } from '../../theory/chords';
import { SHARP_NOTES } from '../../theory/notes';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source: 'instant' | 'neural';
}

const STYLE_OPTIONS: { id: CoachStyle; label: string }[] = [
  { id: 'pop', label: 'Pop Hook' },
  { id: 'neo-soul', label: 'Neo-Soul' },
  { id: 'lofi-jazz', label: 'Lo-Fi Jazz' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'acoustic-folk', label: 'Acoustic Folk' },
  { id: 'alt-rock', label: 'Alt Rock' },
];

const REHARM_OPTIONS: { id: ReharmFlavor; label: string }[] = [
  { id: 'jazz-extensions', label: 'Jazz Extensions' },
  { id: 'modal-interchange', label: 'Modal Interchange' },
  { id: 'secondary-dominants', label: 'Secondary Dominants' },
  { id: 'neo-soul', label: 'Neo-Soul Color' },
];

export const AiCoachView: React.FC = () => {
  const { bpm, setBpm, toggleMetronome, metroRunning, instrument, preferFlats, saveSong, setActiveTab, sendToTransposer } =
    useStudio();

  const [refreshTick, setRefreshTick] = useState(0);
  const telemetry = useMemo(() => {
    void refreshTick;
    return analyzeStudioTelemetry(bpm);
  }, [bpm, refreshTick]);

  // Songwriter & Reharmonizer state
  const [keyRoot, setKeyRoot] = useState(0);
  const [style, setStyle] = useState<CoachStyle>('neo-soul');
  const [songTitle, setSongTitle] = useState('Midnight Pocket');
  const [songTheme, setSongTheme] = useState('late night studio glow');
  const [customChords, setCustomChords] = useState<string[] | null>(null);
  const [reharmNote, setReharmNote] = useState<string | null>(null);
  const [lyricDraft, setLyricDraft] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const generated = useMemo(() => generateStyleProgression(keyRoot, style), [keyRoot, style]);
  const activeChords = customChords ?? generated.chords.map(c => c.symbol);

  // Opt-in Offline Micro-LLM state (hydrate from worker singleton if still loaded across tab switches)
  const initialNeural = getLoadedNeuralCoachState();
  const [selectedModelId, setSelectedModelId] = useState<string>(
    initialNeural?.modelId ?? DEFAULT_NEURAL_COACH_MODEL
  );
  const [neuralState, setNeuralState] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    initialNeural ? 'ready' : 'idle'
  );
  const [neuralProgress, setNeuralProgress] = useState<string>(
    initialNeural ? `Neural Pack active (${initialNeural.device.toUpperCase()})` : ''
  );
  const [neuralDevice, setNeuralDevice] = useState<string>(
    initialNeural?.device ?? (detectWebGpuSupport() ? 'webgpu' : 'wasm')
  );
  const [lyricsBusy, setLyricsBusy] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      source: 'instant',
      text: 'Offline AI Coach ready (0 MB Instant Mode). Ask for practice drills, chord reharmonizations, or lyric ideas—or enable Qwen 2.5 0.5B above for creative, non-repetitive offline lyrics & coaching.',
    },
  ]);

  const handleApplyDrill = (targetBpm: number) => {
    setBpm(targetBpm);
    if (!metroRunning) toggleMetronome();
    setStatusBanner(`Metronome locked to ${targetBpm} BPM for your drill.`);
  };

  const handleReharmonize = (flavor: ReharmFlavor) => {
    const out = reharmonizeChordSymbols(activeChords, flavor);
    setCustomChords(out.chords);
    setReharmNote(out.notes);
  };

  const handleAuditionChord = (rootPc: number, qualityId: string) => {
    const data = getChordData(rootPc, qualityId, preferFlats);
    playChordAudio(data.midiNotes, instrument, 1.6);
  };

  const handleSendToSongwriter = () => {
    const bars = activeChords.map((sym, idx) => {
      const parsed = parseChordSymbol(sym);
      const fallback = generated.chords[idx % generated.chords.length];
      return {
        id: `ai-bar-${Date.now()}-${idx}`,
        section: idx < 4 ? 'Verse' : 'Chorus',
        rootPc: parsed ? parsed.rootPc : fallback.rootPc,
        qualityId: parsed ? parsed.qualityId : fallback.qualityId,
        beats: 4,
      };
    });
    try {
      localStorage.setItem(LIVE_SONGWRITER_KEY, JSON.stringify(bars));
    } catch {
      // ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent('sonic-os-songwriter-updated'));
    setStatusBanner(`Sent ${bars.length} composed bars (${activeChords.join(' – ')}) to Songwriter & MIDI.`);
    setActiveTab('songwriter');
  };

  const handleGenerateLyrics = async () => {
    if (lyricsBusy) return;
    if (neuralState === 'ready') {
      setLyricsBusy(true);
      setStatusBanner('Composing fresh chords + lyrics with your offline Neural Pack…');
      try {
        const res = await draftLyricsWithNeuralCoach(songTitle, songTheme, activeChords, style, lyricDraft);
        setLyricDraft(res.draft);
        if (res.composedChords.length >= 3) {
          setCustomChords(res.composedChords);
          setReharmNote(`Composed chords: ${res.composedChords.join(' → ')}`);
        }
        setStatusBanner(`Take #${res.takeNumber} (${res.angleName}) — chords & lyrics composed together.`);
      } catch {
        const fallback = generateOfflineSongwriterDraft(songTitle, songTheme, activeChords, style);
        setLyricDraft(fallback);
        setStatusBanner('Generated fresh offline chord + lyric chart.');
      } finally {
        setLyricsBusy(false);
      }
      return;
    }
    const draft = generateOfflineSongwriterDraft(songTitle, songTheme, activeChords, style);
    setLyricDraft(draft);
    setStatusBanner('Generated fresh chord + lyric variation (0 MB) — click again for a different take.');
  };

  const handleSaveToSongbook = () => {
    const content = lyricDraft.trim() || generateOfflineSongwriterDraft(songTitle, songTheme, activeChords, style);
    saveSong({
      id: `ai-song-${Date.now()}`,
      title: songTitle.trim() || 'AI Studio Sketch',
      artist: 'SONIC.OS AI Coach',
      key: generated.keyLabel,
      bpm,
      capo: 0,
      content,
      updatedAt: Date.now(),
    });
    setActiveTab('songbook');
  };

  const handleEnableNeuralPack = async () => {
    setNeuralState('loading');
    const chosen = NEURAL_COACH_MODELS.find(m => m.id === selectedModelId) ?? NEURAL_COACH_MODELS[0];
    setNeuralProgress(`Loading ${chosen.label} (${chosen.sizeLabel}) in worker…`);
    try {
      const res = await loadNeuralCoachModel(selectedModelId, p => {
        const pct = typeof p.progress === 'number' ? ` ${p.progress}%` : '';
        setNeuralProgress(`${p.status}${pct}${p.file ? ` • ${p.file}` : ''}`);
      });
      setNeuralDevice(res.device);
      setNeuralState('ready');
      setNeuralProgress(`${chosen.label} cached offline (${res.device.toUpperCase()})`);
    } catch (err) {
      setNeuralState('error');
      setNeuralProgress(err instanceof Error ? err.message : 'Could not download neural pack (offline or blocked).');
    }
  };

  const handleUnloadNeuralPack = async () => {
    await unloadNeuralCoachModel();
    setNeuralState('idle');
    setNeuralProgress('Unloaded from memory. Instant 0 MB mode active.');
  };

  const buildInstantReply = (prompt: string): string => {
    const lower = prompt.toLowerCase();
    if (lower.includes('rush') || lower.includes('drag') || lower.includes('timing') || lower.includes('drill') || lower.includes('practice')) {
      const topDrill = telemetry.drills[0];
      return `${telemetry.headline}\nRecommended 15-min focus: start with "${topDrill.title}" at ${topDrill.targetBpm} BPM — ${topDrill.focus}`;
    }
    if (lower.includes('lyric') || lower.includes('chorus') || lower.includes('verse') || lower.includes('write')) {
      const draft = generateOfflineSongwriterDraft(songTitle, prompt, activeChords, style);
      setLyricDraft(draft);
      return `I drafted a Verse/Chorus/Bridge over [${activeChords.slice(0, 4).join(' - ')}] in the Songwriter panel above. You can edit it or save straight to Songbook & Stage.`;
    }
    if (lower.includes('reharm') || lower.includes('jazz') || lower.includes('chord') || lower.includes('progression')) {
      const re = reharmonizeChordSymbols(activeChords, lower.includes('jazz') ? 'jazz-extensions' : 'neo-soul');
      setCustomChords(re.chords);
      setReharmNote(re.notes);
      return `Try this upgrade: ${re.chords.join(' → ')}.\n${re.notes}`;
    }
    return `Based on your studio state (${telemetry.headline}), try looping ${activeChords.slice(0, 4).join(' – ')} at ${telemetry.recommendedDrillBpm} BPM. Ask me for a "drill", "reharmonize", or "lyrics" anytime—or enable the Neural Pack for open-ended offline chat.`;
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = chatInput.trim();
    if (!q || chatBusy) return;
    setChatInput('');
    setMessages(prev => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q, source: 'instant' }]);
    setChatBusy(true);
    try {
      if (neuralState === 'ready') {
        const reply = await askNeuralCoach(q, telemetry, activeChords);
        setMessages(prev => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: reply || buildInstantReply(q), source: 'neural' },
        ]);
      } else {
        const reply = buildInstantReply(q);
        setMessages(prev => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: reply, source: 'instant' }]);
      }
    } catch {
      const fallback = buildInstantReply(q);
      setMessages(prev => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: fallback, source: 'instant' }]);
    } finally {
      setChatBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-fuchsia-400" />
            Offline AI Practice Coach &amp; Songwriter
          </h1>
          <p className="text-xs text-slate-400">
            Zero-bloat 2-tier offline AI: instant 0 MB telemetry + music-theory coach, plus opt-in quantized Qwen 2.5 0.5B / SmolLM2 Neural Packs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Neural Model"
            value={selectedModelId}
            disabled={neuralState === 'loading'}
            onChange={e => {
              setSelectedModelId(e.target.value);
              if (neuralState === 'ready') {
                void handleUnloadNeuralPack();
              }
            }}
            className="rounded-xl bg-[#060a14] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
          >
            {NEURAL_COACH_MODELS.map(m => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.sizeLabel})
              </option>
            ))}
          </select>
          {neuralState !== 'ready' ? (
            <button
              onClick={handleEnableNeuralPack}
              disabled={neuralState === 'loading'}
              className="btn-neon px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {neuralState === 'loading' ? 'Downloading Neural Pack…' : 'Enable Neural Pack'}
            </button>
          ) : (
            <button
              onClick={handleUnloadNeuralPack}
              className="px-3 py-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-xs font-semibold text-emerald-200 flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Neural Pack Ready ({neuralDevice.toUpperCase()}) • Unload
            </button>
          )}
        </div>
      </div>

      {(statusBanner || neuralProgress) && (
        <div className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2 text-xs text-cyan-100 flex flex-wrap items-center justify-between gap-2">
          <span>{neuralProgress || statusBanner}</span>
          <button
            onClick={() => {
              setStatusBanner(null);
              if (neuralState !== 'loading') setNeuralProgress('');
            }}
            className="text-[11px] text-cyan-300 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* SECTION 1: PERSONALIZED PRACTICE COACH FROM TELEMETRY */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-cyan-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-cyan-400" />
              1. Telemetry-Driven Practice Diagnosis (100% Offline)
            </h2>
            <p className="text-xs text-cyan-200/90 mt-0.5">{telemetry.headline}</p>
          </div>
          <button
            onClick={() => setRefreshTick(t => t + 1)}
            className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900/70 text-[11px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> Refresh Telemetry
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
            <div className="text-[10px] uppercase text-slate-400">Timing Drift</div>
            <div className="font-mono text-sm font-bold text-white">
              {telemetry.sampleCount > 0 ? `${telemetry.meanDriftMs > 0 ? '+' : ''}${telemetry.meanDriftMs} ms` : 'No taps yet'}
            </div>
          </div>
          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
            <div className="text-[10px] uppercase text-slate-400">Consistency Jitter</div>
            <div className="font-mono text-sm font-bold text-cyan-300">±{telemetry.jitterMs} ms</div>
          </div>
          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
            <div className="text-[10px] uppercase text-slate-400">Practice Streak</div>
            <div className="font-mono text-sm font-bold text-amber-300">{telemetry.practiceStreakDays} days</div>
          </div>
          <div className="rounded-xl bg-[#070c18] border border-slate-800 p-2.5">
            <div className="text-[10px] uppercase text-slate-400">Mastered Items</div>
            <div className="font-mono text-sm font-bold text-emerald-300">
              {telemetry.kalimbaMastered + telemetry.pianoMastered} tracks
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {telemetry.drills.map((d, i) => (
            <div key={i} className="rounded-xl bg-[#070c18] border border-slate-800 p-3 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{d.title}</span>
                  <span className="text-[10px] font-mono text-cyan-300">{d.durationMin}m</span>
                </div>
                <p className="text-[11px] text-slate-400">{d.focus}</p>
              </div>
              <button
                onClick={() => handleApplyDrill(d.targetBpm)}
                className="w-full py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Play className="w-3 h-3" /> Start at {d.targetBpm} BPM
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 2: OFFLINE AI SONGWRITER & REHARMONIZER */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-fuchsia-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Music className="w-4 h-4 text-fuchsia-400" />
              2. AI Progression Generator, Reharmonizer &amp; Lyric Co-Writer
            </h2>
            <p className="text-xs text-slate-400">{reharmNote || generated.explanation}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Key"
              value={keyRoot}
              onChange={e => {
                setKeyRoot(Number(e.target.value));
                setCustomChords(null);
                setReharmNote(null);
              }}
              className="rounded-xl bg-[#060a14] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            >
              {SHARP_NOTES.map((n, i) => (
                <option key={n} value={i}>
                  Key of {n}
                </option>
              ))}
            </select>
            <select
              aria-label="Style"
              value={style}
              onChange={e => {
                setStyle(e.target.value as CoachStyle);
                setCustomChords(null);
                setReharmNote(null);
              }}
              className="rounded-xl bg-[#060a14] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            >
              {STYLE_OPTIONS.map(opt => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Chord Strip */}
        <div className="flex flex-wrap gap-2">
          {activeChords.map((sym, idx) => {
            const meta = generated.chords[idx];
            const parsed = parseChordSymbol(sym);
            return (
              <button
                key={`${sym}-${idx}`}
                onClick={() => {
                  if (parsed) handleAuditionChord(parsed.rootPc, parsed.qualityId);
                  else if (meta) handleAuditionChord(meta.rootPc, meta.qualityId);
                }}
                className="px-3 py-2 rounded-xl border border-fuchsia-500/35 bg-fuchsia-500/10 hover:bg-fuchsia-500/20 text-left cursor-pointer"
              >
                <div className="text-xs font-bold text-white font-mono">{sym}</div>
                {meta && (
                  <div className="text-[10px] text-fuchsia-300">
                    {meta.roman} • {meta.section}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Reharmonize + Send Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {REHARM_OPTIONS.map(opt => (
            <button
              key={opt.id}
              onClick={() => handleReharmonize(opt.id)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-[#070c18] hover:border-fuchsia-400/50 text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-fuchsia-400" /> {opt.label}
            </button>
          ))}
          <button
            onClick={handleSendToSongwriter}
            className="btn-neon px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            Send to Songwriter <ArrowRight className="w-3 h-3" />
          </button>
          <button
            onClick={() => sendToTransposer(activeChords.join(' '))}
            className="px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[11px] text-cyan-200 cursor-pointer"
          >
            Send to Transposer
          </button>
        </div>

        {/* Lyric / Songbook Sketcher */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
          <div className="space-y-2">
            <input
              value={songTitle}
              onChange={e => setSongTitle(e.target.value)}
              placeholder="Song title"
              className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white"
            />
            <input
              value={songTheme}
              onChange={e => setSongTheme(e.target.value)}
              placeholder="Song theme / mood (e.g. rain on neon glass)"
              className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white"
            />
            <div className="flex gap-2">
              <button
                onClick={handleGenerateLyrics}
                disabled={lyricsBusy}
                className="flex-1 btn-neon py-1.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {lyricsBusy ? 'Composing…' : 'Compose Chords + Lyrics'}
              </button>
              <button
                onClick={handleSaveToSongbook}
                className="flex-1 py-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/10 text-xs font-semibold text-emerald-200 cursor-pointer"
              >
                Save Songbook
              </button>
            </div>
          </div>

          <div className="md:col-span-2 space-y-2">
            <textarea
              rows={6}
              value={lyricDraft}
              onChange={e => setLyricDraft(e.target.value)}
              placeholder="Click 'Compose Chords + Lyrics' to generate a Verse / Chorus / Bridge with chords mapped onto every line..."
              className="w-full rounded-xl bg-[#060a14] border border-fuchsia-500/30 p-2.5 font-mono text-xs text-fuchsia-100 outline-none"
            />
            {lyricDraft.trim() && (
              <div className="rounded-xl bg-[#070c18] border border-cyan-500/25 p-3 space-y-1 text-xs font-mono max-h-48 overflow-y-auto">
                <div className="text-[10px] uppercase tracking-wider text-cyan-300 mb-1">
                  Live Chord + Lyric Sheet Preview
                </div>
                {lyricDraft.split(/\r?\n/).map((line, i) => {
                  const parts = line.split(/(\[[^\]]+\])/g);
                  return (
                    <div key={i} className="leading-relaxed text-slate-200 min-h-[1em]">
                      {parts.map((part, j) =>
                        part.startsWith('[') && part.endsWith(']') ? (
                          <span
                            key={j}
                            className="inline-block px-1.5 py-0.2 mr-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-bold"
                          >
                            {part.slice(1, -1)}
                          </span>
                        ) : (
                          <span key={j}>{part}</span>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 3: OFFLINE STUDIO CHAT (INSTANT OR NEURAL MICRO-LLM) */}
      <div className="glass rounded-2xl p-4 space-y-3 border border-emerald-500/25">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">3. Offline Coach &amp; Songwriter Chat</h2>
            <p className="text-xs text-slate-400">
              Engine:{' '}
              <span className="text-emerald-300 font-mono">
                {neuralState === 'ready'
                  ? `${NEURAL_COACH_MODELS.find(m => m.id === selectedModelId)?.label ?? 'Neural Pack'} (${neuralDevice.toUpperCase()})`
                  : 'Instant Offline Theory & Telemetry Engine (0 MB)'}
              </span>
            </p>
          </div>
          {messages.length > 1 && (
            <button
              onClick={() => setMessages(messages.slice(0, 1))}
              className="text-[11px] text-slate-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Clear
            </button>
          )}
        </div>

        <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
          {messages.map(m => (
            <div
              key={m.id}
              className={`rounded-xl px-3 py-2 text-xs whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-100 ml-8'
                  : 'bg-[#070c18] border border-slate-800 text-slate-200 mr-8'
              }`}
            >
              <div className="text-[10px] font-mono uppercase text-slate-400 mb-0.5">
                {m.role === 'user' ? 'You' : m.source === 'neural' ? 'Neural Coach (ONNX)' : 'Instant Coach (0 MB)'}
              </div>
              {m.text}
            </div>
          ))}
        </div>

        <form onSubmit={handleSendChat} className="flex gap-2">
          <input
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            placeholder="Ask for a timing drill, jazz reharmonization, or chorus lyrics..."
            className="flex-1 rounded-xl bg-[#060a14] border border-slate-700 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            disabled={chatBusy}
            className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> {chatBusy ? 'Thinking…' : 'Ask'}
          </button>
        </form>
      </div>
    </div>
  );
};
