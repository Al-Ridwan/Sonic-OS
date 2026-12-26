import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const CONFIG_DIR = path.dirname(fileURLToPath(import.meta.url));

function readSonicNavGroups(): { groups: { title: string; labels: string[] }[]; totalTools: number } {
  const appSrc = fs.readFileSync(path.resolve(CONFIG_DIR, 'src/App.tsx'), 'utf-8');
  const blockMatch = appSrc.match(/const NAV_GROUPS[\s\S]*?=\s*\[([\s\S]*?)\r?\n\];/);
  if (!blockMatch) return { groups: [], totalTools: 0 };

  const groups: { title: string; labels: string[] }[] = [];
  const groupRegex = /title:\s*'([^']+)'[\s\S]*?items:\s*\[([\s\S]*?)\]/g;

  for (const gm of blockMatch[1].matchAll(groupRegex)) {
    const title = gm[1];
    const labels = [...gm[2].matchAll(/label:\s*'([^']+)'/g)].map(m => m[1]);
    if (labels.length > 0) groups.push({ title, labels });
  }

  const totalTools = groups.reduce((sum, g) => sum + g.labels.length, 0);
  return { groups, totalTools };
}

function syncSonicIndexHtml(): Plugin {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return {
    name: 'sync-sonic-index-html',
    transformIndexHtml(html) {
      const { groups, totalTools } = readSonicNavGroups();
      if (groups.length === 0) return html;

      const sectionsHtml = groups
        .map(
          (g, idx) =>
            `<section style="margin-top: ${idx === 0 ? 24 : 16}px;">\n          <h2>${esc(g.title)}</h2>\n          <ul>\n${g.labels
              .map(l => `            <li>${esc(l)}</li>`)
              .join('\n')}\n          </ul>\n        </section>`
        )
        .join('\n\n        ');

      return html
        .replace(/__TOOL_COUNT__/g, String(totalTools))
        .replace('<!-- SONIC_FALLBACK_SECTIONS -->', sectionsHtml);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const { totalTools } = readSonicNavGroups();
  // Support both explicit VITE_* vars and Vercel Supabase Marketplace integration vars (public keys only)
  const supabaseUrl =
    env.VITE_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    env.SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    '';
  const supabaseAnonKey =
    env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    '';

  return {
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(supabaseAnonKey),
    },
    optimizeDeps: {
    exclude: ['onnxruntime-web', '@huggingface/transformers', '@mediapipe/tasks-vision'],
  },
  worker: {
    format: 'es',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) return 'react';
          if (id.includes('node_modules/lucide-react')) return 'lucide';
          if (id.includes('node_modules/@supabase')) return 'supabase';
          if (id.includes('node_modules/onnxruntime-web')) return 'ai-onnx';
          if (id.includes('node_modules/@huggingface/transformers')) return 'ai-transformers';
          if (id.includes('node_modules/@mediapipe/tasks-vision')) return 'ai-vision';
          if (id.includes('node_modules/tesseract.js')) return 'ai-ocr';
          if (id.includes('/src/theory/')) return 'theory';
          if (id.includes('/src/audio/')) return 'audio';
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      workbox: {
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        globIgnores: ['**/ai-*.js', '**/ort*.js', '**/transformers*.js', '**/*.wasm'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/(ai-|ort|transformers).*\.(js|wasm)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'sonic-os-ai-runtimes-v1',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 60 },
            },
          },
          {
            urlPattern: /^https:\/\/(cdn\.jsdelivr\.net|storage\.googleapis\.com|huggingface\.co)\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'sonic-os-ai-models-cdn-v1',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 60 },
            },
          },
        ],
      },
      manifest: {
        name: 'SONIC.OS — Offline Musician Toolkit',
        short_name: 'SONIC.OS',
        description: `Offline cross-platform musician studio with ${totalTools} tools: Song Deconstructor, Music Academy, tuner, kalimba, piano, chords, looper, drums, synth, AI coach, session recorder, and more.`,
        theme_color: '#060912',
        background_color: '#060912',
        display: 'standalone',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
    }),
    syncSonicIndexHtml(),
  ],
  };
});
