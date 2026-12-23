import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) return 'react';
          if (id.includes('node_modules/lucide-react')) return 'lucide';
          if (id.includes('node_modules/@supabase')) return 'supabase';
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
      },
      manifest: {
        name: 'SONIC.OS — Offline Musician Toolkit',
        short_name: 'SONIC.OS',
        description: 'Offline cross-platform musician studio with 31 tools: tuner, kalimba, piano, chords, looper, drums, synth, session recorder, and more.',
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
});
