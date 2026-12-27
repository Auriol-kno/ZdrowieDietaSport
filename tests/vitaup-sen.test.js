'use strict';
// Mój sen (20.12): biblioteka ciekawostek, przykładowy hipnogram, ćwiczenia, poranek i zgodność starych wpisów snu.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const W=require('../sen-wiedza.js');

// Treść: 6 tematów × 6 pytań, dwie warstwy, źródło i grupa przy każdej odpowiedzi.
assert.equal(W.TOPICS.length,6);
assert.equal(W.FACTS.length,36,'co najmniej 36 ciekawostek');
for(const [t] of W.TOPICS)assert.equal(W.FACTS.filter(f=>f.t===t).length,6,'po sześć w temacie '+t);
assert.equal(new Set(W.FACTS.map(f=>f.id)).size,36,'identyfikatory są unikalne');
assert.equal(new Set(W.FACTS.map(f=>f.q)).size,36,'pytania się nie powtarzają');
for(const f of W.FACTS){
  const n=(f.short.match(/[.!?](\s|$)/g)||[]).length;
  assert.ok(n>=2&&n<=3,`„W skrócie” ma 2–3 zdania: ${f.id} (${n})`);
  assert.ok(f.more.length>f.short.length,'rozwinięcie jest dłuższe: '+f.id);
  assert.ok(f.src.length>=1&&f.src.every(s=>s&&s.n),'źródło przy odpowiedzi: '+f.id);
  assert.ok(['dzieci','dorośli','obie grupy'].includes(f.who),'grupa badań: '+f.id);
}
assert.ok(W.CALM.length>=4,'co najmniej cztery ćwiczenia');
for(const ex of W.CALM){
  const sec=ex.steps.reduce((a,[s])=>a+s,0);
  assert.equal(sec,ex.min*60,'czas ćwiczenia zgadza się z opisem: '+ex.id);
  assert.doesNotMatch(JSON.stringify(ex),/szybciej zaśniesz|zaśniesz szybciej|punkt|monet/i,'bez obietnic i nagród: '+ex.id);
}
assert.ok(['1','2','3','R','W'].every(k=>W.STAGES[k]),'opis każdej fazy');

const store=new Map();
const sandbox={console,Date,Set,Map,Math,Number,Array,Object,String,Intl,JSON,
  localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  window:{scrollTo(){},scrollY:0,ZDS_CONFIG:{VITAUP_FAMILY_WRITE:false}},navigator:{onLine:false},
  document:{getElementById(){return null;},querySelectorAll(){return [];},querySelector(){return null;}},
  MEALS:[['sniadanie','Śniadanie','7:00']],WATER_GOAL:8,GLASS_ML:250,
  state:{days:{},plan:{},profiles:[{id:'kid',role:'dziecko',name:'Franek'},{id:'mama',role:'dorosły',name:'Mama'}],current:'kid'},
  tab:'dzis',parent:false,journalDate:null,addOpen:null,editOpen:null,
  tr:x=>x,esc:x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]),appLocale:()=>'pl-PL',
  dayKey:()=>'2026-12-20',journalKey:()=>'2026-12-20',pName:p=>p.name,
  cur:()=>sandbox.state.profiles.find(p=>p.id===sandbox.state.current),
  ZdsRecipes:{dayAfter:(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toLocaleDateString('sv-SE');}},
  render(){},setInterval:()=>0,clearInterval:()=>{},gearBtn:()=>'',syncBtn:()=>'',
  iHtml:(parts,...vals)=>parts.reduce((a,p,i)=>a+p+(i<vals.length?vals[i]:''),''),
  iMessage:(parts,...vals)=>parts.reduce((a,p,i)=>a+p+(i<vals.length?vals[i]:''),''),
};
sandbox.globalThis=sandbox;sandbox.VuSenWiedza=W;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','reward.js'),'utf8'),sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','plynnosc.js'),'utf8'),sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','trening.js'),'utf8'),sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','motiva.js'),'utf8'),sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','rozwoj.js'),'utf8'),sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','kierunek.js'),'utf8'),sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','vitaup.js'),'utf8'),sandbox);
const run=x=>vm.runInContext(x,sandbox);
run('vitaup.connected=true;vitaup.local=true;');

// Starszy format wpisów snu (sprzed 20.12) czyta się bez zmian i nie ginie po zapisie poranka.
store.set('vitaup.sleep.v1',JSON.stringify({kid:{bed:'21:00',wake:'07:00',log:{'2026-12-18':{bed:'21:15',wake:'06:45'},'2026-12-19':{bed:'21:30',wake:'07:00'}}}}));
let page=run('vuSleepPage()');
assert.match(page,/Ciekawostki o śnie/,'banner biblioteki na ekranie „Mój sen”');
assert.match(page,/Wycisz się/,'wejście do ćwiczeń');
assert.match(page,/Przykładowy przebieg nocy/,'karta „Podróż przez noc”');
assert.match(page,/nie pokazuje Twoich faz/,'uczciwa informacja o danych z dziennika');
assert.match(page,/Poranek/);assert.match(page,/Wieczór/);
run('vuSenClick("sen-wake",{dataset:{d:"1"}});vuSenClick("sen-wake",{dataset:{d:"1"}});vuSenClick("sen-help",{dataset:{k:"czytanie"}});vuSenClick("sen-morning-save",{dataset:{}})');
let saved=JSON.parse(store.get('vitaup.sleep.v1')).kid;
assert.deepEqual(saved.morning['2026-12-20'],{w:2,h:['czytanie']},'poranek zapisany');
assert.deepEqual(saved.log['2026-12-18'],{bed:'21:15',wake:'06:45'},'stary wpis snu zachowany');
assert.equal(saved.bed,'21:00','plan snu zachowany');
// Zapis nocy po aktualizacji nie kasuje poranków.
run('vuSleepClick("sleep-save",{dataset:{}})');
saved=JSON.parse(store.get('vitaup.sleep.v1')).kid;
assert.ok(saved.morning['2026-12-20']&&saved.log['2026-12-20'],'sen i poranek obok siebie');

// Izolacja profili: poranek dziecka nie pojawia się u dorosłego.
run('state.current="mama";vu.senMorning=null;');
assert.doesNotMatch(run('vuSenMorningCard()'),/aria-pressed="true"/,'profil dorosłego ma własny, pusty poranek');
assert.equal(JSON.parse(store.get('vitaup.sleep.v1')).mama,undefined,'nic nie zapisano na profilu dorosłego');
run('state.current="kid";vu.senMorning=null;');

// Biblioteka: lista od razu, wyszukiwanie bez polskich znaków, tematy.
let lib=run('vuSenFactsPage()');
assert.equal((lib.match(/class="vu-sen-item"/g)||[]).length,36);
assert.match(lib,/36 pytań/);
run('vu.senQ="wolnofalowy"');lib=run('vuSenFactsPage()');
assert.equal((lib.match(/class="vu-sen-item"[^>]*data-hay="[^"]*"\s*>/g)||[]).length,1,'wyszukiwanie znajduje „sen wolnofalowy”');
run('vu.senQ="zolw-nie-istnieje"');assert.match(run('vuSenFactsPage()'),/Brak pytań/);
run('vu.senQ="";vu.senTopic="lab"');assert.match(run('vuSenFactsPage()'),/6 pytań/);
run('vu.senTopic="";vu.senOpen=new Set(["fazy-rem"]);vu.senMore=new Set(["fazy-rem"])');
lib=run('vuSenFactsPage()');
assert.match(lib,/id="vu-sen-a-fazy-rem">/,'otwarta odpowiedź pozostaje rozwinięta po powrocie');
assert.match(lib,/Aserinsky/,'źródło przy odpowiedzi');

// Podróż przez noc: początek nocy ma więcej N3, koniec więcej REM.
const early=run('vuSenNightStats("early")'),late=run('vuSenNightStats("late")');
assert.ok(early['3']>late['3']&&late.R>early.R,'przykładowa noc pokazuje różnicę');
run('vu.senStage="R";vu.senHalf="late"');assert.match(run('vuSenNightCard()'),/szybkie ruchy oczu \(EOG\)/i);
run('vuSenClick("sen-anim",{dataset:{}})');assert.equal(store.get('vitaup.sen.anim'),'off');assert.doesNotMatch(run('vuSenNightCard()'),/vu-hyp vu-anim/,'animację można wyłączyć');

// Ćwiczenie: Zacznij, Pauza, Zakończ; dźwięk domyślnie wyłączony; bez punktów.
run('vuSenClick("sen-calm",{dataset:{id:"oddech"}})');
let calm=run('vuSenCalmPage()');
assert.match(calm,/Zacznij/);assert.match(calm,/Zakończ/);assert.match(calm,/Sygnał na koniec: wyłączony/);
run('vuSenClick("sen-calm-start",{dataset:{}})');assert.match(run('vuSenCalmPage()'),/Pauza/);
run('vu.calm.since-=5000;vuSenClick("sen-calm-pause",{dataset:{}})');assert.match(run('vuSenCalmPage()'),/Wznów/);
const coins=JSON.stringify(sandbox.state.days);
run('vuSenClick("sen-calm-end",{dataset:{}})');
assert.equal(run('vu.calm'),null);assert.equal(JSON.stringify(sandbox.state.days),coins,'ćwiczenie nie zmienia dziennika ani monet');

// Panel rodzica: liczba wpisów, bez wniosków z jednej nocy.
let card=run('vuSenParentCard()');
assert.match(card,/Franek/);assert.match(card,/wpisy snu 3/);assert.match(card,/poranne odpowiedzi 1/);assert.match(card,/nie ocena przyczyn/);
store.set('vitaup.sleep.v1',JSON.stringify({kid:{log:{'2026-12-20':{bed:'21:00',wake:'07:00'}}}}));
assert.match(run('vuSenParentCard()'),/za mało wpisów/,'pojedyncza noc nie daje wniosków');
console.log('vitaup-sen: ok');
