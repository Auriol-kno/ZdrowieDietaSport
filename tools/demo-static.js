'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const rootAssets = new Set([
  'index.html', 'privacy.html', 'manifest.webmanifest', 'styles.css', 'sw.js', 'config.js', 'i18n.js', 'vitaup-data.js', 'vitaup-pairing.js', 'sen-wiedza.js', 'plynnosc.js', 'trening.js', 'motiva.js', 'rozwoj.js', 'kierunek.js', 'vitaup.js', 'sync.js', 'recipes.js', 'kuchnia.js',
  'stats.js', 'report.js', 'reward.js', 'backup.js', 'czat.js', 'notatki-ocr.js', 'lekarz.js', 'ocr.js',
  'tanita.js', 'pomiary.js', 'prosby.js', 'demo.js', 'app.js',
]);
const folders = new Set(['icons', 'data', 'vendor']);
function staticFile(urlPath, dir = root) {
  const name = urlPath === '/' ? 'index.html' : urlPath.slice(1);
  if (!/^[\w./-]+$/.test(name) || name.split('/').includes('..')) return null;
  if (!rootAssets.has(name) && !folders.has(name.split('/')[0])) return null;
  return path.join(dir, name);
}
function copyAssets(output, exclude = new Set()) {
  fs.mkdirSync(output, { recursive: true });
  for (const name of [...rootAssets, ...folders]) {
    if (!exclude.has(name)) fs.cpSync(path.join(root, name), path.join(output, name), {
      recursive: true,
      filter: (source) => !path.basename(source).startsWith('.'),
    });
  }
}
if (require.main === module) copyAssets(path.join(root, '.zds-public'));
module.exports = { staticFile, copyAssets };
