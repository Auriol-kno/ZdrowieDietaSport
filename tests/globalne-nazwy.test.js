// Wszystkie pliki dzielą jedną przestrzeń nazw. Druga funkcja o tej samej nazwie po cichu
// zastępuje pierwszą: tak zniknęła treść ekranu „Więcej” (TestFlight 1238 i 1239).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const seen=new Map(),twice=[];
for(const [,file] of html.matchAll(/<script src="([^"]+\.js)"/g)){
  if(file.startsWith('vendor/')||!fs.existsSync(path.join(root,file)))continue;
  for(const m of fs.readFileSync(path.join(root,file),'utf8').matchAll(/^(?:async )?function (\w+)|^(?:const|let) (\w+)\s*=/gm)){
    const name=m[1]||m[2];
    if(seen.has(name))twice.push(`${name}: ${seen.get(name)} i ${file}`);else seen.set(name,file);
  }
}
assert.ok(seen.size>500);
assert.deepEqual(twice,[]);
console.log('Nazwy globalne: bez powtórzeń — OK');
