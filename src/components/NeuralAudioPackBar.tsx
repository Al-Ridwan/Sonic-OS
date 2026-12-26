import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  BASIC_PITCH_ONNX_URLS,
  cacheLocalModelFile,
  downloadAndCacheModelPack,
  findCachedModelByKind,
  formatBytes,
  HTDEMUCS_VARIANTS,
  removeCachedModel,
  type DemucsVariantOption,
} from '../ai/modelCache';
import { showToast } from './studioDialogBus';
import { Button } from './ui';

export const PACKS_UPDATED_EVENT = 'sonic-os-ai-packs-updated';

function emitPacksUpdated(): void {
  window.dispatchEvent(new Event(PACKS_UPDATED_EVENT));
}

interface NeuralAudioPackBarProps {
  mode?: 'both' | 'pitch' | 'stems';
  compact?: boolean;
  extraRight?: React.ReactNode;
}

export const NeuralAudioPackBar: React.FC<NeuralAudioPackBarProps> = ({
  mode = 'both',
  compact = false,
  extraRight,
}) => {
  const [basicPitchPack, setBasicPitchPack] = useState(() => findCachedModelByKind('basic-pitch') ?? null);
  const [stemsPack, setStemsPack] = useState(() => findCachedModelByKind('stems-onnx') ?? null);
  const [selectedDemucsId, setSelectedDemucsId] = useState<DemucsVariantOption['id']>('6s-fp16');
  const [installingPitch, setInstallingPitch] = useState(false);
  const [demucsProgress, setDemucsProgress] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setBasicPitchPack(findCachedModelByKind('basic-pitch') ?? null);
      setStemsPack(findCachedModelByKind('stems-onnx') ?? null);
    };
    window.addEventListener(PACKS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(PACKS_UPDATED_EVENT, refresh);
  }, []);

  const handleInstallBasicPitch = async () => {
    setInstallingPitch(true);
    try {
      const rec = await downloadAndCacheModelPack(BASIC_PITCH_ONNX_URLS, 'basic-pitch-nmp.onnx', 'basic-pitch');
      setBasicPitchPack(rec);
      emitPacksUpdated();
      showToast(`Basic Pitch ONNX (${formatBytes(rec.sizeBytes)}) cached offline!`, 'success');
    } catch {
      showToast('Download blocked or offline. You can also load a local .onnx file.', 'danger');
    } finally {
      setInstallingPitch(false);
    }
  };

  const handleInstallDemucs = async () => {
    const variant = HTDEMUCS_VARIANTS.find(v => v.id === selectedDemucsId) ?? HTDEMUCS_VARIANTS[0];
    setDemucsProgress(`Connecting ${variant.sizeHint}...`);
    try {
      const rec = await downloadAndCacheModelPack(
        variant.urls,
        variant.fileName,
        'stems-onnx',
        (pct, loaded) => {
          setDemucsProgress(`Downloading ${variant.id} ${pct}% (${formatBytes(loaded)})...`);
        }
      );
      setStemsPack(rec);
      emitPacksUpdated();
      showToast(`${variant.fileName} (${formatBytes(rec.sizeBytes)}) cached offline!`, 'success');
    } catch {
      showToast('Could not download HTDemucs ONNX. Check storage space or load a local .onnx file.', 'danger');
    } finally {
      setDemucsProgress(null);
    }
  };

  const handleRemovePack = async (kind: 'basic-pitch' | 'stems-onnx', cacheKey: string) => {
    await removeCachedModel(cacheKey);
    if (kind === 'basic-pitch') setBasicPitchPack(null);
    if (kind === 'stems-onnx') setStemsPack(null);
    emitPacksUpdated();
    showToast('Removed offline model pack and freed device storage.', 'info');
  };

  const handleDropCustomOnnx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rec = await cacheLocalModelFile(file);
      if (rec.kind === 'basic-pitch') setBasicPitchPack(rec);
      if (rec.kind === 'stems-onnx') setStemsPack(rec);
      emitPacksUpdated();
      showToast(`Cached ${file.name} (${formatBytes(rec.sizeBytes)}) for offline inference!`, 'success');
    } catch {
      showToast('Could not cache ONNX model file.', 'danger');
    } finally {
      e.target.value = '';
    }
  };

  const showPitch = mode === 'both' || mode === 'pitch';
  const showStems = mode === 'both' || mode === 'stems';

  return (
    <div
      className={`glass rounded-2xl flex flex-wrap items-center justify-between gap-2.5 ${
        compact ? 'p-2.5' : 'p-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-bold text-white flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 sonic-accent" />
          Neural Audio Packs:
        </span>

        {showPitch &&
          (basicPitchPack ? (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-mono text-[10px] inline-flex items-center gap-1.5">
              Basic Pitch ({formatBytes(basicPitchPack.sizeBytes)})
              <button
                type="button"
                title="Remove Basic Pitch pack to free storage"
                onClick={() => void handleRemovePack('basic-pitch', basicPitchPack.cacheKey)}
                className="text-emerald-200/70 hover:text-rose-300 cursor-pointer"
              >
                ×
              </button>
            </span>
          ) : (
            <Button
              variant="neon"
              onClick={() => void handleInstallBasicPitch()}
              disabled={installingPitch}
              className="text-[11px] py-1 px-2.5"
            >
              {installingPitch ? 'Downloading...' : 'Install Basic Pitch (~230 KB)'}
            </Button>
          ))}

        {showStems &&
          (stemsPack ? (
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 font-mono text-[10px] inline-flex items-center gap-1.5">
              {stemsPack.name} ({formatBytes(stemsPack.sizeBytes)})
              <button
                type="button"
                title="Remove Demucs pack to switch tiers or free storage"
                onClick={() => void handleRemovePack('stems-onnx', stemsPack.cacheKey)}
                className="text-cyan-200/70 hover:text-rose-300 cursor-pointer"
              >
                ×
              </button>
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Choose HTDemucs ONNX Model Tier"
                value={selectedDemucsId}
                onChange={e => setSelectedDemucsId(e.target.value as DemucsVariantOption['id'])}
                disabled={Boolean(demucsProgress)}
                className="bg-[#060a14] border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-cyan-400"
              >
                {HTDEMUCS_VARIANTS.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
              <Button
                onClick={() => void handleInstallDemucs()}
                disabled={Boolean(demucsProgress)}
                className="text-[11px] py-1 px-2.5"
              >
                {demucsProgress ?? 'Install Demucs'}
              </Button>
            </div>
          ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {extraRight}
        <label className="px-2.5 py-1 rounded-xl border border-slate-700 bg-black/40 hover:border-cyan-400/50 text-[11px] text-slate-300 cursor-pointer transition">
          Load .ONNX
          <input type="file" accept=".onnx" onChange={e => void handleDropCustomOnnx(e)} className="hidden" />
        </label>
      </div>
    </div>
  );
};
