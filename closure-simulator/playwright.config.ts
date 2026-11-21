import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// The closure runner can only serve once the citywide base run exists (npm run sim:base).
export const RUNNER = existsSync('data/work/sim/base/run.json') && existsSync('public/data/traffic/base.json');
// The preview proxies /api to this port (vite.config.ts). A runner already listening there is reused as is.
const API_PORT = Number(process.env.CS_API_PORT || 8765);

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1440, height: 1000 },
    locale: 'cs-CZ',
    // Not Europe/Prague on purpose: the display must not depend on the viewer's clock.
    timezoneId: 'America/New_York',
  },
  webServer: [
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
    },
    // the closure runner behind /api (Doprava screen)
    ...(RUNNER ? [{ command: `npm run serve -- --port ${API_PORT}`, port: API_PORT, reuseExistingServer: true, timeout: 60_000 }] : []),
  ],
});
