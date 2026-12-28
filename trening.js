'use strict';
/* TRENING (26.12): plan ruchu, seria sesji i motywacja słowna w osobistym profilu rodzica.
   Wykonanie sesji zapisuje zwykłą aktywność w dzienniku (activities), więc pierścień ruchu i sesja mają jedno źródło prawdy.
   Plan, przełożenia, cel i przypomnienia są lokalne dla profilu (VU_TR_KEY + id).
   Zasady: seria trwa mimo jednej opuszczonej sesji, kończą ją dopiero dwie z rzędu; zwracamy się w drugiej osobie, bez zawstydzania. */
const VU_TR_KEY='vitaup.train.v1.',VU_REM_KEY='vitaup.rem.v1.';
const VU_TR_KINDS=[['Siłownia','dumbbell'],['Bieganie','move'],['Rower','bike'],['Trenażer','bike'],['Pływanie','swim'],['Spacer','walk'],['Ćwiczenia w domu','dumbbell']];
const VU_TR_DAYS=['Pn','Wt','Śr','Cz','Pt','So','Nd'];
const VU_TR_DAYS_L=['poniedziałek','wtorek','środa','czwartek','piątek','sobota','niedziela'];
const VU_TR_MILE=[3,5,10,15,20,30,50,75,100,150,200];
const VU_TR_MIN=5,VU_TR_SHORT=10;

/* Teksty: krótkie, w drugiej osobie, bez form rodzaju męskiego i żeńskiego. */
const VU_TR_SAY={
  eve:['Spakuj rzeczy dziś. Rano zostaje tylko wyjść z domu.','Buty przy drzwiach, budzik ustawiony. Poranek masz wygrany wieczorem.','Jutro o tej porze trening będzie już za Tobą.','Połóż ubranie na wierzchu. Jutro nie musisz nic decydować.'],
  pre_am:['Miasto jeszcze śpi, a Ty już ruszasz.','Wstań, napij się wody, wyjdź. Reszta pójdzie sama.','Najtrudniejszy jest pierwszy krok za próg. Zrób tylko ten jeden.','Zacznij dzień od czegoś, co jest tylko Twoje.'],
  pre_pm:['Praca skończona. Teraz godzina dla Ciebie.','Nie siadaj na kanapie. Weź torbę i wyjdź od razu.','Zostaw dzień za drzwiami. Tam liczy się tylko ruch.','Zmęczenie po pracy często mija po dziesięciu minutach ruchu. Sprawdź.'],
  back:['Jedna przerwa niczego nie kończy. Dziś liczy się powrót.','Nie musisz nadrabiać. Wystarczy, że dziś wrócisz.','Wróć krótko i spokojnie. Dziesięć minut też jest treningiem.'],
  start:{
    'Siłownia':['Zaczynamy. Rozgrzewka spokojnie, technika przed ciężarem.','Jesteś na miejscu, najtrudniejsze za Tobą. Zacznij od rozgrzewki.'],
    'Bieganie':['Zaczynamy. Pierwsze minuty wolniej, niż masz ochotę.','Luźne barki, krótki krok. Znajdź swój rytm.'],
    'Rower':['Zaczynamy. Kręć lekko i patrz daleko przed siebie.','Spokojny początek, miękkie dłonie na kierownicy. Droga jest Twoja.'],
    'Trenażer':['Zaczynamy. Ustaw wentylator i wodę, kręć lekko.','Równa kadencja, luźne barki. Pierwsze minuty to rozgrzewka.'],
    '*':['Zaczynamy. Spokojnie, we własnym tempie.','Jesteś tu i to już dużo. Zacznij lekko.']},
  mid:{
    'Siłownia':['Dobrze idzie. Oddychaj, pilnuj techniki.','Jeszcze jedna porządna seria. Skup się tylko na niej.','Odpocznij tyle, ile trzeba, i wracaj do pracy.'],
    'Bieganie':['Trzymasz rytm. Rozluźnij dłonie i barki.','Nie myśl o całej trasie. Biegnij do następnego zakrętu.','Równy oddech, równy krok. Tak właśnie buduje się dystans.'],
    'Rower':['Masz dobre tempo. Rozluźnij łokcie, oddychaj głęboko.','Podjazd też się kończy. Kręć równo i jedź swoje.','Rozejrzyj się na chwilę. Po to też jedziesz.'],
    'Trenażer':['Trzymaj kadencję. Jeszcze jedna minuta, potem następna.','Napij się i rozluźnij barki. Nogi wiedzą, co robić.','Tu nikt za Ciebie nie pokręci. Dlatego to tyle znaczy.'],
    '*':['Trzymasz tempo. Oddychaj spokojnie.','Skup się na tej jednej minucie.','Masz w sobie więcej, niż podpowiada zmęczenie.']},
  half:['Połowa za Tobą. Teraz każda minuta przybliża do końca.','Połowa zrobiona. Trzymaj swoje tempo.'],
  last:['Ostatnia prosta. Zakończ tak, jak chcesz to zapamiętać.','Już blisko. Utrzymaj technikę do samego końca.'],
  done:['Zrobione. Ta sesja już jest Twoja.','Słowo dane sobie, słowo dotrzymane.','Kolejna cegła położona. Z takich dni robi się forma.','Koniec. Napij się wody i zapamiętaj to uczucie.'],
  short:['Krótko, ale jednak. Nawyk trwa.','Krótki ruch wygrywa z zerem. Zawsze.'],
  returned:['To jest powrót. On liczy się bardziej niż sama przerwa.','Wracasz mimo przerwy. Właśnie tak wygląda konsekwencja.'],
  race:{far:'Teraz budujesz bazę. Liczy się regularność, nie rekordy.',mid:'To najważniejsze tygodnie. Każda sesja pracuje na dzień startu.',taper:'Forma jest zrobiona. Teraz mniej i lżej, za to regularnie.',week:'Ostatni tydzień. Sen, spokój i lekki ruch.',day:'To dziś. Zacznij wolniej i ciesz się trasą.',after:'Start za Tobą. Wybierz następny cel albo zostań przy rytmie tygodnia.'}
};
const vuTrPick=(list,seed)=>{let h=0;for(const c of String(seed))h=(h*31+c.charCodeAt(0))>>>0;return list[h%list.length];};
const vuTrFor=(o,kind)=>o[kind]||o['*'];

let vuTr={};
function vuTrReset(){vuTr={form:null,goal:false,move:false,day:null,wk:0,msg:'',done:null,said:{},q:null};}
vuTrReset();
let vuTrTick=null;

/* ---------- dane ---------- */
// Osobisty widok rodzica albo dorosłego. Dziecko, tryb lokalny i sparowany telefon go nie mają.
function vuOwn(){return !!(vitaup.connected&&!vitaup.local&&!vitaup.deviceKey&&state.meId&&cur()?.id===state.meId&&cur().role!=='dziecko'&&(!parent||vuOwnDay()));}
// Osobiste moduły (Trening, MOTIVA, Rozwój, poziomy) mają obie wersje językowe. Nazwa została ze względu na wywołania.
function vuOwnPl(){return vuOwn();}
const vuSay=s=>typeof ZdsI18n!=='undefined'?ZdsI18n.say(s):s;
function vuTrData(){
  let o={};try{o=JSON.parse(localStorage.getItem(VU_TR_KEY+state.meId)||'{}')||{};}catch(e){o={};}
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
  return {...obj(o),v:1,plan:Array.isArray(o.plan)?o.plan.filter(s=>s&&s.id&&Array.isArray(s.days)&&vuValidTime(s.time)):[],moves:obj(o.moves),
    goal:o.goal&&/^\d{4}-\d{2}-\d{2}$/.test(o.goal.date||'')?o.goal:null,live:o.live&&Number(o.live.t0)?o.live:null,voice:o.voice!==false};
}
function vuTrSave(d){try{localStorage.setItem(VU_TR_KEY+state.meId,JSON.stringify(d));return true;}catch(e){vuTr.msg='Brak miejsca na telefonie. Zmiana nie została zapisana.';return false;}}
function vuRem(){let o={};try{o=JSON.parse(localStorage.getItem(VU_REM_KEY+state.meId)||'{}')||{};}catch(e){}return {eve:o.eve!==false,pre:o.pre!==false,water:o.water===true,motiva:vuValidTime(o.motiva)?o.motiva:null,grow:o.grow===true};}
function vuRemSave(r){try{localStorage.setItem(VU_REM_KEY+state.meId,JSON.stringify(r));return true;}catch(e){return false;}}
const vuTrAdd=(iso,n)=>ZdsRecipes.dayAfter(iso,n);
const vuTrWd=iso=>(new Date(iso+'T12:00:00Z').getUTCDay()+6)%7;
const vuTrMin=t=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
const vuTrNow=()=>{const d=new Date();return d.getHours()*60+d.getMinutes();};
const vuTrPl=(n,a,b,c)=>n===1?a:n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?b:c;

// Wszystkie sesje w zakresie dni, po przełożeniach. Usunięte pozycje planu zostają w historii (pole to).
function vuTrSessions(from,to,d=vuTrData()){
  const out=[];
  for(let iso=vuTrAdd(from,-8);iso<=vuTrAdd(to,8);iso=vuTrAdd(iso,1)){
    const wd=vuTrWd(iso);
    for(const s of d.plan){
      if(!s.days.includes(wd)||iso<s.from||(s.to&&iso>=s.to))continue;
      const key=iso+'|'+s.id,mv=d.moves[key],x={key,iso,time:s.time,kind:s.kind,min:s.min,skip:!!mv?.skip,moved:!!mv?.iso,once:!!s.once,id:s.id};
      if(mv?.iso){x.iso=mv.iso;x.time=mv.time||s.time;}
      if(x.iso>=from&&x.iso<=to)out.push(x);
    }
  }
  out.sort((a,b)=>a.iso.localeCompare(b.iso)||a.time.localeCompare(b.time)||a.key.localeCompare(b.key));
  // Sesję zalicza aktywność z dziennika: najpierw ten sam rodzaj, potem dowolny ruch od 10 minut.
  const days=new Map();out.forEach(x=>{if(!days.has(x.iso))days.set(x.iso,[]);days.get(x.iso).push(x);});
  for(const [iso,list] of days){
    const acts=(vuDayData(iso).activities||[]).filter(a=>Number(a?.min)>=VU_TR_MIN).map(a=>({a,used:false}));
    for(const same of [true,false])for(const x of list){
      if(x.done)continue;
      const hit=acts.find(y=>!y.used&&(same?y.a.name===x.kind:Number(y.a.min)>=VU_TR_SHORT));
      if(hit){hit.used=true;x.done=true;x.did=hit.a;}
    }
  }
  return out;
}
function vuTrStart(d){return d.plan.reduce((a,s)=>!a||s.from<a?s.from:a,'');}
// Seria: zrobione sesje od ostatniego miejsca, w którym opuszczono dwie z rzędu. Dzisiejsza niezrobiona nie jest jeszcze opuszczona.
function vuTrSeries(d=vuTrData()){
  const start=vuTrStart(d),today=dayKey();if(!start)return {n:0,miss:0,best:0,total:0};
  const from=start<vuTrAdd(today,-730)?vuTrAdd(today,-730):start;
  let n=0,miss=0,best=0,total=0;
  for(const x of vuTrSessions(from,today,d)){
    if(x.done){n++;miss=0;total++;best=Math.max(best,n);}
    // Dodatkowa, jednorazowa aktywność może tylko pomóc serii. Opuszczona jej nie psuje.
    else if((x.iso<today||x.skip)&&!x.once){miss++;if(miss>=2)n=0;}
  }
  return {n,miss,best,total};
}
function vuTrNext(d=vuTrData()){
  const today=dayKey();return vuTrSessions(today,vuTrAdd(today,21),d).find(x=>!x.done&&!x.skip)||null;
}
function vuTrWhen(iso){
  const today=dayKey();if(iso===today)return 'Dziś';if(iso===vuTrAdd(today,1))return 'Jutro';
  const l=VU_TR_DAYS_L[vuTrWd(iso)];return l[0].toUpperCase()+l.slice(1);
}
function vuTrRace(d=vuTrData()){
  if(!d.goal)return null;
  const today=dayKey(),days=Math.round((Date.parse(d.goal.date+'T12:00:00')-Date.parse(today+'T12:00:00'))/864e5);
  const left=days>0?vuTrSessions(today,vuTrAdd(d.goal.date,-1),d).filter(x=>!x.done&&!x.skip).length:0;
  const phase=days<0?'after':days===0?'day':days<=7?'week':days<=14?'taper':days<=56?'mid':'far';
  return {...d.goal,days,weeks:Math.floor(days/7),left,say:VU_TR_SAY.race[phase]};
}
// Zdanie na karcie zależy od sytuacji, a nie od losu: ten sam dzień pokazuje to samo zdanie.
function vuTrLine(x,s){
  if(!x)return '';
  const today=dayKey();
  if(x.iso===today&&s.miss>0)return vuTrPick(VU_TR_SAY.back,x.key);
  if(x.iso!==today)return x.iso===vuTrAdd(today,1)?vuTrPick(VU_TR_SAY.eve,x.key):'';
  return vuTrPick(vuTrMin(x.time)<12*60?VU_TR_SAY.pre_am:VU_TR_SAY.pre_pm,x.key);
}

/* ---------- głos i przebieg sesji ---------- */
function vuTrSpeak(text,force=false){
  if(!force&&!vuTrData().voice)return;
  text=vuSay(text);
  if(vuNatSpeak(text))return;
  try{const s=window.speechSynthesis;if(!s)return;const u=new SpeechSynthesisUtterance(text);u.lang=appLocale();const v=s.getVoices().find(y=>y.lang.slice(0,2).toLowerCase()===u.lang.slice(0,2));if(v)u.voice=v;u.rate=.98;s.cancel();s.speak(u);}catch(e){}
}
const vuTrElapsed=l=>l.acc+(l.run?Date.now()-l.t0:0);
const vuTrFmt=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600);return (h?h+':':'')+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
function vuTrCues(l){
  const T=l.min*60000,mid=vuTrFor(VU_TR_SAY.mid,l.kind),seed=l.iso+l.kind,c=[[0,'start',vuTrPick(vuTrFor(VU_TR_SAY.start,l.kind),seed)]];
  if(l.min>=20){const k=vuTrPick([0,1,2],seed);c.push([T*.25,'q1',mid[k%mid.length]],[T*.5,'half',vuTrPick(VU_TR_SAY.half,seed)],[T*.75,'q3',mid[(k+1)%mid.length]]);}
  else c.push([T*.5,'half',vuTrPick(VU_TR_SAY.half,seed)]);
  c.push([Math.max(T*.8,T-120000),'last',vuTrPick(VU_TR_SAY.last,seed)],[T,'end','Plan wykonany. Możesz skończyć albo zostać jeszcze chwilę.']);
  return c.sort((a,b)=>a[0]-b[0]);
}
function vuTrTicker(){
  if(typeof document==='undefined')return;
  const l=vuOwn()?vuTrData().live:null;
  if(!l||!l.run){clearInterval(vuTrTick);vuTrTick=null;return;}
  const e=vuTrElapsed(l),cues=vuTrCues(l).filter(c=>c[0]<=e),last=cues.at(-1);
  // Po powrocie do aplikacji mówimy tylko ostatnie zdanie, bez zaległych.
  if(last&&!vuTr.said[last[1]]){cues.forEach(c=>{vuTr.said[c[1]]=true;});if(e-last[0]<20000)vuTrSpeak(last[2]);const p=document.getElementById('vu-tr-say');if(p)p.textContent=vuSay(last[2]);}
  const t=document.getElementById('vu-tr-time');if(t)t.textContent=vuTrFmt(e);
  const b=document.getElementById('vu-tr-bar');if(b)b.style.width=Math.min(100,100*e/(l.min*60000))+'%';
}
function vuTrTickOn(){clearInterval(vuTrTick);vuTrTick=setInterval(vuTrTicker,1000);vuTrTicker();}

// Zapis wykonanej sesji jako aktywności w dzienniku danego dnia.
function vuTrRecord(kind,min,time,iso=dayKey()){
  if(!vuWritable())return false;
  const before=JSON.parse(JSON.stringify(state)),keep=journalDate;
  journalDate=iso===dayKey()?null:iso;
  const d=day(iso,state.meId);(d.activities||=[]).push({name:kind,min,sportTime:time});d.u=Date.now();
  const ok=vuPersist(before);journalDate=keep;
  if(!ok){state=before;vuTr.msg='Nie udało się zapisać sesji. Spróbuj ponownie.';}
  return ok;
}
function vuTrFinish(kind,min,time,iso=dayKey()){
  const was=vuTrSeries();if(!vuTrRecord(kind,min,time,iso))return false;
  const s=vuTrSeries(),mile=s.n>was.n&&VU_TR_MILE.includes(s.n)?s.n:0;
  const say=was.miss>0&&s.n>0?vuTrPick(VU_TR_SAY.returned,iso):min<=VU_TR_SHORT?vuTrPick(VU_TR_SAY.short,iso):vuTrPick(VU_TR_SAY.done,iso+kind);
  vuTr.done={kind,min,say,mile,n:s.n,iso};vuTr.move=false;vuTr.msg='';
  vuTrSpeak(mile?`${say} ${mile} ${vuTrPl(mile,'sesja','sesje','sesji')} w serii.`:say);
  void vuPlanAlertSync();return true;
}

/* ---------- widoki ---------- */
const vuTrBtn=(a,l,c='',x='')=>`<button type="button" class="${c}" data-vu="tr-${a}"${x}>${l}</button>`;
function vuOwnHead(title,sub){
  return `<header class="vu-mot-head"><button type="button" class="vu-mot-back" data-vu="page" data-page="home">${vuIcon('chevron','vu-back-ic')}Mój dzień</button><h1>${esc(title)}</h1>${sub||''}</header>`;
}
function vuTrDoneCard(){
  const x=vuTr.done;if(!x||x.iso!==dayKey())return '';
  const next=VU_TR_MILE.find(m=>m>x.n);
  return `<section class="vu-tr-hero done" role="status"><small>${esc(x.kind)} · ${x.min} min</small><h2>${esc(x.say)}</h2><p>${x.mile?`Kamień milowy: ${x.mile} ${vuTrPl(x.mile,'sesja','sesje','sesji')} w serii.`:x.n?`Seria: ${x.n} ${vuTrPl(x.n,'sesja','sesje','sesji')}.${next?` Do kolejnego progu brakuje ${next-x.n}.`:''}`:'Ruch zapisany w Twoim dniu.'}</p><div class="vu-tr-btns">${vuMotOk()?'<button type="button" data-vu="page" data-page="motiva">Chwila refleksji</button>':''}${vuTrBtn('ok','Zamknij')}</div></section>`;
}
// Plan stały albo jednorazowa aktywność od dziś.
const vuTrHas=d=>d.plan.some(s=>!s.to||s.once&&s.from>=dayKey());
function vuTrHero(compact){
  const d=vuTrData();
  if(d.live)return `<section class="vu-tr-hero"><small>Trwa: ${esc(d.live.kind)}</small><h2>${d.live.run?'Jesteś w trakcie sesji.':'Sesja wstrzymana.'}</h2><button type="button" class="vu-tr-main" data-vu="page" data-page="train">Wróć do sesji</button></section>`;
  const done=vuTrDoneCard();if(done)return done;
  const x=vuTrNext(d);
  if(!vuTrHas(d))return `<section class="vu-tr-hero"><small>Trening</small><h2>Wybierz dni i godzinę. O resztę zadba przypomnienie.</h2>${compact?'<button type="button" class="vu-tr-main" data-vu="page" data-page="train">Zaplanuj ruch</button>':''}</section>`;
  if(!x)return '';
  const s=vuTrSeries(d),today=x.iso===dayKey(),line=vuTrLine(x,s);
  const late=today&&vuTrNow()>vuTrMin(x.time)+30;
  return `<section class="vu-tr-hero${today?'':' later'}"><small>${vuTrWhen(x.iso)} ${esc(x.time.replace(/^0/,''))}${late?' · nadal możesz':''}</small><h2>${esc(x.kind)}, ${x.min} min</h2>${line?`<p>${esc(line)}</p>`:''}
    ${today?`<button type="button" class="vu-tr-main" data-vu="tr-start" data-key="${esc(x.key)}">Zaczynam</button><div class="vu-tr-btns">${vuTrBtn('log','Już zrobione','',` data-key="${esc(x.key)}"`)}${vuTrBtn('short','Tylko 10 min','',` data-key="${esc(x.key)}"`)}${vuTrBtn('move','Przełóż','',` aria-expanded="${vuTr.move}"`)}</div>${vuTr.move?vuTrMoveBox(x):''}`:
      compact?'<button type="button" class="vu-tr-main" data-vu="page" data-page="train">Zobacz plan</button>':`<div class="vu-tr-btns">${vuTrBtn('start','Zacznij już teraz','',` data-key="${esc(x.key)}"`)}</div>`}</section>`;
}
function vuTrMoveBox(x){
  const evening=vuTrMin(x.time)<18*60+30&&vuTrNow()<18*60+30;
  return `<div class="vu-tr-move">${evening?vuTrBtn('to','Dziś o 18:30','',` data-key="${esc(x.key)}" data-to="pm"`):''}${vuTrBtn('to',`Jutro o ${esc(x.time.replace(/^0/,''))}`,'',` data-key="${esc(x.key)}" data-to="next"`)}${vuTrBtn('to','Tym razem odpuszczam','',` data-key="${esc(x.key)}" data-to="skip"`)}</div>`;
}
// Duża karta tylko wtedy, gdy jest co zrobić: sesja trwa, jest dziś albo nie ma jeszcze planu.
function vuTrFar(){const d=vuTrData();if(d.live||vuTr.done?.iso===dayKey()||!vuTrHas(d))return null;const x=vuTrNext(d);return x&&x.iso!==dayKey()?x:null;}
function vuTrEntry(){return vuOwnPl()&&journalKey()===dayKey()&&!vuTrFar()?vuTrHero(true):'';}
// Dzień bez treningu: mówimy to wprost, a następny termin jest tylko informacją pod kręgami.
function vuTrRest(){
  const x=vuOwnPl()&&journalKey()===dayKey()?vuTrFar():null;if(!x)return '';
  const today=dayKey(),n=Math.round((Date.parse(x.iso+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/864e5),h=x.time.replace(/^0/,''),was=vuTrSessions(today,today).some(y=>y.done);
  const when=n===1?'jutro':`${['w poniedziałek','we wtorek','w środę','w czwartek','w piątek','w sobotę','w niedzielę'][vuTrWd(x.iso)]}${n>6?', '+new Date(x.iso+'T12:00:00').toLocaleDateString(appLocale(),{day:'numeric',month:'long'}):`, za ${n} dni`}`;
  return `<section class="vu-word empty vu-tr-rest"><small>${was?'Dzisiejszy trening zrobiony':'Dziś dzień bez treningu'}</small><strong>${esc(x.kind)} ${when}, o ${esc(h)}.</strong><div class="vu-ki-links"><button type="button" data-vu="page" data-page="train">Plan i godziny${vuIcon('chevron')}</button></div></section>`;
}
function vuTrLive(d){
  const l=d.live,e=vuTrElapsed(l),cue=vuTrCues(l).filter(c=>c[0]<=e).at(-1);
  return `<section class="vu-tr-live"><small>${esc(l.kind)} · plan ${l.min} min</small><strong id="vu-tr-time" role="timer">${vuTrFmt(e)}</strong><div class="vu-tr-bar" aria-hidden="true"><i id="vu-tr-bar" style="width:${Math.min(100,100*e/(l.min*60000))}%"></i></div><p id="vu-tr-say" aria-live="polite">${esc(cue?cue[2]:'')}</p>
    <div class="vu-tr-btns">${vuTrBtn(l.run?'pause':'resume',l.run?'Pauza':'Wznów')}${vuTrBtn('voice',d.voice?'Głos włączony':'Głos wyłączony','',` aria-pressed="${d.voice}"`)}</div>${vuTrBtn('end','Zakończ i zapisz','vu-tr-main')}${vuTrBtn('cancel','Przerwij bez zapisu','vu-mot-text')}</section><p class="vu-mot-sub">Jeśli coś boli albo kręci Ci się w głowie, przerwij. Głos działa przy otwartej aplikacji, a przy zablokowanym telefonie przyjdą powiadomienia.</p>`;
}
const VU_TR_WEEKS=4;
function vuTrWeek(d){
  const days=vuWeekDays(dayKey()),shown=days.map(x=>vuTrAdd(x,7*vuTr.wk)),list=vuTrSessions(days[0],days[6],d),seen=vuTr.wk?vuTrSessions(shown[0],shown[6],d):list,done=list.filter(x=>x.done).length,today=dayKey(),s=vuTrSeries(d),next=VU_TR_MILE.find(m=>m>s.n);
  const note=s.miss===1?'Jedna sesja wypadła. Seria nadal trwa, wróć przy następnej.':s.n?(next?`Jeszcze ${next-s.n} do progu ${next}.`:'Najwyższy próg osiągnięty.'):'Seria rusza od pierwszej sesji. Jedna przerwa jej nie kończy.';
  const short=x=>new Date(x+'T12:00:00').toLocaleDateString(appLocale(),{day:'numeric',month:'short'});
  return `<section class="vu-mot-box vu-tr-week"><div class="vu-tr-num"><div><strong>${s.n}</strong><span>${vuTrPl(s.n,'sesja','sesje','sesji')} w serii</span></div><div><strong>${done} z ${list.length}</strong><span>w tym tygodniu</span></div></div>
    <div class="vu-tr-wk">${vuTrBtn('wk',vuIcon('chevron','vu-back-ic'),'',` data-n="-1" aria-label="Wcześniejszy tydzień"${vuTr.wk>0?'':' disabled'}`)}<span aria-live="polite">${vuTr.wk?`${esc(short(shown[0]))} – ${esc(short(shown[6]))}`:'Ten tydzień'}</span>${vuTrBtn('wk',vuIcon('chevron'),'',` data-n="1" aria-label="Kolejny tydzień"${vuTr.wk<VU_TR_WEEKS?'':' disabled'}`)}</div>
    <div class="vu-tr-days">${shown.map((iso,i)=>{const l=seen.filter(x=>x.iso===iso),st=!l.length?'rest':l.every(x=>x.done)?'ok':iso<today||l.every(x=>x.skip||x.done)?'miss':'plan';return `<button type="button" class="${st}${iso===today?' now':''}" data-vu="tr-day" data-iso="${iso}" aria-pressed="${vuTr.day===iso}"><i>${st==='ok'?vuIcon('check'):st==='rest'&&iso>=today?vuIcon('plus'):''}</i><small>${VU_TR_DAYS[i]}</small><span class="sr">${{rest:'bez planu',ok:'zrobione',miss:'opuszczone',plan:'zaplanowane'}[st]}</span></button>`;}).join('')}</div>${vuTr.day?'':`<p>${note}</p><p class="vu-mot-sub">Dotknij dnia, aby dodać aktywność.</p>`}${vuTr.day?vuTrDayBox(d):''}</section>`;
}
// Wybrany dzień: co już jest w planie i dodatkowa, jednorazowa aktywność.
function vuTrDayBox(d){
  const iso=vuTr.day,today=dayKey(),l=vuTrSessions(iso,iso,d),f=vuTr.form,own=f?.iso===iso;
  return `<div class="vu-tr-day"><h3>${esc(vuFormatDate(iso))}</h3>${l.map(x=>`<div class="vu-tr-slot"><div><strong>${esc(x.kind)}, ${x.min} min</strong><small>${esc(x.time.replace(/^0/,''))} · ${x.done?'zrobione':x.skip?'odpuszczone':iso<today?'opuszczone':x.once?'jednorazowo':'stały plan'}</small></div>${x.once&&!x.done&&iso>=today?`<button type="button" class="vu-mot-x" data-vu="tr-del" data-id="${esc(x.id)}" aria-label="Usuń z planu: ${esc(x.kind)}">${vuIcon('close')}</button>`:''}</div>`).join('')||(own?'':'<p class="vu-mot-sub">Nic nie jest zaplanowane.</p>')}
    ${own?vuTrForm():iso<today?vuTrBtn('past','Dopisz ruch z tego dnia','vu-mot-main'):vuTrBtn('once','Dodaj aktywność','vu-mot-main')}${vuTrBtn('day-x','Zamknij','vu-mot-text')}</div>`;
}
function vuTrGoal(d){
  const r=vuTrRace(d);
  if(vuTr.goal)return `<section class="vu-mot-box vu-tr-form"><h3>Start, na który ćwiczysz</h3><label>Nazwa<input type="text" id="vu-tr-gname" maxlength="60" value="${esc(d.goal?.name||tr('Półmaraton'))}"></label><label>Data startu<input type="date" id="vu-tr-gdate" min="${dayKey()}" value="${esc(d.goal?.date||'')}"></label>${vuTrBtn('goal-save','Zapisz cel','vu-mot-main')}${d.goal?vuTrBtn('goal-del','Usuń cel','vu-mot-text'):''}${vuTrBtn('goal','Anuluj','vu-mot-text')}</section>`;
  if(!r)return `<button type="button" class="vu-mot-link vu-tr-goal0" data-vu="tr-goal"><span><strong>Masz start w tym roku?</strong><small>Dodaj półmaraton albo inny cel z datą</small></span>${vuIcon('chevron','vu-arrow')}</button>`;
  return `<section class="vu-tr-race"><div><small>${esc(r.name)}</small>${vuTrBtn('goal','Zmień','vu-mot-text')}</div><h2>${r.days>14?`${r.weeks} ${vuTrPl(r.weeks,'tydzień','tygodnie','tygodni')} do startu`:r.days>0?`${r.days} ${r.days===1?'dzień':'dni'} do startu`:r.days===0?'Dzień startu':'Po starcie'}</h2>${r.days>0?`<p><b>${r.left} ${vuTrPl(r.left,'sesja','sesje','sesji')}</b> w planie do tego dnia.</p>`:''}<p>${esc(r.say)}</p></section>`;
}
const vuTrDaysText=days=>days.length===7?'Codziennie':days.map(i=>VU_TR_DAYS[i]).join(', ');
const vuTrBefore=t=>{const m=(vuTrMin(t)-15+1440)%1440;return Math.floor(m/60)+':'+String(m%60).padStart(2,'0');};
function vuTrForm(){
  const f=vuTr.form,on=(a,b)=>` aria-pressed="${a===b}"`;
  const kinds=[...VU_TR_KINDS.map(([k])=>k),...(f.iso?vuActOwn().map(x=>x.n).filter(n=>!VU_TR_KINDS.some(([k])=>k===n)):[])];
  return `<${f.iso?'div':'section'} class="${f.iso?'':'vu-mot-box '}vu-tr-form">${f.iso?'':`<h3>${f.id?'Zmień trening':'Nowy trening'}</h3>`}
    <h4>Co robisz?</h4><div class="vu-mot-cats" role="group" aria-label="Rodzaj ruchu">${kinds.map(k=>`<button type="button" data-vu="tr-f" data-k="kind" data-v="${esc(k)}"${on(f.kind,k)}>${esc(k)}</button>`).join('')}</div>
    ${f.iso?'':`<h4>W które dni?</h4><div class="vu-tr-wd" role="group" aria-label="Dni tygodnia">${VU_TR_DAYS.map((l,i)=>`<button type="button" data-vu="tr-f" data-k="day" data-v="${i}" aria-label="${VU_TR_DAYS_L[i]}" aria-pressed="${f.days.includes(i)}">${l}</button>`).join('')}</div>`}
    <h4>O której?</h4>${vuNat()?`<button type="button" class="vu-tr-clock" data-vu="tr-clock" aria-label="Zmień godzinę, teraz ${esc(f.time)}"><strong>${esc(f.time.replace(/^0/,''))}</strong><span>Ustaw na zegarze</span></button>`:`<label class="vu-tr-clock">Godzina treningu<input type="time" id="vu-tr-time-in" value="${esc(f.time)}"></label>`}
    ${vuTrSwitch('pre','Budzik 15 minut przed',`${f.iso?'Tego dnia o ':f.days.length?'W te dni o ':'O '}${vuTrBefore(f.time)}`,vuRem().pre)}
    <h4>Jak długo?</h4><div class="vu-mot-cats" role="group" aria-label="Czas">${[20,30,45,60,90].map(m=>`<button type="button" data-vu="tr-f" data-k="min" data-v="${m}"${on(f.min,m)}>${m} min</button>`).join('')}</div>
    <p class="vu-tr-sum">${f.iso?`Jednorazowo, ${esc(vuFormatDate(f.iso))} o ${esc(f.time.replace(/^0/,''))}.`:f.days.length?`${esc(vuTrDaysText(f.days))} o ${esc(f.time.replace(/^0/,''))}: ${esc(f.kind.toLowerCase())}, ${f.min} min.`:'Wybierz przynajmniej jeden dzień.'}</p>
    ${vuTrBtn('save',f.iso?'Dodaj do tego dnia':'Zapisz w planie','vu-mot-main')}${f.iso?'':vuTrBtn('form-x','Anuluj','vu-mot-text')}</${f.iso?'div':'section'}>`;
}
const vuTrSwitch=(k,l,s,on)=>`<button type="button" class="vu-tr-sw" role="switch" aria-checked="${on}" data-vu="tr-sw" data-k="${k}"><span><strong>${l}</strong><small>${s}</small></span><i aria-hidden="true"></i></button>`;
function vuTrPage(){
  if(!vuOwnPl())return vuHome();
  const d=vuTrData(),r=vuRem(),active=d.plan.filter(s=>!s.to),wrap=x=>`<div class="vu-mot vu-tr" data-mot-theme="vitaup">${x}</div>`;
  if(d.live)return wrap(vuOwnHead('TRENING')+`<div class="vu-mot-body">${vuTr.msg?`<p class="vu-mot-box vu-mot-msg" role="alert">${esc(vuTr.msg)}</p>`:''}${vuTrLive(d)}</div>`);
  const yest=vuTrAdd(dayKey(),-1),missed=vuTrSessions(yest,yest,d).find(x=>!x.done&&!x.skip);
  return wrap(vuOwnHead('TRENING')+`<div class="vu-mot-body">${vuTr.msg?`<p class="vu-mot-box vu-mot-msg" role="status">${esc(vuTr.msg)}</p>`:''}
    ${vuTr.form&&!vuTr.form.iso&&!active.length?'':vuTrHero(false)}${missed&&!vuTr.done?`<button type="button" class="vu-mot-text" data-vu="tr-log" data-key="${esc(missed.key)}">Wczorajsza sesja się odbyła? Dopisz ją</button>`:''}
    ${vuTrWeek(d)}${vuTr.form&&!vuTr.form.iso?vuTrForm():''}${active.length?vuTrGoal(d):''}
    ${active.length?`<section class="vu-mot-box"><h3>Twój plan</h3>${active.map(s=>`<div class="vu-tr-slot"><button type="button" data-vu="tr-edit" data-id="${esc(s.id)}"><strong>${esc(s.kind)}, ${s.min} min</strong><small>${esc(vuTrDaysText(s.days))} o ${esc(s.time.replace(/^0/,''))}</small></button><button type="button" class="vu-mot-x" data-vu="tr-del" data-id="${esc(s.id)}" aria-label="Usuń z planu: ${esc(s.kind)}">${vuIcon('close')}</button></div>`).join('')}${vuTr.form&&!vuTr.form.iso?'':vuTrBtn('new','Dodaj stały trening','vu-mot-text')}</section>
    <section class="vu-mot-box"><h3>Motywacja</h3>${vuTrSwitch('voice','Głos trenera','Mówi na starcie, w trakcie i na końcu sesji',d.voice)}${vuTrSwitch('eve','Wieczorem przed poranną sesją','O 20:30, żeby spakować rzeczy',r.eve)}${vuTrSwitch('pre','Budzik 15 minut przed treningiem','Na iOS 26 dzwoni także w trybie cichym',r.pre)}${vuAlarmPlugin()?'':'<p class="vu-mot-sub">Powiadomienia przychodzą w aplikacji na iPhonie.</p>'}</section>`:vuTr.form&&!vuTr.form.iso?'':vuTrBtn('new','Ułóż stały plan tygodnia','vu-mot-main')}</div>`);
}

/* ---------- działania ---------- */
// Dzisiejsza sesja zostaje w historii, jeśli jest zrobiona albo jej pora już minęła.
function vuTrCut(d,s){const today=dayKey(),x=vuTrSessions(today,today,d).find(y=>y.key===today+'|'+s.id);return x&&(x.done||vuTrMin(x.time)<vuTrNow())||vuTrMin(s.time)<vuTrNow()?vuTrAdd(today,1):today;}
function vuTrClose(d,s,cut){if(s.from>=cut)d.plan=d.plan.filter(x=>x!==s);else s.to=cut;}
function vuTrFields(){
  if(typeof document==='undefined'||!vuTr.form)return;
  const t=document.getElementById('vu-tr-time-in');if(t&&vuValidTime(t.value))vuTr.form.time=t.value;
}
function vuTrClick(a,t){
  if(!vuOwn())return;
  const d=vuTrData(),today=dayKey(),find=()=>vuTrSessions(vuTrAdd(today,-1),vuTrAdd(today,21),d).find(x=>x.key===t.dataset.key);
  const top=()=>{render();if(typeof window!=='undefined')window.scrollTo(0,0);};
  if(a!=='tr-f')vuTr.msg='';
  if(a==='tr-new'){vuTr.form={kind:'Siłownia',days:[0,2,4],time:'06:00',min:60};return render();}
  if(a==='tr-wk'){const n=vuTr.wk+Number(t.dataset.n);if(n>=0&&n<=VU_TR_WEEKS){vuTr.wk=n;vuTr.day=null;if(vuTr.form?.iso)vuTr.form=null;}return render();}
  // Dzień bez planu od razu pokazuje formularz, zajęty najpierw listę.
  const once=iso=>{const n=vuTrNow(),h=iso===today&&n>=17*60?Math.min(23*60+45,Math.ceil((n+15)/15)*15):17*60;vuTr.form={iso,kind:'Spacer',days:[vuTrWd(iso)],time:String(Math.floor(h/60)).padStart(2,'0')+':'+String(h%60).padStart(2,'0'),min:30};};
  if(a==='tr-day'){
    const iso=t.dataset.iso;if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||''))return;
    if(vuTr.day===iso){vuTr.day=null;if(vuTr.form?.iso)vuTr.form=null;return render();}
    vuTr.day=iso;vuTr.form=null;if(iso>=today&&!vuTrSessions(iso,iso,d).length)once(iso);return render();
  }
  if(a==='tr-once'&&vuTr.day>=today){once(vuTr.day);return render();}
  if(a==='tr-day-x'){vuTr.day=null;if(vuTr.form?.iso)vuTr.form=null;return render();}
  if(a==='tr-past'&&vuTr.day&&vuTr.day<today){const iso=vuTr.day;vuTrReset();return vitaupSportClick({dataset:{vu:'date',date:iso}}),vuGo('move');}
  if(a==='tr-form-x'){vuTr.form=null;return render();}
  if(a==='tr-edit'){const s=d.plan.find(x=>x.id===t.dataset.id);if(s)vuTr.form={id:s.id,kind:s.kind,days:[...s.days],time:s.time,min:s.min};return render();}
  if(a==='tr-clock'){
    const f=vuTr.form,p=vuNat();if(!f||!p)return;
    return void p.pickTime({en:vuEn(),time:f.time,alarm:vuRem().pre,dark:document.documentElement.dataset.theme==='sport'}).then(r=>{if(vuTr.form===f&&vuValidTime(r?.time)){f.time=r.time;render();}}).catch(()=>{});
  }
  if(a==='tr-f'){
    vuTrFields();const f=vuTr.form,v=t.dataset.v;if(!f)return;
    if(t.dataset.k==='kind'&&(VU_TR_KINDS.some(([k])=>k===v)||f.iso&&vuActOwn().some(x=>x.n===v)))f.kind=v;
    if(t.dataset.k==='day'){const i=Number(v);if(i>=0&&i<7)f.days=(f.days.includes(i)?f.days.filter(x=>x!==i):[...f.days,i]).sort();}
    if(t.dataset.k==='min'&&Number(v)>0)f.min=Number(v);
    return render();
  }
  if(a==='tr-save'){
    vuTrFields();const f=vuTr.form;if(!f)return;
    if(f.iso){
      if(f.iso<today||f.iso===today&&vuTrMin(f.time)<=vuTrNow()){vuTr.msg='Ta godzina już minęła. Wybierz późniejszą.';return top();}
      if(vuTrSessions(f.iso,f.iso,d).some(x=>!x.skip&&x.time===f.time)){vuTr.msg='O tej godzinie masz już coś w planie.';return top();}
      d.plan.push({id:uid(),kind:f.kind,days:[vuTrWd(f.iso)],time:f.time,min:f.min,from:f.iso,to:vuTrAdd(f.iso,1),once:true});
      if(vuTrSave(d)){vuTr.form=null;vuTr.msg='Dodane do planu.';void vuPlanAlertSync(true).then(r=>{if(r?.granted===false){vuTr.msg='Dodane. Włącz powiadomienia dla VitaUp w ustawieniach telefonu, żeby dostać przypomnienie.';render();}});}
      return render();
    }
    if(!f.days.length){vuTr.msg='Wybierz przynajmniej jeden dzień.';return top();}
    if(d.plan.some(s=>!s.to&&s.id!==f.id&&s.time===f.time&&s.days.some(x=>f.days.includes(x)))){vuTr.msg='O tej godzinie masz już trening w jednym z tych dni.';return top();}
    const old=f.id&&d.plan.find(s=>s.id===f.id);
    // Zmiana planu nie przepisuje historii: stara wersja kończy się, a nowa zaczyna w tym samym dniu.
    const cut=old?vuTrCut(d,old):vuTrMin(f.time)<vuTrNow()?vuTrAdd(today,1):today;
    if(old)vuTrClose(d,old,cut);
    d.plan.push({id:uid(),kind:f.kind,days:f.days,time:f.time,min:f.min,from:cut});
    if(vuTrSave(d)){vuTr.form=null;vuTr.msg='Plan zapisany.';void vuPlanAlertSync(true).then(r=>{if(r?.granted===false){vuTr.msg='Plan zapisany. Włącz powiadomienia dla VitaUp w ustawieniach telefonu, żeby dostawać przypomnienia.';render();}});}
    return top();
  }
  if(a==='tr-del')return void askConfirm({title:'Usunąć trening z planu?',text:'Zrobione sesje i seria zostają.',yes:'Usuń'}).then(ok=>{
    if(!ok)return;const n=vuTrData(),s=n.plan.find(x=>x.id===t.dataset.id);if(!s)return;
    if(s.once){n.plan=n.plan.filter(x=>x!==s);delete n.moves[s.from+'|'+s.id];}else vuTrClose(n,s,vuTrCut(n,s));
    if(vuTrSave(n))void vuPlanAlertSync();render();});
  if(a==='tr-start'){
    const x=find();if(!x||d.live)return;d.live={kind:x.kind,min:x.min,iso:today,at:vuLocalTime(),t0:Date.now(),acc:0,run:true};
    if(x.iso!==today)d.moves[x.key]={iso:today,time:vuLocalTime()};
    if(!vuTrSave(d))return render();
    vuTr.said={start:true};vuTr.done=null;vuTr.move=false;vuTrSpeak(vuTrCues(d.live)[0][2]);vu.page='train';vuTrTickOn();void vuPlanAlertSync();return top();
  }
  // Mały krok z „Nie chce mi się”: sesja poza planem.
  if(a==='tr-free'){
    const kind=t.dataset.kind,min=Number(t.dataset.min);if(!VU_TR_KINDS.some(([k])=>k===kind)||![5,10].includes(min))return;
    if(d.live)return vuGo('train');
    d.live={kind,min,iso:today,at:vuLocalTime(),t0:Date.now(),acc:0,run:true};if(!vuTrSave(d))return render();
    vuTr.said={start:true};vuTr.done=null;vuTrSpeak(vuTrCues(d.live)[0][2]);vu.page='train';vuTrTickOn();void vuPlanAlertSync();return top();
  }
  if(a==='tr-pause'&&d.live){d.live.acc=vuTrElapsed(d.live);d.live.run=false;vuTrSave(d);if(!vuNatSpeak(''))try{window.speechSynthesis?.cancel();}catch(e){}void vuPlanAlertSync();return render();}
  if(a==='tr-resume'&&d.live){d.live.t0=Date.now();d.live.run=true;vuTrSave(d);vuTrTickOn();void vuPlanAlertSync();return render();}
  if(a==='tr-voice'){d.voice=!d.voice;vuTrSave(d);if(!d.voice&&!vuNatSpeak(''))try{window.speechSynthesis?.cancel();}catch(e){}return render();}
  if(a==='tr-end'&&d.live){
    const l=d.live,min=Math.min(180,Math.round(vuTrElapsed(l)/60000));
    if(min<VU_TR_MIN){vuTr.msg='Zapis działa od 5 minut ruchu. Zostań jeszcze chwilę albo przerwij bez zapisu.';return top();}
    if(!vuTrFinish(l.kind,min,l.at,l.iso))return top();
    const n=vuTrData();n.live=null;vuTrSave(n);vuTr.done.iso=today;vuTrTicker();void vuPlanAlertSync();return top();
  }
  if(a==='tr-cancel'&&d.live)return void askConfirm({title:'Przerwać bez zapisu?',text:'Czas tej sesji nie trafi do dziennika.',yes:'Przerwij'}).then(ok=>{if(!ok)return;const n=vuTrData();n.live=null;vuTrSave(n);if(!vuNatSpeak(''))try{window.speechSynthesis?.cancel();}catch(e){}vuTrTicker();void vuPlanAlertSync();render();});
  if(a==='tr-log'){const x=find();if(!x||x.done)return;vuTrFinish(x.kind,x.min,x.time,x.iso);if(vuTr.done)vuTr.done.iso=today;return top();}
  if(a==='tr-short'){const x=find();if(!x||d.live)return;d.live={kind:x.kind,min:VU_TR_SHORT,iso:today,at:vuLocalTime(),t0:Date.now(),acc:0,run:true};if(!vuTrSave(d))return render();vuTr.said={start:true};vuTr.done=null;vuTrSpeak('Tylko dziesięć minut. '+vuTrCues(d.live)[0][2]);vu.page='train';vuTrTickOn();void vuPlanAlertSync();return top();}
  if(a==='tr-move'){vuTr.move=!vuTr.move;return render();}
  if(a==='tr-to'){
    const x=find(),to=t.dataset.to;if(!x||x.done)return;
    d.moves[x.key]=to==='skip'?{skip:true}:to==='pm'?{iso:today,time:'18:30'}:{iso:vuTrAdd(x.iso,1),time:x.time};
    if(vuTrSave(d)){vuTr.move=false;vuTr.msg=to==='skip'?'W porządku. Następna sesja czeka w planie, a jedna przerwa nie kończy serii.':to==='pm'?'Przełożone na dziś, 18:30.':`Przełożone na jutro, ${x.time.replace(/^0/,'')}.`;void vuPlanAlertSync();}
    return render();
  }
  if(a==='tr-goal'){vuTr.goal=!vuTr.goal;return render();}
  if(a==='tr-goal-save'){
    const name=String(document.getElementById('vu-tr-gname')?.value||'').trim().slice(0,60),date=document.getElementById('vu-tr-gdate')?.value||'';
    if(!name||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<today){vuTr.msg='Podaj nazwę i datę startu, dzisiejszą lub późniejszą.';return top();}
    d.goal={name,date};if(vuTrSave(d))vuTr.goal=false;return render();
  }
  if(a==='tr-goal-del'){d.goal=null;if(vuTrSave(d))vuTr.goal=false;return render();}
  if(a==='tr-ok'){vuTr.done=null;return render();}
  if(a==='tr-sw'){
    const k=t.dataset.k;
    if(k==='voice'){d.voice=!d.voice;if(vuTrSave(d)&&d.voice)vuTrSpeak('Tu Twój trener. Do usłyszenia na treningu.',true);return render();}
    if(!['eve','pre','water','grow'].includes(k))return;
    vuTrFields();const r=vuRem();r[k]=!r[k];vuTr.msg=vuRemSave(r)?'':'Nie udało się zapisać ustawienia.';
    void vuPlanAlertSync(r[k]).then(q=>{if(q?.granted===false){vu.notice=vuTr.msg='Włącz powiadomienia dla VitaUp w ustawieniach telefonu.';render();}});return render();
  }
}

/* ---------- powiadomienia ---------- */
// Lista na 14 dni do przodu. iOS trzyma najwyżej 64 powiadomienia na aplikację, więc nasze ograniczamy do 50.
function vuPlanAlerts(now=new Date()){
  const d=vuTrData(),r=vuRem(),today=dayKey(),out=[],nowMin=now.getHours()*60+now.getMinutes();
  const add=(id,iso,min,title,body,p,alarm=false)=>{if(min<0){iso=vuTrAdd(iso,-1);min+=1440;}if(iso<today||(iso===today&&min<=nowMin))return;
    const [year,month,dd]=iso.split('-').map(Number);out.push({id,year,month,day:dd,hour:Math.floor(min/60),minute:min%60,title,body,...(alarm?{alarm:true}:{}),p,s:iso+String(min).padStart(4,'0')});};
  if(d.live?.run){
    const l=d.live;for(const [at,k,text] of vuTrCues(l)){if(!['half','last','end'].includes(k))continue;const w=new Date(l.t0-l.acc+at);if(w<=now)continue;
      out.push({id:'live.'+k,year:w.getFullYear(),month:w.getMonth()+1,day:w.getDate(),hour:w.getHours(),minute:w.getMinutes(),second:w.getSeconds(),title:l.kind,body:text,p:0,s:''+k});}
  }
  const back=vuTrSeries(d).miss>0;let first=true;
  for(const x of vuTrSessions(today,vuTrAdd(today,14),d)){
    if(x.done||x.skip)continue;
    const m=vuTrMin(x.time),t=x.time.replace(/^0/,''),live=d.live&&x.iso===today;
    if(r.eve&&m<12*60)add('eve.'+x.key,vuTrAdd(x.iso,-1),20*60+30,`Jutro ${t}: ${x.kind}`,vuTrPick(VU_TR_SAY.eve,x.key),1);
    if(r.pre&&!live)add('pre.'+x.key,x.iso,m-15,`${t}: ${x.kind}, ${x.min} min`,first&&back?vuTrPick(VU_TR_SAY.back,x.key):vuTrPick(m<12*60?VU_TR_SAY.pre_am:VU_TR_SAY.pre_pm,x.key),1,true);
    first=false;
  }
  for(let i=0;i<14;i++){
    const iso=vuTrAdd(today,i);
    // Woda: dzisiejsze przypomnienie znika, gdy szklanek jest już dość na tę porę.
    if(r.water)[[10,2],[13,4],[17,6]].forEach(([h,n])=>{if(i||vuWater(vuDayData(today))<n)add(`water.${iso}.${h}`,iso,h*60,'Szklanka wody',h===10?'Zacznij od jednej, najlepiej teraz.':h===13?'Dobra pora, żeby wypić ją do obiadu.':'Jedna szklanka na przejście z pracy do domu.',2);});
    if(r.motiva)add('motiva.'+iso,iso,vuTrMin(r.motiva),'MOTIVA','Masz minutę? Jedna myśl czeka na Ciebie.',2);
  }
  vuKiAlerts(add,today);
  return out.sort((a,b)=>a.p-b.p||a.s.localeCompare(b.s)).slice(0,50).map(({p,s,...x})=>({...x,title:vuSay(x.title),body:vuSay(x.body)}));
}
// ask: pytamy o zgodę iOS tylko wtedy, gdy użytkownik właśnie coś włączył.
async function vuPlanAlertSync(ask=false){
  if(!vuOwn())return {};
  const plugin=vuAlarmPlugin();if(!plugin)return {native:false};
  try{
    const items=vuPlanAlerts();
    const r=await plugin.setPlan({items,ask:!!ask});
    return {native:true,granted:r?.granted!==false};
  }catch(e){return {native:true,error:true};}
}
async function vuPlanAlertClear(){try{await vuAlarmPlugin()?.cancelPlan();}catch(e){}}
function vuPlanWatch(){
  if(!vuOwn())return;
  const l=vuTrData().live;if(l?.run&&!vuTrTick&&typeof document!=='undefined')vuTrTickOn();
  const sig=JSON.stringify([state.meId,vuPlanAlerts()]);
  if(sig!==vuPlanWatch.sig){vuPlanWatch.sig=sig;void vuPlanAlertSync();}
}
function vuWaterRemCard(){
  if(!vuOwn())return '';const r=vuRem();
  return `<section class="vu-mot-box vu-tr vu-own-box">${vuTrSwitch('water','Przypominaj o wodzie','O 10:00, 13:00 i 17:00, jeśli jest mniej niż 2, 4 lub 6 szklanek',r.water)}</section>`;
}
