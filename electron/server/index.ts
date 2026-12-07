// The shop's server: the JSON API (server/api.ts) and the browser app.
// Development: Vite serves the app with hot reload. Production: dist/client.
//
//   npm run dev    → http://localhost:3215
//   npm run build && npm start

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { handleApi } from './api.ts';
import { norbixReady, settings, startupProblem } from './config.ts';
import { securityHeaders } from './http.ts';

const problem = startupProblem(process.env);
if (problem) {
  console.error(problem);
  process.exit(1);
}

const root = path.resolve(
  import.meta.dirname,
  settings.production ? '../client' : '..',
);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

const vite = settings.production
  ? undefined
  : await (
      await import('vite')
    ).createServer({
      root,
      server: { middlewareMode: true, host: settings.host },
      appType: 'spa',
    });

const headers = securityHeaders(
  settings.appUrl,
  settings.production,
  settings.demo,
);
const server = createServer(async (req, res) => {
  for (const [name, value] of Object.entries(headers))
    res.setHeader(name, value);
  if (await handleApi(req, res)) return;
  if (vite) return vite.middlewares(req, res);

  // Production: a file from dist/client, else the app's index.html (client-side routes).
  const pathname = decodeURIComponent(
    new URL(req.url ?? '/', 'http://x').pathname,
  );
  const file = path.join(root, pathname);
  const inside = file.startsWith(root + path.sep);
  const target =
    inside && existsSync(file) && statSync(file).isFile()
      ? file
      : path.join(root, 'index.html');
  const ext = path.extname(target);
  res.writeHead(200, {
    'Content-Type': TYPES[ext] ?? 'application/octet-stream',
    'Cache-Control': target.includes(`${path.sep}assets${path.sep}`)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });
  createReadStream(target).pipe(res);
});

server.listen(settings.port, settings.host, () => {
  console.log(
    `Electron shop on ${settings.appUrl} · Norbix ${norbixReady() ? settings.projectId : 'NOT connected (PROJECT_ID / API_KEY)'} · payments: ${settings.payments}${settings.demo ? ' (demo mode)' : ''}`,
  );
});
const stop = async () => {
  await vite?.close();
  server.close(() => process.exit(0));
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
