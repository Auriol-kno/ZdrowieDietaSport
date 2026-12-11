'use strict';
// Statyczne strony VitaUp (prywatność, wsparcie) z tych samych plików Markdown co w repo.
const fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..'), out=path.join(root,'strony');
const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const inline=t=>esc(t)
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g,(m,txt,href)=>{
    const h=href.startsWith('mailto:')?href:href.replace('VITAUP_PRIVACY.md','prywatnosc.html').replace('WSPARCIE.md','wsparcie.html');
    return `<a href="${h}">${txt}</a>`;})
  .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
  .replace(/`([^`]+)`/g,'<code>$1</code>');
const body=src=>src.trim().split(/\n\s*\n/).map(part=>{
  const h=part.match(/^(#{1,3}) (.+)$/);
  if(h) return `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
  if(/^[-*] /.test(part)) return '<ul>'+part.split('\n').map(li=>`<li>${inline(li.replace(/^[-*] /,''))}</li>`).join('')+'</ul>';
  return `<p>${inline(part.replace(/\n/g,' '))}</p>`;
}).join('\n');
const CSS=`*,*::before,*::after{box-sizing:border-box}body{margin:0;background:#111917;color:#f5f8f2;font:16px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:760px;margin:auto;padding:20px 22px 80px}nav{padding:10px 0 25px}a{color:#c7e887}nav a{display:inline-flex;min-height:44px;align-items:center;text-decoration:none}h1{font-size:clamp(2rem,7vw,3rem);line-height:1.15;letter-spacing:-.03em}h2{font-size:1.24rem;line-height:1.3;margin:38px 0 12px;color:#d7f0ab}h3{font-size:1.05rem;margin:26px 0 8px}p,li{margin:0 0 12px}ul{padding-left:20px}strong{color:#fff}code{font-size:.92em;background:#1d2a26;padding:2px 5px;border-radius:5px}.lead{font-size:1.1rem;color:#cfe0cd}.links{display:flex;flex-wrap:wrap;gap:12px;margin:26px 0}.links a{display:inline-flex;min-height:48px;align-items:center;padding:0 18px;border-radius:24px;background:#d1fc59;color:#0c0e12;font-weight:700;text-decoration:none}.links a.ghost{background:transparent;border:1px solid #39463f;color:#f5f8f2}footer{margin-top:50px;color:#9bb09b;font-size:.9rem}@media(prefers-color-scheme:light){body{background:#f8f7f5;color:#263337}h2{color:#287778}a{color:#14696d}strong{color:#182d30}code{background:#e8ece9}.links a.ghost{border-color:#cdd6d2;color:#263337}.lead{color:#49595c}footer{color:#67777a}}`;
const page=(title,content)=>`<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="color-scheme" content="dark light"><title>${esc(title)}</title>
<link rel="stylesheet" href="/s.css"></head>
<body><main>${content}<footer>VitaUp · Tomasz Kmiecik · <a href="mailto:psykotyimyszy@gmail.com">psykotyimyszy@gmail.com</a></footer></main></body></html>
`;
const back='<nav><a href="/">← VitaUp</a></nav>';
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'s.css'),CSS+'\n');
fs.writeFileSync(path.join(out,'prywatnosc.html'),page('Polityka prywatności — VitaUp',back+body(fs.readFileSync(path.join(root,'docs/VITAUP_PRIVACY.md'),'utf8'))+back));
fs.writeFileSync(path.join(out,'wsparcie.html'),page('Wsparcie — VitaUp',back+body(fs.readFileSync(path.join(root,'docs/WSPARCIE.md'),'utf8'))+back));
fs.writeFileSync(path.join(out,'index.html'),page('VitaUp',`<h1>VitaUp</h1>
<p class="lead">Dziennik codziennych nawyków: posiłki, woda i ruch. Działa bez konta, a dane zostają na telefonie. Konto rodzinne jest opcjonalne.</p>
<div class="links"><a href="/wsparcie.html">Wsparcie</a><a class="ghost" href="/prywatnosc.html">Polityka prywatności</a></div>
<h2>Co robi aplikacja</h2>
<ul><li>Pierścień dnia: posiłki, woda i ruch w jednym miejscu.</li><li>Moneta dnia, seria dni i wyzwanie tygodnia.</li><li>Poziomy i odznaki w Vita Club.</li><li>Podsumowanie tygodnia i kalendarz z uzupełnianiem dni wstecz.</li><li>Opcjonalne konto rodzinne z podglądem dla rodzica.</li></ul>
<h2>Kontakt</h2>
<p>Pytania i zgłoszenia: <a href="mailto:psykotyimyszy@gmail.com">psykotyimyszy@gmail.com</a>.</p>
<p>VitaUp wspiera codzienne nawyki. Nie stawia diagnoz i nie zastępuje porady lekarza ani dietetyka.</p>`));
console.log('Strony:', fs.readdirSync(out).join(', '));
