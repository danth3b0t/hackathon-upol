import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Visual harness for @uzavirky/map. public/ holds links to the tiles and the pipeline's published data (gitignored).
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  worker: { format: 'es' },
  server: { port: 5182, strictPort: true, host: '127.0.0.1' },
});
