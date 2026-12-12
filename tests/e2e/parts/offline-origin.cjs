// A disposable loopback origin. WebKit on Windows can reject requests before the service
// worker sees them when setOffline(true) is used. Stop the server instead; no HTTP cache.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const types = {
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'
};

module.exports = async function offlineOrigin(out, transform) {
  const read = file => fs.readFileSync(path.join(out, file));
  const sw = read('sw.js').toString();
  const precache = JSON.parse(sw.match(/const PRECACHE = (\[.*\]);/)[1]);
  const pdf = JSON.parse(sw.match(/const PDFJS = (\{.*\});/)[1]);
  const paths = ['sw.js', 'index.html', ...Object.keys(pdf.files), ...precache.filter(u => u !== './').map(u => u.split('?')[0])];
  const files = new Map(paths.map(file => [file, read(file)]));
  const prefix = '/red/';
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const file = url.pathname.slice(prefix.length) || 'index.html';
    if (!url.pathname.startsWith(prefix) || !files.has(file)) return res.writeHead(404).end();
    const body = transform ? transform(file, url, files.get(file)) : files.get(file);
    if (body == null) return res.writeHead(503).end();
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}${prefix}`;
  let closed;
  function stop() {
    return closed ||= new Promise(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }
  return { base, stop };
};
