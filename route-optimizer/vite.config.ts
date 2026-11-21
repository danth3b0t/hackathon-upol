import { defineConfig } from 'vite';
import { handleDetours } from './detours/service.ts';

export default defineConfig({
  worker: { format: 'es' },
  plugins: [{
    // Detour recommender (docs/detour-recommender.md): POST /api/detours on the dev server.
    name: 'detours-api',
    configureServer(server) {
      server.middlewares.use('/api/detours', (req, res) => void handleDetours(req, res));
    },
  }],
  // New cache files must not trigger a page reload while you click through closures.
  server: { watch: { ignored: ['**/public/detours/cache/**'] } },
});
