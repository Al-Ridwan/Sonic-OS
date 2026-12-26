export const AI_PACK_CACHE_NAME = 'sonic-os-modular-ai-packs-v1';
const PACK_META_KEY = 'sonic-os-ai-pack-meta-v1';

export const BASIC_PITCH_ONNX_URLS = [
  'https://cdn.jsdelivr.net/gh/spotify/basic-pitch@main/basic_pitch/saved_models/icassp_2022/nmp.onnx',
  'https://huggingface.co/kjarni-ai/basic-pitch/resolve/main/nmp.onnx',
];

export interface DemucsVariantOption {
  id: '6s-fp16' | '4s-fp16' | '4s-fp32';
  label: string;
  sizeHint: string;
  fileName: string;
  urls: string[];
}

export const HTDEMUCS_VARIANTS: DemucsVariantOption[] = [
  {
    id: '6s-fp16',
    label: 'HTDemucs 6-Stem FP16 (~136 MB • Best for Mobile/Guitar)',
    sizeHint: '~136 MB',
    fileName: 'htdemucs-6s-fp16.onnx',
    urls: [
      'https://huggingface.co/StemSplitio/htdemucs-6s-onnx/resolve/main/htdemucs_6s_fp16weights.onnx',
      'https://huggingface.co/adowu/htdemucs-6s-onnx/resolve/main/htdemucs_6s_fp16weights.onnx',
    ],
  },
  {
    id: '4s-fp16',
    label: 'HTDemucs 4-Stem FP16 (~166 MB • Balanced)',
    sizeHint: '~166 MB',
    fileName: 'htdemucs-4s-fp16.onnx',
    urls: [
      'https://huggingface.co/StemSplitio/htdemucs-onnx/resolve/main/htdemucs_fp16weights.onnx',
      'https://huggingface.co/smank/htdemucs-onnx/resolve/main/htdemucs_embedded.onnx',
    ],
  },
  {
    id: '4s-fp32',
    label: 'HTDemucs 4-Stem Full FP32 (~316 MB • Max Precision)',
    sizeHint: '~316 MB',
    fileName: 'htdemucs-4s-fp32.onnx',
    urls: [
      'https://huggingface.co/StemSplitio/htdemucs-onnx/resolve/main/htdemucs.onnx',
    ],
  },
];

export type AiPackKind = 'basic-pitch' | 'stems-onnx' | 'nam-amp' | 'llm-coach' | 'custom';

export interface CachedModelRecord {
  id: string;
  name: string;
  kind: AiPackKind;
  sizeBytes: number;
  cachedAt: number;
  cacheKey: string;
  meta?: Record<string, string | number>;
}

export interface NamProfileSummary {
  name: string;
  architecture: string;
  sampleRate: number;
  gainDb: number;
  loudnessDb: number;
  layers: number;
  driveHint: number;
  brightHint: number;
  rawWeightsSample: number[];
}

function readMeta(): CachedModelRecord[] {
  try {
    const raw = localStorage.getItem(PACK_META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CachedModelRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMeta(records: CachedModelRecord[]): void {
  try {
    localStorage.setItem(PACK_META_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

export function inferPackKind(filename: string): AiPackKind {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.nam') || lower.includes('amp')) return 'nam-amp';
  if (lower.includes('basic') || lower.includes('pitch') || lower.includes('midi')) return 'basic-pitch';
  if (lower.includes('stem') || lower.includes('demucs') || lower.includes('mdx')) return 'stems-onnx';
  if (lower.includes('smol') || lower.includes('qwen') || lower.includes('llm')) return 'llm-coach';
  return 'custom';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function detectWebGpuSupport(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

export function listCachedModels(): CachedModelRecord[] {
  return readMeta();
}

export function findCachedModelByKind(kind: AiPackKind): CachedModelRecord | undefined {
  return readMeta().find(r => r.kind === kind);
}

export async function cacheLocalModelFile(
  file: File,
  kindOverride?: AiPackKind,
  extraMeta?: Record<string, string | number>
): Promise<CachedModelRecord> {
  const kind = kindOverride ?? inferPackKind(file.name);
  const cacheKey = `/local-models/${encodeURIComponent(file.name)}`;
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(AI_PACK_CACHE_NAME);
    const resp = new Response(file, {
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-Sonic-Model-Kind': kind,
      },
    });
    await cache.put(cacheKey, resp);
  }

  const record: CachedModelRecord = {
    id: `${kind}:${file.name}`,
    name: file.name,
    kind,
    sizeBytes: file.size,
    cachedAt: Date.now(),
    cacheKey,
    meta: extraMeta,
  };

  const existing = readMeta().filter(r => r.cacheKey !== cacheKey);
  writeMeta([record, ...existing]);
  return record;
}

/**
 * Downloads an opt-in ONNX model pack from verified CDN/HF mirrors with live progress
 * and stores it in Cache Storage for offline reuse.
 */
export async function downloadAndCacheModelPack(
  urls: string[],
  fileName: string,
  kind: AiPackKind,
  onProgress?: (pct: number, loadedBytes: number, totalBytes: number) => void
): Promise<CachedModelRecord> {
  let lastError: Error | null = null;
  let bytes: ArrayBuffer | null = null;

  for (const url of urls) {
    try {
      const resp = await fetch(url, { mode: 'cors' });
      if (!resp.ok) {
        lastError = new Error(`HTTP ${resp.status} from ${url}`);
        continue;
      }

      const contentLen = Number(resp.headers.get('content-length') ?? 0);
      let buf: ArrayBuffer;
      if (resp.body && onProgress) {
        const reader = resp.body.getReader();
        const chunks: Uint8Array[] = [];
        let loaded = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            loaded += value.byteLength;
            const pct = contentLen > 0 ? Math.min(99, Math.round((loaded / contentLen) * 100)) : 50;
            onProgress(pct, loaded, contentLen);
          }
        }
        const merged = new Uint8Array(loaded);
        let offset = 0;
        for (const ch of chunks) {
          merged.set(ch, offset);
          offset += ch.byteLength;
        }
        buf = merged.buffer;
        onProgress(100, loaded, contentLen || loaded);
      } else {
        buf = await resp.arrayBuffer();
        onProgress?.(100, buf.byteLength, buf.byteLength);
      }

      if (buf.byteLength < 10_000) {
        lastError = new Error('Downloaded model payload was unexpectedly small');
        continue;
      }
      bytes = buf;
      break;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  if (!bytes) {
    throw lastError ?? new Error('Unable to download neural audio pack');
  }

  const cacheKey = `/local-models/${encodeURIComponent(fileName)}`;
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(AI_PACK_CACHE_NAME);
    await cache.put(
      cacheKey,
      new Response(bytes, {
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Sonic-Model-Kind': kind,
        },
      })
    );
  }

  const record: CachedModelRecord = {
    id: `${kind}:${fileName}`,
    name: fileName,
    kind,
    sizeBytes: bytes.byteLength,
    cachedAt: Date.now(),
    cacheKey,
    meta: { source: 'verified-cdn' },
  };

  const existing = readMeta().filter(r => r.cacheKey !== cacheKey);
  writeMeta([record, ...existing]);
  return record;
}

export async function getCachedModelBytes(cacheKey: string): Promise<ArrayBuffer | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(AI_PACK_CACHE_NAME);
    const match = await cache.match(cacheKey);
    if (!match) return null;
    return await match.arrayBuffer();
  } catch {
    return null;
  }
}

export async function removeCachedModel(cacheKey: string): Promise<CachedModelRecord[]> {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(AI_PACK_CACHE_NAME);
      await cache.delete(cacheKey);
    } catch {
      // ignore
    }
  }
  const next = readMeta().filter(r => r.cacheKey !== cacheKey);
  writeMeta(next);
  return next;
}

export async function clearAllCachedModels(): Promise<void> {
  if (typeof caches !== 'undefined') {
    try {
      await caches.delete(AI_PACK_CACHE_NAME);
    } catch {
      // ignore
    }
  }
  writeMeta([]);
}

/**
 * Parses a Neural Amp Modeler (.nam) JSON file and extracts architecture + DSP shaping hints.
 */
export function parseNamCapture(fileName: string, jsonText: string): NamProfileSummary {
  const parsed = JSON.parse(jsonText) as {
    version?: string;
    architecture?: string;
    sample_rate?: number;
    metadata?: {
      name?: string;
      loudness?: number;
      gain?: number;
      input_level_dbu?: number;
      output_level_dbu?: number;
    };
    config?: {
      layers?: unknown[];
      hidden_size?: number;
    };
    weights?: number[];
  };

  const weights = Array.isArray(parsed.weights) ? parsed.weights : [];
  const sample = weights.slice(0, 64).filter(n => typeof n === 'number' && Number.isFinite(n));
  const avgAbs = sample.length > 0
    ? sample.reduce((acc, v) => acc + Math.abs(v), 0) / sample.length
    : 0.45;

  const gainDb = typeof parsed.metadata?.gain === 'number' ? parsed.metadata.gain : 0;
  const loudnessDb = typeof parsed.metadata?.loudness === 'number' ? parsed.metadata.loudness : -18;
  const architecture = parsed.architecture || 'WaveNet';
  const layers = Array.isArray(parsed.config?.layers)
    ? parsed.config.layers.length
    : typeof parsed.config?.hidden_size === 'number'
      ? parsed.config.hidden_size
      : 2;

  const driveHint = Math.max(0.15, Math.min(0.95, 0.35 + avgAbs * 0.55 + Math.max(0, gainDb) * 0.02));
  const brightHint = Math.max(0.2, Math.min(0.9, 0.5 + (sample[1] ?? 0) * 0.25));

  return {
    name: parsed.metadata?.name || fileName.replace(/\.nam$/i, ''),
    architecture,
    sampleRate: parsed.sample_rate || 48000,
    gainDb,
    loudnessDb,
    layers,
    driveHint,
    brightHint,
    rawWeightsSample: sample,
  };
}
