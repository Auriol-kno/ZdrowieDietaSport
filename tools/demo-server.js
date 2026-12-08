'use strict';

const http = require('node:http');
const { stat, mkdtemp } = require('node:fs/promises');
const { createReadStream } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const demo = require('../api/demo');
const { staticFile } = require('./demo-static');
const headers = require('../vercel.json').headers[0].headers;
const types = { '.js': 'application/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.gz': 'application/gzip' };

function serve({ release = false } = {}) {
  const bundle = release ? path.join(__dirname, '..', '.vitaup-web') : undefined;
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (!release && url.pathname === '/api/demo') return demo(req, res);
    for (const { key, value } of headers) {
      // Pakiet wydania ma CSP uwzględniające wyłącznie swój skonfigurowany projekt.
      if (!release || key !== 'Content-Security-Policy') res.setHeader(key, value);
    }
    const file = staticFile(url.pathname, bundle);
    if (!file || !['HEAD', 'GET'].includes(req.method)) { res.statusCode = 404; return res.end(); }
    try {
      if (!(await stat(file)).isFile()) throw new Error('Brak pliku');
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      if (req.method === 'HEAD') return res.end();
      createReadStream(file).pipe(res);
    } catch { res.statusCode = 404; res.end(); }
  });
}

if (require.main === module) (async () => {
  const port = Number(process.env.PORT || 3000);
  const release = process.argv.includes('--release');
  if (!release) process.env.ZDS_DEMO_LOCAL_DB ||= path.join(await mkdtemp(path.join(os.tmpdir(), 'zds-demo-')), 'db.json');
  serve({ release }).listen(port, '0.0.0.0', () => console.log((release ? 'VitaUp' : 'Demo ZDS') + ' na porcie ' + port));
})().catch((e) => { console.error(e.message); process.exitCode = 1; });

module.exports = { serve };
