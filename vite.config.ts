import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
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
        description: 'Offline cross-platform musician studio with 35 tools: Song Deconstructor, Music Academy, tuner, kalimba, piano, chords, looper, drums, synth, AI coach, session recorder, and more.',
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
  ],
  };
});
