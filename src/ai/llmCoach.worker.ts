/// <reference lib="webworker" />

interface LoadMsg {
  id: string;
  type: 'load';
  modelId: string;
}

interface GenerateMsg {
  id: string;
  type: 'generate';
  systemPrompt: string;
  userPrompt: string;
  maxNewTokens?: number;
}

interface UnloadMsg {
  id: string;
  type: 'unload';
}

type CoachWorkerMsg = LoadMsg | GenerateMsg | UnloadMsg;

type GeneratorFn = ((
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  options: Record<string, unknown>
) => Promise<Array<{ generated_text?: Array<{ role: string; content: string }> | string }>>) & {
  dispose?: () => Promise<void>;
};

let generator: GeneratorFn | null = null;
let loadedModelId: string | null = null;

/**
 * Strips consecutive duplicate lines or runaway phrase loops if a small model repeats itself.
 */
function cleanRepeatedLines(text: string): string {
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  const recentNormalized: string[] = [];

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (out.length > 0 && out[out.length - 1] !== '') out.push('');
      continue;
    }
    const norm = trimmed.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
    // Allow section headers like [Chorus] to appear, otherwise suppress near-immediate duplicates
    const isHeader = /^\[?(verse|chorus|bridge|pre-chorus|outro|intro)/i.test(trimmed);
    if (!isHeader && norm.length > 8 && recentNormalized.includes(norm)) {
      continue;
    }
    out.push(raw);
    if (!isHeader && norm.length > 8) {
      recentNormalized.push(norm);
      if (recentNormalized.length > 6) recentNormalized.shift();
    }
  }
  return out.join('\n').trim();
}

self.onmessage = async (event: MessageEvent<CoachWorkerMsg>) => {
  const msg = event.data;
  try {
    if (msg.type === 'unload') {
      if (generator?.dispose) {
        await generator.dispose().catch(() => {});
      }
      generator = null;
      loadedModelId = null;
      self.postMessage({ id: msg.id, ok: true, unloaded: true });
      return;
    }

    if (msg.type === 'load') {
      if (generator && loadedModelId === msg.modelId) {
        self.postMessage({ id: msg.id, ok: true, ready: true, modelId: loadedModelId });
        return;
      }
      if (generator?.dispose) {
        await generator.dispose().catch(() => {});
      }
      generator = null;
      loadedModelId = null;

      const transformers = await import('@huggingface/transformers');
      transformers.env.allowLocalModels = false;
      transformers.env.useBrowserCache = true;

      const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
      const pipe = await transformers.pipeline('text-generation', msg.modelId, {
        dtype: 'q4',
        device: hasWebGpu ? 'webgpu' : 'wasm',
        progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
          self.postMessage({
            id: msg.id,
            type: 'progress',
            status: info.status || 'loading',
            progress: typeof info.progress === 'number' ? Math.round(info.progress) : undefined,
            file: info.file,
          });
        },
      });

      generator = pipe as unknown as GeneratorFn;
      loadedModelId = msg.modelId;
      self.postMessage({
        id: msg.id,
        ok: true,
        ready: true,
        modelId: loadedModelId,
        device: hasWebGpu ? 'webgpu' : 'wasm',
      });
      return;
    }

    if (msg.type === 'generate') {
      if (!generator) {
        self.postMessage({ id: msg.id, ok: false, error: 'Neural model not loaded yet.' });
        return;
      }
      const out = await generator(
        [
          { role: 'system', content: msg.systemPrompt },
          { role: 'user', content: msg.userPrompt },
        ],
        {
          max_new_tokens: msg.maxNewTokens ?? 260,
          temperature: 0.85,
          top_p: 0.92,
          top_k: 45,
          repetition_penalty: 1.24,
          no_repeat_ngram_size: 3,
          do_sample: true,
        }
      );

      let reply = '';
      const first = out?.[0]?.generated_text;
      if (Array.isArray(first)) {
        const lastAssistant = [...first].reverse().find(m => m.role === 'assistant');
        reply = lastAssistant?.content?.trim() || '';
      } else if (typeof first === 'string') {
        reply = first.trim();
      }

      self.postMessage({ id: msg.id, ok: true, reply: cleanRepeatedLines(reply) });
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Offline LLM worker error',
    });
  }
};
