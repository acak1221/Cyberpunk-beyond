// Zero-dependency static server for local development and previewing builds.
//   npm run dev               -> serves site/ (no service worker, no caching)
//   npm run preview           -> builds and serves dist/ (like production)
//   node scripts/serve.mjs dist --port 8080 --host 0.0.0.0
import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const dirArg = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')) || 'site';
const base = await realpath(path.resolve(root, dirArg));
const port = Number(option('port', process.env.PORT || 5173));
const host = option('host', '127.0.0.1');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '': 'text/plain; charset=utf-8',
};

const inside = file => {
  const relative = path.relative(base, file);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
};
const server = createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
    let requestPath;
    try { requestPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { res.writeHead(400).end('Bad request'); return; }
    let file = path.join(base, requestPath);
    if (!inside(file)) { res.writeHead(403).end('Forbidden'); return; }
    let info = await stat(file).catch(() => null);
    if (info?.isDirectory()) { file = path.join(file, 'index.html'); info = await stat(file).catch(() => null); }
    // A nested link needs the same redirect as GitHub Pages. The source tree only has index.html.
    const found = info?.isFile();
    if (!found) {
      const fallback = path.join(base, '404.html');
      file = (await stat(fallback).catch(() => null))?.isFile() ? fallback : path.join(base, 'index.html');
    }
    const target = await realpath(file);
    if (!inside(target)) { res.writeHead(403).end('Forbidden'); return; }
    const body = req.method === 'HEAD' ? undefined : await readFile(target);
    res.writeHead(found ? 200 : 404, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
  } catch {
    res.writeHead(500).end('Could not load the requested file');
  }
});
server.listen(port, host, () => console.log(`Night City // RED: http://${host === '0.0.0.0' ? 'localhost' : host}:${server.address().port}/  (serving ${path.relative(root, base) || '.'}/)`));
