'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'docs/VITAUP_PRIVACY.md'), 'utf8');
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function inline(text) {
  return escape(text)
    .replace(/\[([^\]]+)\]\((mailto:[^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
const body = source.trim().split(/\n\s*\n/).map((part) => {
  const heading = part.match(/^(#{1,2}) (.+)$/);
  if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
  return `<p>${inline(part.replace(/\n/g, ' '))}</p>`;
}).join('\n');
const html = `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="color-scheme" content="dark light"><title>Polityka prywatności — VitaUp</title>
<style>*,*::before,*::after{box-sizing:border-box}body{margin:0;background:#111917;color:#f5f8f2;font:16px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:760px;margin:auto;padding:20px 22px 80px}nav{padding:10px 0 25px}a{color:#c7e887}nav a{display:inline-flex;min-height:44px;align-items:center;text-decoration:none}h1{font-size:clamp(2rem,7vw,3rem);line-height:1.15;letter-spacing:-.03em}h2{font-size:1.24rem;line-height:1.3;margin:38px 0 12px;color:#d7f0ab}p{margin:0 0 16px}strong{color:#fff}@media(prefers-color-scheme:light){body{background:#f8f7f5;color:#263337}h2{color:#287778}a{color:#14696d}strong{color:#182d30}}</style></head>
<body><main><nav><a href="index.html" aria-label="Wróć do VitaUp">← Wróć do VitaUp</a></nav>${body}<nav><a href="index.html">← Wróć do VitaUp</a></nav></main></body></html>
`;
fs.writeFileSync(path.join(root, 'privacy.html'), html);
