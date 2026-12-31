import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import {defineConfig} from 'vite';
import { generateLegalNotices } from './scripts/generate-legal-notices.mjs';

export default defineConfig({
  define: {
    'import.meta.env.APP_VERSION': JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version),
  },
  envDir: fileURLToPath(new URL('../secret/frontend', import.meta.url)),
  plugins: [{ name: 'arrows-legal-notices', buildStart() { generateLegalNotices(); } }, react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
});
