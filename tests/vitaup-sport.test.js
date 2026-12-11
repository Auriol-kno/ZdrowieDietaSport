'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','vitaup.js'),'utf8');
const deviceStore=new Map();
const sandbox={console,Date,Set,Map,Math,Number,Array,Object,String,Intl,FormData,URL,
  localStorage:{getItem:k=>deviceStore.get(k)||null,setItem:(k,v)=>deviceStore.set(k,v)},
  window:{scrollTo(){},ZDS_CONFIG:{VITAUP_FAMILY_WRITE:false}},navigator:{onLine:false},
  document:{getElementById(){return null;}},
  MEALS:[['sniadanie','Śniadanie','7:00'],['obiad','Obiad','13:00']],
  WATER_GOAL:8,GLASS_ML:250,
  state:{days:{},plan:{},profiles:[{id:'demo-child',role:'dziecko'}]},
  tab:'dzis',parent:false,journalDate:null,addOpen:null,editOpen:null,
  tr:x=>x,esc:x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]),appLocale:()=> 'pl-PL',
  dayKey:()=> '2026-12-09',journalKey:()=> '2026-12-09',
  cur:()=>sandbox.state.profiles[0],
  day:(date='2026-12-09',profile='demo-child')=>sandbox.state.days[date+'|'+profile]??={meals:{},water:0},
  meal:(d,k)=>d.meals[k]??={done:false,items:[]},
  render(){},openJournalDate(){},gearBtn:()=>'',syncBtn:()=>'',nextMealCard:()=>'',photosOf:m=>m.photos||[],
  iHtml:(parts,...vals)=>parts.reduce((acc,part,i)=>acc+part+(i<vals.length?vals[i]:''),''),
};
vm.createContext(sandbox);vm.runInContext(src,sandbox);
const run=x=>vm.runInContext(x,sandbox);
assert.equal(run('vitaupEmpty().theme'),'sport');
assert.equal(run('vuValidTime("23:59")'),true);
assert.equal(run('vuValidTime("24:00")'),false);
run('vitaup.connected=true;vitaup.demo=false;vitaupSportClick({dataset:{vu:"water",delta:"1"}})');
assert.equal(sandbox.day().water,0,'konto ZDS nie może zapisywać');
run('vitaup.demo=true;vitaupSportClick({dataset:{vu:"water",delta:"1"}})');
assert.equal(sandbox.day().water,1);
run('vitaupSportClick({dataset:{vu:"water",delta:"-1"}});vitaupSportClick({dataset:{vu:"water",delta:"-1"}})');
assert.equal(sandbox.day().water,0);
run('vitaupSportClick({dataset:{vu:"filter",filter:"water"}})');
assert.equal(run('vu.sport'),'Pływanie');
run('vitaupSportClick({dataset:{vu:"sport",name:"Rower"}})');
assert.equal(run('vu.duration'),45);
assert.equal(run('vuCount({meals:{obiad:{done:false,items:[{kid:true,prop:false}]}}})'),0,'wpis bez potwierdzenia nie liczy się do celu');
assert.equal(run('vuCount({meals:{obiad:{done:false,items:[{kid:true,prop:true}]}}})'),0);
run('vitaupSportClick({dataset:{vu:"toggle-meal",key:"obiad"}})');
assert.equal(sandbox.day().meals.obiad.done,true,'kółko potwierdza posiłek');
assert.equal(run('vuCount(day())'),1);
run('vitaupSportClick({dataset:{vu:"toggle-meal",key:"obiad"}})');
assert.equal(sandbox.day().meals.obiad.done,false,'kółko cofa potwierdzenie');
run('day().meals.obiad.items.push({name:"Zupa",kid:true});vitaupSportClick({dataset:{vu:"toggle-meal",key:"obiad"}});vitaupSportClick({dataset:{vu:"toggle-meal",key:"obiad"}})');
assert.equal(sandbox.day().meals.obiad.items[0].name,'Zupa','cofnięcie potwierdzenia nie usuwa szczegółów');
assert.match(run('vuFood()'),/data-vu="toggle-meal"/);
assert.match(run('vuFood()'),/Edytuj szczegóły/);
assert.match(run('vuHome()'),/NAWODNIENIE[\s\S]*POSIŁKI/,'woda poprzedza posiłki');
assert.match(run('vuMove()'),/vu-duration-number/,'czas można podać dokładnie');
assert.match(run('vuHome()'),/Twój dzień/);
assert.match(run('vuFood()'),/Moje posiłki/);
assert.match(run('vuHydro()'),/Dodaj szklankę/);
run('vitaup.demo=false');
assert.doesNotMatch(run('vuFood()'),/data-vu="meal"/);
assert.doesNotMatch(run('vuHydro()'),/data-vu="water"/);
assert.doesNotMatch(run('vuMove()'),/data-vu-form=/);
run('vitaup.demo=true;parent=true;vitaupSportClick({dataset:{vu:"water",delta:"1"}})');
assert.equal(sandbox.day().water,0,'panel rodzica nie korzysta z mutacji demo nastolatka');

run('parent=false;vu.nav="<button data-tab=dzis>Dziś</button>";vu.formToken=4;vitaupSportReset()');
assert.equal(run('vu.formToken'),5,'wylogowanie unieważnia asynchroniczny zapis zdjęcia');
assert.equal(run('vu.nav'),'<button data-tab=dzis>Dziś</button>','wylogowanie zachowuje oryginalną nawigację');
const fakeNav={dataset:{vuNav:'1'},innerHTML:'Sport Energy'};
sandbox.fakeNav=fakeNav;
run('vitaupSportRestoreNav(fakeNav)');
assert.equal(fakeNav.innerHTML,'<button data-tab=dzis>Dziś</button>');
assert.equal(fakeNav.dataset.vuNav,undefined);

run('parent=false;vitaup.demo=false;vitaup.local=true;vitaupSportClick({dataset:{vu:"water",delta:"1"}})');
assert.equal(sandbox.day().water,1,'tryb lokalny pozwala na zapis');
run('vitaup.local=false;vitaupSportClick({dataset:{vu:"water",delta:"1"}})');
assert.equal(sandbox.day().water,1,'tryb rodzinny pozostaje tylko do odczytu');
run('state.meId="demo-child";state.fam={id:"family",role:"dziecko"};state.familyVersions={};state.familyBase={plan:{}};state.dayVersions={"2026-12-09|demo-child":"2026-12-09T12:34:56.123456+00:00"};window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=true');
run('vitaupSportClick({dataset:{vu:"water",delta:"1"}})');
assert.equal(sandbox.day().water,2,'zapis rodzinny trafia najpierw do widoku lokalnego');
assert.equal(JSON.parse(deviceStore.get('vitaup.pending.demo-child'))['2026-12-09|demo-child'].data.water,2,'kolejka offline zachowuje zmianę pod identyfikatorem istniejącego profilu');
assert.equal(JSON.parse(deviceStore.get('vitaup.pending.demo-child'))['2026-12-09|demo-child'].expected,'2026-12-09T12:34:56.123456+00:00','zachowuje pełną precyzję wersji bazy');
run('state.plan={"2026-12-09|obiad":[{name:"Zupa"}]};vuPersistFamily("plan",{familyVersions:{},familyBase:{plan:{}}})');
assert.equal(JSON.parse(deviceStore.get('vitaup.family.pending.demo-child')).plan.data['2026-12-09|obiad'][0].name,'Zupa');
// Motywacja: seria, wyzwanie i poziom liczone z dziennika, bez zapisu w stanie.
sandbox.ZdsRecipes={dayAfter:(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}};
sandbox.dayCheck=(pid,iso)=>{const d=sandbox.state.days[iso+'|'+pid]||{water:0};const ok=(d.water||0)>=8;return {good:ok,steps:[{ok,label:'2 l wody',miss:'1 l wody'}]};};
sandbox.rw=()=>({perDay:1});
run('window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=false;vitaup.local=true;state.days={"2026-12-07|demo-child":{meals:{},water:8},"2026-12-08|demo-child":{meals:{},water:8},"2026-12-09|demo-child":{meals:{},water:3}}');
const motivationBefore=JSON.stringify(sandbox.state);
assert.equal(run('vuStreak()'),2,'seria liczy się od wczoraj, gdy dziś nie ma jeszcze monety');
assert.equal(run('vuChallenge().n'),2,'wyzwanie liczy dni pełnej wody w bieżącym tygodniu');
assert.equal(run('vuLevel().p'),30,'punkty: 5 za pełną wodę i 10 za monetę dnia');
assert.match(run('vuHome()'),/vu-hero-coin[\s\S]*Jeszcze 1 krok do monety[\s\S]*NAWODNIENIE[\s\S]*POSIŁKI/,'moneta dnia jest na górze ekranu Dziś');
assert.match(run('vuHome()'),/WYZWANIE TYGODNIA[\s\S]*2\/5/);
assert.match(run('vuHome()'),/2 dni z rzędu/);
assert.match(run('vuClub()'),/POZIOM 1[\s\S]*Wyzwania/);
assert.match(run('vuProgress()'),/TWÓJ TYDZIEŃ[\s\S]*2\/7/);
assert.equal(JSON.stringify(sandbox.state),motivationBefore,'liczniki motywacji niczego nie zapisują');
// Usuwanie konta w aplikacji (App Store 5.1.1(v)).
run('vitaup.local=false;vitaup.connected=true;vitaup.demo=false;vitaup.deviceKey=null;vitaup.confirmDelete=false');
assert.match(run('vuDeleteAccountCard()'),/data-action="vitaup-ask-delete"/,'ustawienia konta mają przycisk usunięcia');
assert.doesNotMatch(run('vuDeleteAccountCard()'),/vitaup-delete-account/,'bez potwierdzenia nie pokazujemy przycisku kasującego');
run('vitaupAction("vitaup-ask-delete")');
assert.equal(run('vitaup.confirmDelete'),true);
assert.match(run('vuDeleteAccountCard()'),/data-action="vitaup-delete-account"/,'po pytaniu pojawia się potwierdzenie');
run('vitaupAction("vitaup-cancel-delete")');
assert.equal(run('vitaup.confirmDelete'),false,'Anuluj cofa potwierdzenie');
run('vitaup.deviceKey="k"');
assert.equal(run('vuDeleteAccountCard()'),'','telefon dziecka ma odłączenie, nie usuwanie konta rodzica');
run('vitaup.deviceKey=null;vitaup.demo=true');
assert.equal(run('vuDeleteAccountCard()'),'','demo nie ma konta do usunięcia');
run('vitaup.demo=false');
assert(run('vitaupAllowsAction("vitaup-delete-account")'),'akcja usunięcia konta jest dozwolona');
// Czat jest poza wydaniem 1.0: bez niego kategoria wiekowa to 4+, a nie 13+.
assert.equal(run('vitaupAllowsAction("chat-open")'),false,'czat jest wyłączony w VitaUp');
run('vitaup.local=true;vitaup.connected=true');
assert.doesNotMatch(run('vuHeader("Dziś","test")'),/chat/i,'nagłówek nie pokazuje wejścia do czatu');
console.log('VitaUp Sport Energy: izolacja zapisu, dziennik, aktywności, woda i render — OK');
