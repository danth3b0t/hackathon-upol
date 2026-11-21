/**
 * Standalone detour service, for when the app is not served by `npm run dev` (which already includes it):
 *   npm run detours            # http://localhost:8787/api/detours
 */
import { createServer } from 'node:http';
import { handleDetours } from './service.ts';

const port = Number(process.env.PORT ?? 8787);
createServer((req, res) => {
  if (req.url?.startsWith('/api/detours')) return void handleDetours(req, res);
  res.writeHead(404).end();
}).listen(port, () => console.log(`[detours] POST http://localhost:${port}/api/detours`));
