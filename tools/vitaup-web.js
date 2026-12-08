'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const { copyAssets } = require('./demo-static');

function readLegacyConfig() {
  const source = fs.readFileSync(0, 'utf8');
  return {
    url: source.match(/\bSUPABASE_URL:\s*['"]([^'"]+)['"]/)?.[1],
    key: source.match(/\bSUPABASE_ANON_KEY:\s*['"]([^'"]+)['"]/)?.[1],
  };
}

function publicConfig(url, key) {
  if (!url && !key) return {};
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url || '') || !key) {
    throw new Error('Podaj adres HTTPS projektu Supabase i klucz publiczny.');
  }
  if (!/^sb_publishable_[\w-]+$/.test(key)) {
    const jwt = /^[\w-]+\.[\w-]+\.[\w-]+$/.test(key) && key.split('.')[1];
    let payload;
    try { payload = jwt && JSON.parse(Buffer.from(jwt, 'base64url').toString('utf8')); }
    catch (e) { /* odrzuć nierozpoznany klucz */ }
    if (payload?.role !== 'anon') throw new Error('Wymagany jest publiczny klucz anon albo publishable.');
  }
  return { SUPABASE_URL: new URL(url).origin, SUPABASE_ANON_KEY: key };
}

function assemble(existing) {
  const input = existing ? readLegacyConfig() : {
    url: process.env.VITAUP_SUPABASE_URL, key: process.env.VITAUP_SUPABASE_PUBLIC_KEY,
  };
  if (existing && (!input.url || !input.key)) throw new Error('Nie znaleziono publicznej konfiguracji ZDS.');
  const config = publicConfig(input.url, input.key);
  const out = path.join(root, '.vitaup-web');
  // Katalog generowany przez skrypt, pozbawiony starych zasobów poprzedniego pakietu.
  fs.rmSync(out, { recursive: true, force: true });
  copyAssets(out, new Set(['demo.js']));
  fs.rmSync(path.join(out, 'vendor', 'qrcode-1.4.4.js'), { force: true });
  const sdk = path.dirname(require.resolve('@supabase/supabase-js/package.json'));
  fs.copyFileSync(path.join(sdk, 'dist/umd/supabase.js'), path.join(out, 'vendor/supabase-umd.js'));
  fs.copyFileSync(path.join(sdk, 'LICENSE'), path.join(out, 'vendor/supabase-LICENSE.txt'));
  fs.writeFileSync(path.join(out, 'config.js'), 'window.ZDS_CONFIG = ' + JSON.stringify({ VITAUP: true, ...config }) + ';\n');
  const index = path.join(out, 'index.html');
  let html = fs.readFileSync(index, 'utf8');
  html = html.replace(/^<script src="(?:demo.js|vendor\/qrcode-1.4.4.js)"><\/script>\n/gm, '');
  const origin = config.SUPABASE_URL ? " " + config.SUPABASE_URL : '';
  const csp = `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'${origin}; object-src 'none'; base-uri 'self'; form-action 'self'`;
  html = html.replace('<head>', '<head>\n<meta http-equiv="Content-Security-Policy" content="' + csp + '">');
  fs.writeFileSync(index, html);
  const worker = path.join(out, 'sw.js');
  const script = fs.readFileSync(worker, 'utf8').replace("'demo.js', ", "").replace("'vendor/qrcode-1.4.4.js', ", "");
  fs.writeFileSync(worker, script.replace("'sync.js',", "'sync.js', 'vendor/supabase-umd.js',"));
  console.log(config.SUPABASE_URL ? 'VitaUp: złożono pakiet z odczytem bazy ZDS.' : 'VitaUp: złożono pakiet bez połączenia z bazą.');
}

if (require.main === module) {
  try { assemble(process.argv.includes('--existing-zds')); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = { publicConfig };
