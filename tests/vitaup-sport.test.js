'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=['plynnosc.js','trening.js','motiva.js','rozwoj.js','kierunek.js','vitaup.js'].map(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')).join('\n');
const deviceStore=new Map();
const sandbox={console,Date,Set,Map,Math,Number,Array,Object,String,Intl,FormData,URL,
  localStorage:{getItem:k=>deviceStore.get(k)||null,setItem:(k,v)=>deviceStore.set(k,v),removeItem:k=>deviceStore.delete(k)},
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
  render(){},openJournalDate(){},setInterval:()=>0,clearInterval:()=>{},gearBtn:()=>'',syncBtn:()=>'',nextMealInfo:()=>({next:{k:'x',n:'Obiad',at:810},left:80,pct:50}),fmtLeft:m=>m+' min',nextMealCard:()=>'',photosOf:m=>m.photos||[],
  iHtml:(parts,...vals)=>parts.reduce((acc,part,i)=>acc+part+(i<vals.length?vals[i]:''),''),
};
sandbox.ZdsRecipes={dayAfter:(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','reward.js'),'utf8'),sandbox);vm.runInContext(src,sandbox);
const run=x=>vm.runInContext(x,sandbox);
assert.equal(run('vitaupEmpty().theme'),'blush','jasny motyw jest domyślny');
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
assert.match(run('vuFood()'),/Edytuj/);
assert.match(run('vuHome()'),/POSIŁKI[\s\S]*RUCH[\s\S]*WODA[\s\S]*SEN/,'pierścienie od zewnątrz: posiłki, ruch, woda, sen');
assert.match(run('vuMove()'),/vu-duration-number/,'czas można podać dokładnie');
assert.match(run('vuHome()'),/Twój dzień/);
assert.match(run('vuFood()'),/Posiłki/);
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
sandbox.dayCheck=(pid,iso)=>{const d=sandbox.state.days[iso+'|'+pid]||{water:0};const ok=(d.water||0)>=8;return {good:ok,steps:[{ok,label:'2 l wody',miss:'1 l wody'}]};};
const RW={perDay:1,bonus:5,paid:0,start:'2026-12-07',manual:{}};sandbox.rw=()=>RW;
run('window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=false;vitaup.local=true;state.days={"2026-12-07|demo-child":{meals:{},water:8},"2026-12-08|demo-child":{meals:{},water:8},"2026-12-09|demo-child":{meals:{},water:3}}');
const motivationBefore=JSON.stringify(sandbox.state);
assert.equal(run('vuStreak()'),2,'seria liczy się od wczoraj, gdy dziś nie ma jeszcze monety');
assert.equal(run('vuChallenge().n'),2,'wyzwanie liczy dni pełnej wody w bieżącym tygodniu');
assert.equal(run('vuLevel().p'),30,'punkty: 5 za pełną wodę i 10 za monetę dnia');
assert.match(run('vuHome()'),/vu-rings[\s\S]*vu-hero-coin[\s\S]*Jeszcze 1 krok do monety/,'moneta dnia jest tuż pod pierścieniami');
assert.match(run('vuHeader("Dziś","x")'),/data-vu="home"[\s\S]*vu-wallet[\s\S]*2 zł[\s\S]*data-action="cal-peek"/,'logo, skarbonka i kalendarz w nagłówku');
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
// Soft Pro 12.12: pierścienie prowadzą do sekcji, sen i licznik działają tylko na urządzeniu.
assert.match(run('vuHome()'),/data-vu-arc="food"[\s\S]*data-vu-arc="move"[\s\S]*data-vu-arc="water"[\s\S]*data-vu-arc="sleep"/,'każdy pierścień prowadzi do swojej sekcji');
run('vu.page="sleep";vu.sleep=null');
assert.match(run('vuSleepPage()'),/9:30 h/,'domyślny plan 21:30–7:00');
run('vitaupSportClick({dataset:{vu:"sleep-step",k:"bed",d:"-15"}});vitaupSportClick({dataset:{vu:"sleep-save"}})');
assert.equal(JSON.parse(deviceStore.get('vitaup.sleep.v1'))['demo-child'].log['2026-12-09'].bed,'21:15','sen zapisany lokalnie');
assert.equal(run('vuHygiene(day(),"2026-12-09").parts.sleep'),1,'9:45 h w normie dla dziecka');
assert.equal(run('vuSleepLen("23:00","06:30")'),450);
run('vitaupSportClick({dataset:{vu:"tm",op:"mode",k:"licznik"}});vitaupSportClick({dataset:{vu:"tm",op:"rep+"}});vitaupSportClick({dataset:{vu:"tm",op:"rep+"}})');
assert.equal(run('vuTm.reps'),2,'licznik powtórzeń');
run('vitaupSportClick({dataset:{vu:"tm",op:"mode",k:"interwaly"}});vitaupSportClick({dataset:{vu:"tm",op:"inc",k:"work"}})');
assert.equal(run('vuTm.iv.work'),45);
assert.match(run('vuTimerPage()'),/PRACA · RUNDA 1\/8/);
// Skarbonka jak w ZDS: monety od startu, bonus za pełny tydzień, wypłacone od najstarszych (srebrne).
run('vitaup.local=true');
{
  const saved=JSON.stringify(sandbox.state.days);
  for(let d=0;d<7;d++){const iso=new Date(Date.UTC(2026,10,30+d)).toISOString().slice(0,10);sandbox.state.days[iso+'|demo-child']={meals:{},water:8};}
  RW.start='2026-11-30';RW.paid=0;sandbox.rewardLedger._c=null;
  let L=run('rewardLedger("demo-child")');
  assert.equal(L.days,9,'7 dni pełnego tygodnia + 7 i 8 grudnia');
  assert.equal(L.weeks,1,'pełny tydzień pn–nd daje bonus');
  assert.equal(L.total,14,'9 × 1 zł + 5 zł bonusu');
  RW.paid=8;sandbox.rewardLedger._c=null;L=run('rewardLedger("demo-child")');
  assert.equal(L.toPay,6);
  assert(L.paidDays.has('2026-11-30')&&L.paidDays.has('2026-12-06'),'wypłata pokrywa najstarsze monety');
  assert(!L.paidDays.has('2026-12-07'),'bonus zjada resztę wypłaty, nowsze monety są do odebrania');
  assert.match(run('vuPiggy()'),/do odebrania/);
  assert.match(run('vuPiggy()'),/Bonus za pełny tydzień/);
  RW.paid=0;RW.perDay=0;RW.bonus=0;sandbox.rewardLedger._c=null;L=run('rewardLedger("demo-child")');
  assert.equal(L.paidDays.size,0,'bez kwoty żadna moneta nie jest rozliczona');
  assert.match(run('vuPiggy()'),/9 monet/);
  RW.perDay=1;RW.bonus=5;
  sandbox.state.days=JSON.parse(saved);RW.start='2026-12-07';RW.paid=0;sandbox.rewardLedger._c=null;
}
console.log('VitaUp Soft Pro: pierścienie, sen i licznik — OK');
// Sesja: błąd sieci nie może kasować zapamiętanego logowania (13.12).
assert.equal(run('vuOffline({message:"Failed to fetch"})'),true,'błąd pobierania to brak sieci');
assert.equal(run('navigator.onLine=true;vuOffline({code:"NO_SESSION",message:"Zaloguj się"})'),false);
assert.equal(run('vuAuthFatal({code:"NO_SESSION",message:"Zaloguj się"})'),true,'prawdziwy brak sesji wylogowuje');
assert.equal(run('vuAuthFatal({code:"NO_SESSION",message:"Load failed"})'),false,'błąd sieci nie wylogowuje');
assert.equal(run('navigator.onLine=false;vuAuthFatal({code:"NO_SESSION",message:"Zaloguj się"})'),false,'telefon bez sieci nie wylogowuje');
run('navigator.onLine=true');
assert.equal(run('vuAuthFatal({code:"VITAUP_PAIR_FAILED"})'),false);
// Kapsel „dodaj posiłek” i wiele dań w jednym posiłku (13.12).
run('vitaup.local=true;vitaup.connected=true;vu.bubbleOff=null;vu.bubbleOpen=false;journalDate=null;state.mealTimes={sniadanie:"07:00",obiad:"13:00"}');
assert.equal(run('vuMealDue(13*60-10)'),'obiad','10 minut przed porą posiłku kapsel się pokazuje');
assert.equal(run('vuMealDue(13*60+10)'),'obiad','10 minut po porze posiłku jeszcze działa');
assert.equal(run('vuMealDue(13*60+11)'),null,'później znika');
assert.equal(run('vuMealDue(7*60)'),'sniadanie');
run('meal(day(),"obiad").items=[{name:"Zupa"}]');
assert.equal(run('vuMealDue(13*60)'),null,'po dodaniu wpisu kapsel nie wraca');
run('meal(day(),"obiad").items=[]');
// Render sprawdzamy na porze posiłku ustawionej na teraz, bo kapsel patrzy na zegar.
const nowHM=(()=>{const n=new Date();return String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0');})();
run(`state.mealTimes={obiad:"${nowHM}"}`);
assert.match(run('vuMealBubble()'),/vu-cap/,'najpierw zwinięty kapsel');
run('vitaupSportClick({dataset:{vu:"bubble-open"}})');
assert.match(run('vuMealBubble()'),/vu-bubble-x[\s\S]*name="dish"[\s\S]*Dodaj posiłek/,'rozwinięty kapsel ma iksik, pole i przycisk');
run('vitaupSportClick({dataset:{vu:"bubble-close"}})');
assert.equal(run('vuMealBubble()'),'','iksik zamyka kapsel do końca tego posiłku');
run('vu.bubbleOff=null;vu.dishes=null;vu.edit=null');
assert.match(run('vuDishRows()'),/name="dish"[\s\S]*Dodaj kolejne danie/,'formularz ma pole dania i przycisk kolejnego');
run('vuDishDraft().push("Kanapka")');
assert.equal(run('vuDishDraft().length'),2,'drugie danie dopisuje się do szkicu');
// Podpowiedzi rysujemy sami pod polem (iOS chowa <datalist> w pasku klawiatury).
run('state.recipes=[{id:"r9",name:"Kurczak z warzywami"}];globalThis.allRecipes=()=>state.recipes;');
assert.deepEqual(JSON.parse(run('JSON.stringify(vuSuggMatch("kur"))')),['Kurczak z warzywami'],'podpowiedź po dwóch literach');
assert.deepEqual(JSON.parse(run('JSON.stringify(vuSuggMatch("k"))')),[],'jedna litera nie podpowiada');
assert.match(run('vuDishRows()'),/data-vu-sugg="1"/,'pole dania ma własne podpowiedzi');
assert.doesNotMatch(run('vuDishRows()'),/<datalist/,'bez podpowiedzi w pasku klawiatury');
// Sygnał licznika, blokada wygaszania i budzik (13.12).
assert.equal(run('vuSound()'),'dzwonek','domyślny sygnał');
run('vitaupSportClick({dataset:{vu:"sound",v:"gong"}})');
assert.equal(run('vuSound()'),'gong','wybór sygnału zapisuje się lokalnie');
run('vitaupSportClick({dataset:{vu:"sound",v:"nieistniejacy"}})');
assert.equal(run('vuSound()'),'dzwonek','nieznany sygnał wraca do domyślnego');
assert.match(run('vuSoundCard()'),/data-vu="sound-test"/,'ustawienia mają przycisk odsłuchu');
assert.doesNotMatch(run('vuTimerPage()+vuFood()+vuMore()'),/data-page="alerts"|data-vu="sound-test"/);
assert.match(run('vuSoundSettings()'),/<details[^>]+data-section="sounds".*Dźwięki i przypomnienia[\s\S]*Sygnał licznika/);
assert.equal(run('vuAlarmAt()'),null,'budzik domyślnie wyłączony');
assert.match(run('vuAlarmCard("06:30")'),/Ustaw na[\s\S]*06:30/,'panel snu proponuje budzik na godzinę pobudki');
run('vuPrefsSave({alarm:"06:30"})');
assert.equal(run('vuAlarmAt()'),'06:30');
assert.match(run('vuAlarmCard("06:30")'),/Dzwoni codziennie o/);
run('vuPrefsSave({})');
// Plan na trzy dni, wybór dania z bazy, propozycje i baza potraw (13.12).
run('vitaup.local=true;vitaup.demo=false;vitaup.connected=true;state.plan={};state.recipes=[];vu.pick=null;vu.planIso=null');
assert.equal(run('vuPlanDays().length'),3,'plan obejmuje dziś i dwa dni do przodu');
assert.equal(run('vuPlanIso()'),run('dayKey()'),'domyślnie planujemy dziś');
run('vitaupSportClick({dataset:{vu:"plan-pick",iso:dayKey(),key:"obiad"}})');
assert.match(run('vuDishPicker()'),/vu-pick-list/,'wybór dania pokazuje listę z bazy');
run('vuPlanAdd({name:"Naleśniki"})');
assert.equal(run('JSON.stringify(state.plan[dayKey()+"|obiad"])'),'[{"name":"Naleśniki"}]','danie trafia do planu');
assert.equal(run('vu.pick'),null,'po dodaniu wybór się zamyka');
// Formularz bazy potraw: stub FormData i uid, bo sandbox nie ma DOM-u.
run('globalThis.uid=()=>"c1";globalThis.FormData=function(f){const m=(f&&f.__d)||{};return {get:k=>m[k]??"",getAll:()=>[]};};globalThis.__err="";');
run('vitaupSportSubmit({__d:{name:"Zupa dyniowa",meal:"obiad",kcal:"320"},dataset:{vuForm:"dish"},querySelector:()=>({textContent:""})}).catch(e=>{__err=String(e&&e.message||e);})');
assert.equal(run('__err'),'','formularz bazy nie zgłasza błędu');
assert.equal(run('state.recipes.length'),1,'rodzic dodaje danie do bazy');
assert.equal(run('state.recipes[0].name'),'Zupa dyniowa');
assert.equal(run('JSON.stringify(state.recipes[0].posilki)'),'["obiad"]');
assert.match(run('vuDishBaseCard()'),/Zupa dyniowa/,'baza pokazuje własne dania');
run('vuDishBaseDel(state.recipes[0].id)');
assert.equal(run('state.recipes.length'),0,'danie da się usunąć z bazy');
run('vitaupSportClick({dataset:{vu:"plan-del",iso:dayKey(),key:"obiad",i:"0"}})');
assert.equal(run('state.plan[dayKey()+"|obiad"]'),undefined,'usunięcie czyści pusty slot');
assert.match(run('vuPlan()'),/vu-plan-days[\s\S]*Jutro[\s\S]*Pojutrze/,'ekran planu ma trzy dni');
// Zakres raportu (od–do) i rozliczenie częściowe (13.12).
run('globalThis.st={range:14,to:null};globalThis.rep={file:"x",msg:"y"};globalThis.ZdsRecipes={dayAfter:(iso,n)=>{const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()+n);return d.toLocaleDateString("sv-SE");}};');
const setRange=(from,to)=>run(`(()=>{let err="";vuSetRange(new Map([["from","${from}"],["to","${to}"]]),m=>{err=m;});return err;})()`);
assert.equal(setRange('2026-12-01','2026-12-09'),'','poprawny zakres przechodzi');
assert.equal(run('st.range'),9,'zakres liczy dni włącznie');
assert.equal(run('st.to'),null,'zakres kończący się dziś nie ustawia daty końcowej');
assert.equal(run('rep.file'),null,'nowy zakres unieważnia gotowy raport');
assert.equal(setRange('2026-12-05','2026-12-07'),'','zakres w przeszłości przechodzi');
assert.equal(run('st.to'),'2026-12-07','zakres z przeszłości zapamiętuje ostatni dzień');
assert.equal(setRange('2026-12-09','2026-12-01'),'Data „od” musi być wcześniejsza niż „do”.');
assert.equal(setRange('2026-12-01','2026-12-31'),'Zakres nie może sięgać w przyszłość.');
assert.equal(setRange('2026-01-01','2026-12-09'),'Maksymalny zakres to 92 dni.');
assert.match(run('vuRangeCard()'),/data-vu-form="range"[\s\S]*name="from"[\s\S]*name="to"/,'karta zakresu ma obie daty');
// Przypomnienie o porze posiłku (14.12): domyślnie włączone, z własnym dźwiękiem i wyłącznikiem.
run('localStorage.removeItem("vitaup.prefs.v1");localStorage.removeItem("vitaup.mealrang.v1");');
assert.equal(run('vuMealAlertOn()'),true,'przypomnienie działa bez ustawiania');
assert.equal(run('vuMealSound()'),'dzwonek','domyślny dźwięk przypomnienia');
run('vitaupSportClick({dataset:{vu:"meal-sound",v:"gong"}})');
assert.equal(run('vuMealSound()'),'gong','dźwięk przypomnienia da się zmienić');
assert.equal(run('vuSound()'),'dzwonek','sygnał licznika zostaje osobny');
run('vitaupSportClick({dataset:{vu:"meal-alert",v:"off"}})');
assert.equal(run('vuMealAlertOn()'),false,'przypomnienie da się wyłączyć');
assert.doesNotMatch(run('vuMealAlertCard()'),/data-vu="meal-sound"/,'po wyłączeniu nie ma wyboru dźwięku');
run('vitaupSportClick({dataset:{vu:"meal-alert",v:"on"}})');
assert.match(run('vuMealAlertCard()'),/data-vu="meal-alert"[\s\S]*aria-pressed="true"/,'karta pokazuje stan włączony');
// dzwoni raz na posiłek i tylko gdy nie jest jeszcze zapisany
run('const n=new Date();state.mealTimes={obiad:String(n.getHours()).padStart(2,"0")+":"+String(n.getMinutes()).padStart(2,"0")};');
run('globalThis.__beeps=0;const realBeep=vuBeep;globalThis.vuBeep=(...a)=>{__beeps++;};');
run('vuMealCheck();vuMealCheck()');
assert.equal(run('__beeps'),1,'sygnał odzywa się raz na posiłek');
run('localStorage.removeItem("vitaup.mealrang.v1");day().meals.obiad={done:true,items:[{name:"Zupa"}]};__beeps=0;vuMealCheck();');
assert.equal(run('__beeps'),0,'zapisany posiłek nie przypomina');
console.log('VitaUp Sport Energy: izolacja zapisu, dziennik, aktywności, woda i render — OK');
// Nowe konto bez rodziny: przy starcie z sesją i przy logowaniu aplikacja zakłada rodzinę.
(async()=>{
  let created=null,loads=0;
  sandbox.ZdsSync=Object.assign({},sandbox.ZdsSync||{},{session:async()=>({user:{email:'nowy@example.com'}}),createFamily:async(f,n)=>{created=[f,n];}});
  run('vitaup.deviceKey=null;vitaup.email=""');
  sandbox.vitaupLoad=undefined;
  vm.runInContext('vitaupLoad=async()=>{__loads++;if(__loads===1)throw Object.assign(new Error("x"),{code:"NO_PROFILE"});}',Object.assign(sandbox,{__loads:0}));
  await run('vitaupLoadOrCreate()');
  assert.deepEqual(created,['Rodzina nowy','nowy'],'nowe konto dostaje własną rodzinę');
  assert.equal(sandbox.__loads,2);
  console.log('VitaUp: automatyczna rodzina dla nowego konta — OK');

  // Rozliczenie częściowe: rodzic wpisuje kwotę, reszta zostaje do odebrania.
  run('globalThis.rewardLedger=()=>({toPay:30,total:50,paid:20,bonus:5});globalThis.vuKidId=()=>"demo-child";'
    +'state.reward={perDay:2,paid:20};globalThis.rw=()=>state.reward;globalThis.vuPersistFamily=()=>true;'
    +'globalThis.askConfirm=async()=>true;parent=true;state.fam={role:"rodzic",name:"Dom"};window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=true;'
    +'globalThis.vuMoney=v=>v+" zł";globalThis.vuRewardAcked=()=>true;');
  await run('vuPayOut(12)');
  assert.equal(run('state.reward.paid'),32,'rozliczono tylko wpisaną część');
  let err='';
  await run('vuPayOut(40,m=>{globalThis.__perr=m;})');
  err=run('__perr||""');
  assert.match(err,/0,01/,'kwota większa niż do odebrania jest odrzucana');
  assert.equal(run('state.reward.paid'),32,'odrzucona kwota nic nie zmienia');
  await run('vuPayOut()');
  assert.equal(run('state.reward.paid'),62,'bez kwoty rozliczamy całość');
  assert.match(run('vuPayoutCard()'),/data-vu-form="payout"[\s\S]*name="amount"/,'karta rozliczenia ma pole kwoty');
  console.log('VitaUp: rozliczenie częściowe nagrody — OK');
})().catch(e=>{console.error(e);process.exit(1);});

/* ---- 29.12: planowanie jutra z paska dni ---- */
{
  const w=sandbox.window.ZDS_CONFIG;sandbox.dayKey=()=>'2026-12-09';sandbox.journalKey=()=>'2026-12-09';
  run('vitaup.local=true;parent=false;tab="dzis";state.plan={};vu.page="food";vu.planIso=null');
  assert.match(run('vuWeek()'),/data-vu="plan-open" data-iso="2026-12-10"/,'jutro można dotknąć');
  assert.match(run('vuPlanHint()'),/Dotknij jutra/);
  run('vitaupSportClick({dataset:{vu:"plan-open",iso:"2026-12-10"}})');
  assert.equal(run('vu.page+" "+vuPlanIso()'),'plan 2026-12-10');
  assert.match(run('vuPlanBody()'),/Zaplanuj następny dzień/);
  run('state.plan["2026-12-10|obiad"]=[{name:"Zupa"}];vu.page="food"');
  assert.match(run('vuPlanHint()'),/1 \/ 2/);assert.match(run('vuWeek()'),/vu-day-plan/);
  run('vu.page="home";vitaupSportClick({dataset:{vu:"plan-open",iso:"2026-12-01"}})');assert.equal(run('vu.page'),'home','minionego dnia nie planujemy');
  sandbox.window.ZDS_CONFIG=w;
}

/* ---- 29.12: przejścia między profilami i tryb w „Kolor aplikacji” ---- */
assert.match(run('vuModeChips()'),/data-v="blush"[\s\S]*data-v="sport"/);
assert.doesNotMatch(src,/nat-open|vuNatPref/,'wyłącznik Swift usunięty');
assert.doesNotMatch(src,/vuT\('Mój dzień'\)/,'link do profilu dorosłego nazywa się „Mój profil”');
