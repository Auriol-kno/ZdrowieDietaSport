'use strict';
// MOTIVA i Trening (26.12): treść, programy, ochrona przed podwójnym zapisem, kopia, plan, seria i powiadomienia.
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const store=new Map();let full=false,NOW='2026-12-30T05:00:00';
class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(NOW);}static now(){return new Date(NOW).getTime();}}
const sandbox={console,Date:FakeDate,Set,Map,Math,Number,Array,Object,String,Intl,JSON,Promise,isNaN,
  localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>{if(full)throw new Error('quota');store.set(k,v);},removeItem:k=>store.delete(k)},
  window:{scrollTo(){},scrollY:0,ZDS_CONFIG:{VITAUP_FAMILY_WRITE:true}},navigator:{onLine:false},
  document:{getElementById(){return null;},querySelectorAll(){return [];},querySelector(){return null;}},
  MEALS:[['sniadanie','Śniadanie','7:00']],WATER_GOAL:8,GLASS_ML:250,
  state:{days:{},dayVersions:{},plan:{},fam:{role:'rodzic',id:'f'},meId:'tata',profiles:[{id:'kid',role:'dziecko',name:'Alex'},{id:'tata',role:'rodzic',name:'Tata'}],current:'tata'},
  tab:'dzis',parent:true,journalDate:null,addOpen:null,editOpen:null,
  tr:x=>x,esc:x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]),appLocale:()=>'pl-PL',
  dayKey:()=>NOW.slice(0,10),journalKey:()=>sandbox.journalDate||NOW.slice(0,10),pName:p=>p.name,uid:()=>Math.random().toString(36).slice(2,9),
  cur:()=>sandbox.state.profiles.find(p=>p.id===sandbox.state.current),
  kidOf:()=>sandbox.state.profiles[0],photosOf:()=>[],
  day:(iso=NOW.slice(0,10),p='tata')=>sandbox.state.days[iso+'|'+p]||=({meals:{},water:0}),
  ZdsRecipes:{dayAfter:(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return d.toLocaleDateString('sv-SE');}},
  render(){},setInterval:()=>0,clearInterval:()=>{},gearBtn:()=>'',syncBtn:()=>'',nextMealInfo:()=>({next:{k:'x',n:'Obiad',at:810},left:80,pct:50}),fmtLeft:m=>m+' min',nextMealCard:()=>'',
  iHtml:(p,...v)=>p.reduce((a,x,i)=>a+x+(i<v.length?v[i]:''),''),iMessage:(p,...v)=>p.reduce((a,x,i)=>a+x+(i<v.length?v[i]:''),''),
};
sandbox.globalThis=sandbox;vm.createContext(sandbox);
for(const f of ['reward.js','plynnosc.js','trening.js','motiva.js','rozwoj.js','kierunek.js','vitaup.js'])vm.runInContext(read(f),sandbox);
const run=x=>vm.runInContext(x,sandbox),J=x=>JSON.parse(run(`JSON.stringify(${x})`));
run('vitaup.connected=true;vuFlushPending=async()=>{};');
sandbox.raw=JSON.parse(read('data/motiva.json'));run('vuMotDb=vuMotBuild(raw)');

/* ---- MOTIVA: treść 1:1 ---- */
const cards=J("vuMotDb.cards").map(({pl,variant,...x})=>x);
assert.equal(cards.length,1000);assert.equal(new Set(cards.map(c=>c.text)).size,1000);assert.equal(new Set(cards.map(c=>c.id)).size,1000);
for(const c of sandbox.raw.categories){const g=cards.filter(x=>x.categoryId===c.id);assert.equal(g.length,50);g.forEach((x,i)=>assert.equal(x.position,i+1));}
assert.deepEqual(['soft','meaning','action'].map(k=>new Set(cards.map(c=>c[k])).size),[339,201,201]);
assert.equal(sandbox.raw.programs.reduce((a,p)=>a+p.cardIds.length,0),116);
assert.equal(crypto.createHash('sha256').update(JSON.stringify(cards)).digest('hex'),SHA(),'pola kart zgodne z MOTIVA 1.0');
assert.deepEqual(J('VU_MOT_GROUPS').flatMap(x=>x[1]).sort(),sandbox.raw.categories.map(c=>c.id).sort(),'każda kategoria raz w bibliotece');
/* wyszukiwanie */
assert.equal(run('vuMotFind("Wdzięczność").length>=50'),true);assert.equal(run('vuMotFind("mogę").length>80'),true);assert.equal(run('vuMotFind("xyzq").length'),0);
/* dostęp: tylko własny profil dorosłego */
assert.equal(run('vuMotOk()'),true);
run('state.current="kid"');assert.equal(run('vuMotOk()'),false);assert.equal(run('vuTrEntry()+vuMotEntry()'),'');run('state.current="tata"');
run('vitaup.deviceKey="x"');assert.equal(run('vuOwn()'),false);run('vitaup.deviceKey=null');
/* program: jeden wpis i jedno zaliczenie mimo podwójnego dotknięcia, zmiana karty odłącza program */
const click=(a,d={})=>{sandbox.t={dataset:{vu:a,...d}};run('vitaupSportClick(t)');};
click('mot-prog',{id:'plan-1'});assert.equal(run('vuMotUi.card'),'motiva-08-01');
click('mot-refl');run('vuMotUi.drafts["motiva-08-01"]=" krok "');click('mot-finish');click('mot-finish');
let m=J('vuMotData()');assert.equal(m.hist.length,1);assert.equal(m.hist[0].note,'krok');assert.equal(m.plans['plan-1'],1);
click('mot-prog',{id:'plan-1'});assert.equal(run('vuMotUi.card'),'motiva-08-02');click('mot-next');assert.equal(run('vuMotUi.prog'),null);
click('mot-refl');click('mot-finish');assert.equal(J('vuMotData()').plans['plan-1'],1,'bez programu nie zalicza kroku');
/* pomijanie, serce i ocena niezależne */
click('mot-cat',{id:'cat-01'});click('mot-fav');click('mot-like');m=J('vuMotData()');assert.ok(m.favs.includes('motiva-01-01')&&m.ratings['motiva-01-01']===1);
click('mot-skip');assert.equal(run('vuMotUi.card'),'motiva-01-02');click('mot-prev');assert.equal(run('vuMotUi.card'),'motiva-01-50','pominięta nie wraca przy przewijaniu');
for(let i=0;i<50;i++)click('mot-skip');assert.match(run('vuMotPage()'),/Pokaż je ponownie/);click('mot-unskip');assert.doesNotMatch(run('vuMotPage()'),/Pokaż je ponownie/);
/* brak miejsca: szkic zostaje */
click('mot-refl');const card=run('vuMotUi.card');run(`vuMotUi.drafts["${card}"]="ważne"`);full=true;click('mot-finish');full=false;
assert.equal(run(`vuMotUi.drafts["${card}"]`),'ważne');assert.match(run('vuMotUi.msg'),/Brak miejsca/);
/* kopia z MOTIVA 1.0: dokłada, niczego nie nadpisuje, drugi import nie dubluje */
sandbox.copy={version:1,favs:[cards[5].text,'Moja własna'],hist:[{q:'Stary wpis',note:'n',date:'15.12.2026'}],ratings:{[cards[0].text]:1,'Nieznany':1},plans:{'Siła mentalna':4,'Inny':2},theme:'zen'};
sandbox.JSON=JSON;run('var dd=vuMotData();var r1=vuMotMerge(dd,copy);vuMotSave(dd);var r2=vuMotMerge(vuMotData(),copy)');
assert.deepEqual(J('r1'),{favs:2,hist:1});assert.deepEqual(J('r2'),{favs:0,hist:0});
m=J('vuMotData()');assert.equal(m.plans['plan-5'],4);assert.equal(m.plans['plan-1'],1);assert.equal(m.hist.at(-1).date,'15.12.2026');
const ex=J('vuMotExportData()');assert.equal(ex.version,1);assert.ok(ex.favs.includes('Moja własna')&&ex.ratings['Nieznany']===1&&ex.plans['Inny']===2&&ex.plans['Siła mentalna']===4);
sandbox.ex=ex;run('var d3=vuMotData();var r3=vuMotMerge(d3,ex)');assert.deepEqual(J('r3'),{favs:0,hist:0},'własna kopia nie dubluje wpisów');
assert.throws(()=>run('vuMotMerge(vuMotData(),{version:2})'));

/* ---- TRENING ---- */
// 30.12.2026 to środa. Plan: pn, śr, pt 6:00 i czwartek 18:30.
click('tr-new');run('Object.assign(vuTr.form,{days:[0,2,4],time:"06:00",kind:"Siłownia",min:60})');click('tr-save');
click('tr-new');run('Object.assign(vuTr.form,{days:[3],time:"18:30",kind:"Trenażer",min:45})');click('tr-save');
click('tr-new');run('Object.assign(vuTr.form,{days:[2],time:"06:00"})');click('tr-save');assert.match(run('vuTr.msg'),/masz już trening/);run('vuTr.form=null');
assert.equal(J('vuTrData().plan').length,2);
let n=J('vuTrNext()');assert.equal(n.iso+n.time,'2026-12-3006:00');
/* powiadomienia: wieczorem przed poranną, pół godziny przed każdą, bez dzieci i bez przeszłości */
let al=J('vuPlanAlerts()');const at=a=>`${a.year}-${a.month}-${a.day} ${a.hour}:${String(a.minute).padStart(2,'0')}`;
assert.ok(al.some(a=>at(a)==='2026-12-30 5:45'));assert.ok(al.some(a=>at(a)==='2026-12-31 18:15'));assert.ok(al.some(a=>at(a)==='2026-12-31 20:30'));
assert.ok(!al.some(a=>at(a)==='2026-12-29 20:30'));assert.ok(al.length<=50);
click('tr-sw',{k:'water'});run('vuRemSave({...vuRem(),motiva:"21:00"})');al=J('vuPlanAlerts()');assert.ok(al.length<=50&&al.some(a=>a.id.startsWith('water.'))&&al.some(a=>a.id.startsWith('motiva.')));
run('day().water=6');assert.ok(!J('vuPlanAlerts()').some(a=>a.id.startsWith('water.2026-12-30')),'wypita woda kasuje dzisiejsze przypomnienia');
/* sesja na żywo zapisuje zwykłą aktywność, raz */
click('tr-start',{key:n.key});assert.ok(J('vuTrData().live').run);assert.ok(J('vuPlanAlerts()').some(a=>a.id==='live.half'));
click('tr-end');assert.match(run('vuTr.msg'),/od 5 minut/);
NOW='2026-12-30T05:58:00';click('tr-end');click('tr-end');
assert.deepEqual(J('day().activities').map(a=>[a.name,a.min]),[['Siłownia',58]]);assert.equal(run('vuTrSeries().n'),1);assert.equal(run('vuTrData().live'),null);
/* następnego dnia: opuszczona jedna nie kończy serii, dwie kończą */
const act=(iso,name,min)=>run(`(day("${iso}").activities||=[]).push({name:"${name}",min:${min}})`);
NOW='2027-01-01T05:00:00';assert.deepEqual([J('vuTrSeries()').n,J('vuTrSeries()').miss],[1,1]);
assert.match(run('vuTrLine(vuTrNext(),vuTrSeries())'),new RegExp(J('VU_TR_SAY.back').map(x=>x.replace(/[.?]/g,'\\$&')).join('|')));
act('2027-01-01','Rower',40);assert.deepEqual([J('vuTrSeries()').n,J('vuTrSeries()').miss],[2,0],'inny ruch też zalicza sesję');
NOW='2027-01-07T05:00:00';assert.equal(J('vuTrSeries()').n,0,'dwie opuszczone z rzędu kończą serię');assert.equal(J('vuTrSeries()').best,2);
/* przełożenie */
n=J('vuTrNext()');assert.equal(n.iso+n.kind,'2027-01-07Trenażer');click('tr-to',{key:n.key,to:'next'});
const fri=J('vuTrSessions("2027-01-07","2027-01-08")');assert.deepEqual(fri.map(x=>x.iso+x.kind),['2027-01-08Siłownia','2027-01-08Trenażer']);
/* zmiana planu zostawia historię */
NOW='2027-01-08T07:30:00';act('2027-01-08','Siłownia',60);const s0=J('vuTrSeries()').total,slot=J('vuTrData().plan').find(s=>s.kind==='Siłownia').id;
click('tr-edit',{id:slot});run('vuTr.form.time="18:00"');click('tr-save');assert.equal(J('vuTrSeries()').total,s0,'historia bez zmian');
/* cel startowy */
run('var g=vuTrData();g.goal={name:"Półmaraton",date:"2027-03-28"};vuTrSave(g)');let r=J('vuTrRace()');assert.equal(r.days,79);assert.ok(r.left>30);assert.equal(r.say,J('VU_TR_SAY.race.far'));
NOW='2027-03-20T08:00:00';assert.equal(J('vuTrRace()').say,J('VU_TR_SAY.race.taper'));NOW='2027-03-28T08:00:00';assert.equal(J('vuTrRace()').say,J('VU_TR_SAY.race.day'));
/* ---- ROZWÓJ: 9 tygodni ---- */
{
  const keepN=NOW,keepD=JSON.stringify(sandbox.state.days);NOW='2026-12-28T07:10:00';sandbox.state.days={};
  const click=(x,set={})=>run(`vuKiClick(${JSON.stringify(x)},${JSON.stringify({dataset:set})})`),add=(iso,n)=>run(`ZdsRecipes.dayAfter("${iso}",${n})`);
  run('state.current="tata"');
  const before=run('vuHygiene(vuDayData(dayKey()),dayKey()).score');assert.match(run('vuKiHome()'),/Jak się dziś czujesz/);assert.equal(J('vuKiRing(dayKey())').on,false,'bez kierunku wynik dnia bez zmian');
  run('vuGo("grow-set")');run('vuKiSetPage()');click('ki-dir',{i:'1'});assert.match(run('vuKiSetPage()'),/trzech oddechach/);click('ki-dir',{i:'0'});click('ki-start');
  let d=J('vuKiData()');assert.equal(d.cur.dir,'Konsekwencja');assert.equal(d.cur.start,'2026-12-28');assert.equal(J('vuRem()').grow,true);assert.equal(before,0);
  const al=J('vuPlanAlerts(new Date("2026-12-28T06:00:00"))').filter(x=>x.id.startsWith('grow.'));assert.ok(al.some(x=>x.id==='grow.am.2026-12-28')&&al.some(x=>x.id==='grow.pm.2026-12-28'));assert.doesNotMatch(JSON.stringify(al),/buty|Konsekwencja/,'treść planu nie trafia na ekran blokady');
  /* jedno okno: samopoczucie → potrzeba → krok → wieczór → jak teraz */
  const page=()=>run('vuKiDayPage()'),ring=()=>J('vuKiRing(dayKey())').n;run('vuGo("grow")');
  click('ki-take');click('ki-res',{i:'0'});assert.equal(ring(),0,'bez samopoczucia nie ma kroku');
  assert.match(page(),/Jak się dziś czujesz/);click('ki-mood',{i:'9'});assert.equal(ring(),0);click('ki-mood',{i:'2'});assert.equal(ring(),1);assert.match(page(),/najbardziej potrzebujesz/);
  click('ki-back');assert.equal(ring(),0);click('ki-mood',{i:'2'});click('ki-need',{i:'2'});
  assert.match(page(),/stawiam buty przy drzwiach/,'przy zmęczeniu mniejszy krok z kierunku');assert.match(page(),/Dlatego krok jest mały/);click('ki-other');assert.doesNotMatch(page(),/stawiam buty/);
  click('ki-take');assert.equal(ring(),2);assert.ok(J('VU_KI_NEED')[2][5].includes(J('vuKiData()').days['2026-12-28'].step));click('ki-back');assert.equal(ring(),2,'wzięty krok zostaje');
  click('ki-res',{i:'2'});assert.equal(J('vuKiData()').days['2026-12-28'].res,0);assert.equal(ring(),3,'szczere „nie dziś” też zamyka krąg');assert.match(page(),/w porównaniu z rankiem/);
  click('ki-after',{i:'2'});assert.equal(J('vuKiData()').days['2026-12-28'].after,-1);assert.equal(run('vuKiSmall(vuKiData(),"2026-12-29",{m:0})'),true,'po gorszym dniu krok jest mniejszy');
  run('vuKi.drafts.note="<b>korek</b>"');click('ki-done');assert.equal(run('vuHygiene(vuDayData(dayKey()),dayKey()).score'),15);assert.match(run('vuKiHome()'),/Krąg zamknięty/);
  assert.equal(run('vuHygiene(vuDayData("2026-12-27"),"2026-12-27").parts.grow'),undefined,'dni sprzed startu bez zmian');
  /* tydzień: 2 udane z 6, więc podpowiedź mniejszego kroku; decyzja zapisuje się raz */
  d=J('vuKiData()');[2,2,0,1,0].forEach((res,i)=>{d.days[add('2026-12-28',i+1)]={read:true,took:true,res};});store.set('vitaup.kier.v1.tata',JSON.stringify(d));
  NOW='2027-01-03T19:00:00';assert.equal(run('vuKiWeekDue(vuKiData())'),'2026-12-28');run('vuGo("grow-week")');let w=run('vuKiWeekPage()');assert.match(w,/2 z 6/);assert.match(w,/stawiam buty przy drzwiach/);assert.match(w,/&lt;b&gt;korek/);click('ki-week');
  d=J('vuKiData()');assert.equal(d.cur.then,'stawiam buty przy drzwiach');assert.equal(run('vuKiWeekDue(vuKiData())'),null);
  /* list i koniec 9 tygodni */
  run('vuGo("grow");vuKi.drafts.letter="Robię to dla zdrowia."');click('ki-letter');assert.doesNotMatch(run('vuKiRoadPage()'),/dla zdrowia/,'list zamknięty do końca');
  NOW='2027-02-28T12:00:00';assert.match(run('vuKiHome()'),/tydzień 9 z 9/);NOW='2027-03-01T08:00:00';assert.match(run('vuKiHome()'),/9 tygodni za Tobą/);assert.match(run('vuKiRoadPage()'),/dla zdrowia/);
  click('ki-again');d=J('vuKiData()');assert.equal(d.cur.start,'2027-03-01');assert.equal(d.past.length,1);assert.equal(d.past[0].ok,2);assert.equal(d.past[0].letter,'Robię to dla zdrowia.');assert.match(run('vuKiRoadPage()'),/Twój list<\/summary><p>Robię to dla zdrowia/);
  run('state.current="kid"');assert.equal(run('vuKiHome()'),'');assert.equal(run('vuKiRing(dayKey())'),null);assert.doesNotMatch(run('vuDayRings(day())'),/Rozwój/);run('state.current="tata"');
  assert.doesNotMatch(JSON.stringify([J('VU_KI_DIRS'),J('VU_KI_NEED'),J('VU_KI_RES')]),/(łeś|łaś)[ .,!?"]|wstyd|leniw|kalori|schudn/i);
  /* bez kierunku: wnioski dopiero po trzech dniach, propozycja z odpowiedzi, wsparcie po trzech ciężkich dniach */
  NOW='2027-04-10T09:00:00';const mk=l=>{const days={};l.forEach((x,k)=>{days[add('2027-04-10',-k)]={took:true,res:2,step:'x',...x};});store.set('vitaup.kier.v1.tata',JSON.stringify({v:1,since:add('2027-04-10',-l.length+1),days}));};
  mk([{m:1,n:1,after:1},{m:1,n:1,after:0}]);assert.equal(J('vuKiServe(vuKiData())').best,null);assert.match(run('vuKiRoadPage()'),/jeszcze kilku dni/);
  mk([{m:1,n:1,after:1},{m:3,n:1,after:1},{m:1,n:1,after:0},{m:1,n:2,after:0},{m:0,n:1,after:1}]);const sv=run('vuKiRoadPage()');assert.match(sv,/lepiej w 3 z 4/);assert.match(sv,/Propozycja kierunku[\s\S]*<strong>Spokój/);click('ki-fit',{i:'1'});assert.match(run('vuKiSetPage()'),/trzech oddechach/);
  assert.equal(run('vuKiHeavy(vuKiData())'),false);mk([{m:4,n:0},{m:4,n:0},{m:4,n:0}]);assert.equal(run('vuKiHeavy(vuKiData())'),true);run('vuGo("grow")');assert.match(run('vuKiDayPage()'),/nie musisz dźwigać/i);
  run('{const q=vuRem();q.grow=false;vuRemSave(q);}');assert.equal(J('vuPlanAlerts(new Date("2027-04-10T09:00:00"))').filter(x=>/grow/.test(x.id)).length,0,'przypomnienia tylko po włączeniu');
  run('localStorage.removeItem(VU_KI_KEY+"tata");const q=vuRem();q.grow=false;vuRemSave(q);vuKiReset();vuGo("home")');sandbox.state.days=JSON.parse(keepD);NOW=keepN;
}
/* ---- POZIOMY ---- */
{
  const keep=JSON.stringify(sandbox.state.days),t=NOW;NOW='2029-06-10T20:00:00';
  const add=(iso,n)=>run(`ZdsRecipes.dayAfter("${iso}",${n})`);
  // weeks: lista [dni ruchu, minut dziennie] od poniedziałku 2027-01-04
  const fill=weeks=>{sandbox.state.days={};weeks.forEach(([n,m],w)=>{for(let i=0;i<n;i++)sandbox.state.days[add('2027-01-04',w*7+i)+'|tata']={meals:{},water:0,activities:[{name:'Rower',min:m}]};});NOW=add('2027-01-04',weeks.length*7-1)+'T20:00:00';return J('vuLv()');};
  const rep=(n,x)=>Array.from({length:n},()=>x);
  assert.equal(J('VU_LV').at(-1)[1],104,'najwyższy poziom to dwa lata');
  sandbox.state.days={};assert.equal(J('vuLv()').lv,0);
  assert.equal(fill([[1,30]]).lv,1);assert.equal(fill(rep(3,[2,30])).lv,2);assert.equal(fill(rep(6,[3,40])).lv,3);assert.equal(fill(rep(10,[3,50])).lv,4);
  assert.equal(fill(rep(6,[3,9])).lv,0,'krócej niż 10 minut to nie dzień ruchu');
  assert.equal(fill(rep(9,[3,50])).lv,3);assert.equal(J('vuLv()').run.n,9);
  assert.equal(fill([...rep(5,[3,50]),[0,0],...rep(5,[3,50])]).lv,4,'jeden słabszy tydzień nie kasuje licznika');
  const two=fill([...rep(8,[3,50]),[0,0],[0,0],...rep(2,[3,50])]);assert.equal(two.lv,3);assert.equal(two.run.n,2,'dwa słabsze z rzędu zerują licznik do następnego poziomu');
  assert.equal(fill([...rep(10,[3,50]),...rep(6,[0,0])]).lv,4,'zdobytego poziomu się nie traci');
  assert.equal(fill(rep(103,[4,50])).lv,9);assert.equal(fill(rep(104,[4,50])).lv,10);assert.match(run('vuClub()'),/Dwa lata w rytmie/);assert.equal((run('vuClub()').match(/<i class="f/g)||[]).length>=104,true);
  fill(rep(7,[3,50]));const pg=run('vuClub()');assert.match(pg,/Do poziomu Forma/);assert.match(pg,/7 z 10/);assert.doesNotMatch(pg,/monet| zł/i,'bez monet u dorosłego');
  assert.equal(run('vuRewardsOn()'),false);assert.match(run('vuHome()'),/Dobre słowo/);assert.doesNotMatch(run('vuHome()'),/MONETA/);
  run('state.current="kid"');assert.doesNotMatch(run('vuHome()'),/Dobre słowo|vu-lvpill/);run('state.current="tata"');
  /* tarcza: własna aktywność zostaje na kole, dorosły bez W-F, dziecko bez siłowni */
  run('vuActRemember("Squash",50);vuActRemember("Rower",50)');let l=J('vuActList()').map(x=>x[0]);assert.equal(l[0],'Squash');assert.equal(l.filter(x=>x==='Rower').length,1);assert.ok(!l.includes('W-F w szkole')&&l.includes('Trenażer'));
  run('state.current="kid"');l=J('vuActList()').map(x=>x[0]);assert.ok(l.includes('W-F w szkole')&&!l.includes('Siłownia')&&!l.includes('Squash'));
  for(let i=0;i<4;i++){run(`vu.lazy={i:${i},n:0}`);const h=run('vuLazyPage()');assert.doesNotMatch(h,/tr-free|pracy|torby/,'dziecko ma własne zdania');}run('state.current="tata"');
  assert.doesNotMatch(JSON.stringify([J('VU_WORD'),J('VU_LAZY_OWN'),J('VU_LAZY_KID')]),/(łeś|łaś)[ .,!?]|wstyd|leniw|kalori|schudn/i);
  sandbox.state.days=JSON.parse(keep);NOW=t;
}
/* teksty: bez form „-łeś/-łaś” i bez zawstydzania */
assert.doesNotMatch(JSON.stringify(J('VU_TR_SAY')),/(łeś|łaś)[ .,!?]|zawiod|wstyd|leniw/i);
for(const [k] of J('VU_TR_KINDS')){const c=J(`vuTrCues({kind:"${k}",min:45,iso:"2027-01-01"})`);assert.equal(c.length,6);assert.equal(new Set(c.map(x=>x[2])).size,6,'bez powtórek: '+k);}
/* strony się rysują, dziennik dziecka nietknięty */
assert.match(run('vuTrPage()'),/w serii/);for(const k of ['today','library','studio','mine']){run(`vuMotUi.tab="${k}"`);assert.match(run('vuMotPage()'),/MOTIVA/);}
assert.ok(!Object.keys(sandbox.state.days).some(k=>k.endsWith('|kid')));
console.log('vitaup-motiva-trening: ok');
function SHA(){return '056de8526a8b5f1406da5dee6539a701ca4f104d01cedb7b74ba70e23b983a8f';}

/* ---- 28.12: wpis razem z dzieckiem, usuwanie własnej aktywności ---- */
(async()=>{
  const form=(kind,data)=>{sandbox.FormData=class{get(k){const v=data[k];return Array.isArray(v)?v[0]??null:v??null;}getAll(k){return [].concat(data[k]??[]);}};
    return {dataset:{vuForm:kind},querySelector:q=>/alert/.test(q)?{set textContent(v){if(v)throw new Error(v);}}:null,querySelectorAll:()=>[]};};
  const today=run('dayKey()'),kid=()=>sandbox.state.days[today+'|kid'],own=()=>sandbox.state.days[today+'|tata'];
  run('state.current="tata";tab="dzis";parent=true;vu.edit=null;vitaup.demo=false;vitaup.local=false;vitaup.deviceKey=null');
  sandbox.state.days[today+'|kid']={meals:{obiad:{items:[{name:'Zupa',kid:true}],done:false}},water:3,activities:[{name:'Rower',min:20}]};
  assert.match(run('vuTogether()'),/name="with" value="kid"/);
  run('vu.dishes=null;vu.meal="obiad"');
  sandbox.meal=(d,k)=>d.meals[k]||=({items:[]});
  sandbox.MEALS.push(['obiad','Obiad','13:00']);
  const q0=()=>J('vuQueue()');
  run('vu.sport="Spacer";vu.duration=30');
  await sandbox.vitaupSportSubmit(form('activity',{name:'Spacer',minutes:'30',time:'10:00',with:['kid','obcy']}));
  assert.equal(kid().activities.length,2,'ruch dopisany dziecku, poprzedni wpis został');assert.equal(kid().activities[1].name,'Spacer');assert.equal(kid().water,3);
  assert.ok(q0()[today+'|kid']&&q0()[today+'|tata'],'oba dni czekają na synchronizację');assert.equal(q0()[today+'|kid'].base.activities.length,1);
  assert.ok(!sandbox.state.days[today+'|obcy'],'tylko dzieci z rodziny');
  await sandbox.vitaupSportSubmit(form('meal',{meal:'obiad',dish:['Zupa','Ryba'],time:'13:10',with:['kid']}));
  assert.equal(kid().meals.obiad.items.filter(x=>x.name==='Zupa').length,1,'bez podwójnych dań');assert.ok(kid().meals.obiad.done);assert.ok(own().meals.obiad.done);
  const n=kid().activities.length;await sandbox.vitaupSportSubmit(form('activity',{name:'Bieg',minutes:'20',time:'11:00'}));assert.equal(kid().activities.length,n,'bez zaznaczenia nic nie trafia do dziecka');
  run('state.current="kid"');assert.equal(run('vuTogether()'),'');run('state.current="tata"');
  run('vuActRemember("Orbitrk",30);vu.sport="Orbitrk";vu.ownAct=false;vu.edit=null');assert.match(run('vuMove()'),/data-vu="act-del"/);
  run('vuActClick("act-del",{dataset:{}})');assert.ok(!J('vuActList()').some(x=>x[0]==='Orbitrk'));run("vu.notice=\"\"");assert.doesNotMatch(run("vuMove()"),/Orbitrk/);
})().catch(e=>{console.error(e);process.exit(1);});

/* ---- 28.12 (2): kolory ślimaka i tygodnie ---- */
run('state.current="tata";vu.edit=null');
assert.match(run('vuWeek()'),/vu-week-go"[^>]*data-date="\d{4}-/);assert.match(run('vuWeek()'),/vu-week-go next" disabled/,'nie wchodzimy w przyszły tydzień');
run('vu.page="colors";vu.ring="food";vuRingClick("ring-color",{dataset:{color:"#F0605D"}})');assert.equal(J('vuRingColors()').food,'#F0605D');
run('state.current="kid"');assert.deepEqual(J('vuRingColors()'),{},'kolory osobno dla profilu');run('state.current="tata"');
run('vuRingClick("ring-color",{dataset:{color:"red;}"}})');assert.equal(J('vuRingColors()').food,'#F0605D');
run('vuRingClick("ring-default",{dataset:{}})');assert.deepEqual(J('vuRingColors()'),{});
assert.equal(run('vuRingInk("#112233")'),'#FFFFFF');assert.equal(run('vuRingInk("#C8F04F")'),'#0F1D24');

/* ---- 28.12 (3): dotknięcie ślimaka tylko wybiera, otwiera przycisk ---- */
run('state.current="tata";vu.arc=null');assert.doesNotMatch(run('vuHome()'),/vu-arc-open/);
run('vu.arc="water"');assert.match(run('vuHome()'),/vu-arc-open" data-vu="page" data-page="water"/);run('vu.arc=null');
// 29.12: tor pod palcem liczony z miejsca dotknięcia, wybrany rośnie, a całość zajmuje tyle samo miejsca.
assert.equal(run('Math.round(vuArcAt(4,100,60))'),1);assert.equal(run('Math.round(vuArcAt(5,214,132))'),4);assert.equal(run('vuArcAt(4,214,186)'),null);assert.equal(run('vuArcAt(4,10,370)'),null);
assert.ok(run('(()=>{const s=vuArcSizes(5,2);return s[2].w>s[1].w&&s[1].w>s[0].w&&s.every((x,i)=>!i||s[i-1].r-s[i-1].w/2>=x.r+x.w/2);})()'),'tory nie nachodzą na siebie');
// Kolor aplikacji: bez konta zaczyna od limonki i zmienia cały ekran, dziecko w rodzinie go nie ma.
run('var keepTint=[vitaup.local,state.current,tab];vitaup.local=true;tab="dzis";localStorage.removeItem(vuAccentKey())');
assert.equal(run('vuAccent()+"|"+vuTintNow()'),'lime|');run('vitaupSportClick({dataset:{vu:"accent",color:"blue"}})');assert.equal(run('vuTintNow()'),'blue');
run('tab="profile"');assert.equal(run('vuTintNow()'),'blue','także w ustawieniach');run('localStorage.removeItem(vuAccentKey());[vitaup.local,state.current,tab]=keepTint');
assert.equal(run('vuTints().length'),3);
// Pasek następnego posiłku: na każdym koncie nad ślimakiem, nie tylko na dole ekranu.
run('var keepMeal=[parent,state.current]');for(const who of ['kid','tata']){run(`state.current="${who}";parent=${who==="tata"}`);const h=run('vuHome()');assert.ok(h.indexOf('class="vu-next')>0&&h.indexOf('class="vu-next')<h.indexOf('class="vu-rings"'),who+': pasek nad ślimakiem');}
run('[parent,state.current]=keepMeal');
assert.match(run('vuSoundSettings()'),/data-section="sounds"[\s\S]*data-section="ringcolors"/);

/* ---- 28.12 (4): jednorazowa aktywność z wybranego dnia ---- */
{
  const keepN=NOW,keepT=store.get('vitaup.train.v1.tata');NOW='2026-12-28T10:00:00';store.set('vitaup.train.v1.tata',JSON.stringify({v:1,plan:[{id:'a',kind:'Siłownia',days:[0,2,4],time:'06:00',min:60,from:'2026-12-21'}]}));
  run('state.current="tata";vuTrReset();vu.page="train"');const c=(a,set={})=>run(`vuTrClick(${JSON.stringify(a)},${JSON.stringify({dataset:set})})`);
  assert.match(run('vuTrPage()'),/data-vu="tr-day"/);c('tr-day',{iso:'2026-12-29'});assert.match(run('vuTrPage()'),/Dodaj do tego dnia/);
  c('tr-f',{k:'kind',v:'Rower'});c('tr-f',{k:'min',v:'45'});c('tr-save');
  let l=J('vuTrSessions("2026-12-29","2027-01-12")');assert.equal(l.filter(x=>x.once).length,1,'tylko ten jeden dzień');assert.equal(l[0].kind,'Rower');assert.equal(l[0].min,45);
  assert.equal(J('vuTrData()').plan.filter(x=>!x.to).length,1,'stały plan bez zmian');assert.ok(J('vuPlanAlerts(new Date("2026-12-28T10:00:00"))').some(x=>/Rower/.test(x.title)));
  c('tr-day',{iso:'2026-12-29'});c('tr-day',{iso:'2026-12-30'});assert.doesNotMatch(run('vuTrPage()'),/Dodaj do tego dnia/,'zajęty dzień najpierw pokazuje listę');c('tr-once');c('tr-save');assert.equal(J('vuTrSessions("2026-12-30","2026-12-30")').length,2);
  c('tr-wk',{n:'1'});assert.match(run('vuTrPage()'),/data-iso="2027-01-04"/);for(let i=0;i<9;i++)c('tr-wk',{n:'1'});assert.equal(run('vuTr.wk'),4);
NOW='2026-12-31T20:00:00';const dd=sandbox.state.days;sandbox.state.days={};assert.equal(J('vuTrSeries()').miss,5,'opuszczona dodatkowa aktywność nie psuje serii');sandbox.state.days=dd;
  if(keepT)store.set('vitaup.train.v1.tata',keepT);else store.delete('vitaup.train.v1.tata');run('vuTrReset()');NOW=keepN;
}
/* ---- 28.12 (5): angielski ---- */
{
  const E=JSON.parse(read('data/motiva.en.json')),P=JSON.parse(read('data/motiva.json')),pl=/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
  assert.equal(E.cards.length,P.cards.length);assert.equal(E.strings.length,P.strings.length);assert.doesNotMatch(JSON.stringify(E),pl);
  sandbox.EN=E;run('globalThis.enDb=vuMotBuild(vuMotEn(raw,EN))');assert.equal(run('enDb.byText.get(raw.cards[0][1]).id'),'motiva-01-01','polskie zapisy pasują do angielskiej wersji');
  const I=require('../i18n.js');globalThis.fetch=async()=>({ok:true,json:async()=>JSON.parse(read('data/en.json'))});globalThis.document={documentElement:{}};
  I.set('en').then(()=>{
    for(const [a,b] of [['Jeśli wrócę z pracy, to od razu zakładam buty.','When I get home from work, I put my shoes on right away.'],['Pn, Śr, Pt o 6:00','Mon, Wed, Fri at 6:00'],['Siłownia w środę, za 2 dni, o 6:00.','Gym on Wednesday, in 2 days, at 6:00.'],['Za: rower 30 min, 5 szklanek wody, 1 posiłek','For: cycling 30 min, 5 glasses of water, 1 meal'],['6 tygodni, 3 dni ruchu i 90 min w tygodniu','6 weeks, 3 active days and 90 min a week'],['Dziś 6:00 · nadal możesz','Today 6:00 · still possible']])assert.equal(I.t(a),b);
    assert.equal(I.say('Tylko dziesięć minut. Zaczynamy. Spokojnie, we własnym tempie.'),'Just ten minutes. Here we go. Easy, at your own pace.');
    const all=[J('VU_TR_SAY'),J('VU_KI_DIRS'),J('VU_KI_MOOD'),J('VU_KI_NEED'),J('VU_KI_AFTER'),J('VU_KI_RES'),J('VU_LAZY_OWN'),J('VU_LAZY_KID'),J('VU_WORD'),J('VU_LV')],miss=[];
    (function go(x){if(Array.isArray(x)||x&&typeof x==='object')return Object.values(x).forEach(go);if(typeof x!=='string'||/^(cat-|data-)/.test(x))return;const k=x.replace('*','');if(I.t(k)===k&&!['Start','Judo'].includes(k))miss.push(k);})(all);assert.deepEqual(miss,[]);
  }).catch(e=>{console.error(e);process.exit(1);});
}
