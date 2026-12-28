'use strict';
/* ROZWÓJ (27.12): jedno koło „+”, wybór aktywności na tarczy, „Nie chce mi się”, a u dorosłego dobre słowo i poziomy zamiast monet.
   Koła i „Nie chce mi się” ma każdy profil. Poziomy liczymy z dziennika (activities), nic nowego nie trafia do bazy. */

/* ---------- koło „+”: ta sama lista w pierścieniach i pod przyciskiem Dodaj ---------- */
function vuPlusItems(){
  const own=vuOwnPl();
  return [
    ['Posiłek','food','food','data-vu="page" data-page="add-meal"'],
    ['Ruch','move','move','data-vu="page" data-page="move"'],
    ['Woda, +1','water','water','data-vu="water" data-delta="1"'],
    ['Oddech','breath','calm','data-vu="sen-calm" data-id="oddech"'],
    ['Sen','moon','sleep','data-vu="page" data-page="sleep"'],
    own&&vuOwnPl()?['Trening','dumbbell','train','data-vu="page" data-page="train"']:['Sprawdź','search','check','data-tab="sprawdz"']
  ];
}
function vuPlusWheel(due){
  return vuPlusItems().map(([label,icon,tone,attr],i)=>`<button type="button" class="vu-plus-i vu-plus-${tone}" ${i===0&&due?'data-vu="bubble-open"':attr}><i>${vuIcon(icon)}</i><span>${vuT(label)}</span></button>`).join('');
}
const vuLazyBar=()=>`<button type="button" class="vu-lazy-bar" data-vu="page" data-page="lazy"><span><strong>${vuT('Nie chce mi się')}</strong><small>${vuT('Znajdźmy najmniejszy krok')}</small></span>${vuIcon('chevron')}</button>`;
function vuQuickWheel(){
  const w=vuWritable();
  return vuHeader('Co teraz?','Wybierz jedną rzecz.')+`<section class="vu-plus-page"><div class="vu-plus-wheel">${vuPlusWheel(false)}${w?`<button type="button" class="vu-plus-mid" data-vu="page" data-page="add-meal">${vuIcon('camera')}<span>${vuT('Zdjęcie')}</span></button>`:''}</div></section>${vuLazyBar()}`+
    (w?'':`<p class="vu-footnote">${vuT('Podgląd bez zapisu. W demo możesz sprawdzić dodawanie wpisów.')}</p>`);
}

/* ---------- „Nie chce mi się” ---------- */
// [powód, zdania, najmniejszy krok, napis na przycisku, co robi przycisk]
const VU_LAZY_OWN=[
  ['Zmęczenie',['Nie musisz mieć siły. Wystarczy, że zaczniesz lekko.','Zmęczenie po pracy często mija po kilku minutach ruchu. Sprawdź to.','Zacznij wolno. Tempo samo się znajdzie.'],'Załóż buty i wyjdź na 5 minut. Potem zdecydujesz, czy idziesz dalej.','Zaczynam 5 minut','data-vu="tr-free" data-kind="Spacer" data-min="5"'],
  ['Brak czasu',['Godziny dziś nie ma. Dziesięć minut się znajdzie.','Krótki trening jest lepszy niż idealny, który się nie odbył.','Nie czekaj na wolny wieczór. Weź ten kawałek, który masz.'],'Jedna krótka seria w domu, bez dojazdu i bez torby.','Zaczynam 10 minut','data-vu="tr-free" data-kind="Ćwiczenia w domu" data-min="10"'],
  ['Brak chęci',['Chęć zwykle przychodzi po starcie, nie przed nim.','Za godzinę ucieszysz się, że to już za Tobą.','Nie musi Ci się chcieć. Wystarczy pierwszy krok.'],'Wybierz tylko jedną rzecz: rower, spacer albo trenażer.','Wybieram ruch','data-vu="page" data-page="move"'],
  ['Zły dzień',['Dziś nie musisz niczego udowadniać.','Potraktuj siebie dziś jak kogoś bliskiego.','Taki dzień też minie. Zadbaj o jedną małą rzecz.'],'Szklanka wody i kilka spokojnych oddechów. To wystarczy.','Zaczynam oddech','data-vu="sen-calm" data-id="oddech"']
];
const VU_LAZY_KID=[
  ['Zmęczenie',['Odpocznij chwilę. Potem spróbuj tylko pięciu minut.','Nie musisz dawać z siebie wszystkiego. Zacznij powoli.','Czasem pięć minut na dworze budzi lepiej niż kanapa.'],'Szklanka wody i 5 minut na powietrzu albo w pokoju.','Ustaw 5 minut','data-vu="lazy-timer" data-min="5"'],
  ['Nuda',['Nudzi się? Niech wylosuje się coś nowego.','Zrób coś inaczej niż wczoraj.','Najlepsze zabawy często zaczynają się od nudy.'],'Wylosuj ruch i sprawdź, czy będzie fajnie.','Losuję ruch','data-vu="lazy-draw"'],
  ['Mało czasu',['Dziesięć minut też się liczy.','Mały ruch to nadal ruch.','Zrób kawałek teraz, a resztę innym razem.'],'Dziesięć minut skakania, tańca albo piłki.','Ustaw 10 minut','data-vu="lazy-timer" data-min="10"'],
  ['Zły dzień',['Każdy ma czasem gorszy dzień. To w porządku.','Nie musisz dziś niczego nadrabiać.','Bądź dziś dla siebie miły jak dla kolegi.'],'Kilka spokojnych oddechów. Możesz też opowiedzieć o tym dniu komuś dorosłemu, komu ufasz.','Zaczynam oddech','data-vu="sen-calm" data-id="oddech"']
];
function vuLazyList(){return vuOwnPl()?VU_LAZY_OWN:VU_LAZY_KID;}
function vuLazyPage(){
  const list=vuLazyList(),l=vu.lazy||(vu.lazy={i:0,n:0}),w=list[l.i]||list[0];
  return vuHeader('Nie chce mi się','Co dziś przeszkadza?')+`<section class="vu-lazy"><div class="vu-lazy-why" role="group" aria-label="${vuT('Co dziś przeszkadza?')}">${list.map((x,i)=>`<button type="button" data-vu="lazy-why" data-i="${i}" aria-pressed="${i===l.i}">${vuT(x[0])}</button>`).join('')}</div>
    <article class="vu-lazy-card"><strong aria-live="polite">${vuT(w[1][l.n%w[1].length])}</strong><p>${vuT(w[2])}</p><button type="button" class="vu-lazy-go" ${w[4]}>${vuT(w[3])}</button><div><button type="button" data-vu="lazy-more">${vuT('Powiedz inaczej')}</button><button type="button" data-vu="lazy-rest">${vuT('Dziś odpoczywam')}</button></div></article></section>`;
}
function vuLazyClick(a,t){
  const list=vuLazyList(),l=vu.lazy||(vu.lazy={i:0,n:0});
  if(a==='lazy-why'){const i=Number(t.dataset.i);if(list[i])vu.lazy={i,n:0};return render();}
  if(a==='lazy-more'){l.n++;return render();}
  if(a==='lazy-timer'){const m=Number(t.dataset.min);if(![5,10].includes(m))return;vuTmStop();Object.assign(vuTm,{mode:'timer',timer:m*60,run:false,acc:0,laps:[],round:1,phase:'work',done:false});return vuGo('timer');}
  if(a==='lazy-draw'){const c=vuActList().slice(0,7).filter(x=>x[0]!==vu.sport),x=c[Math.floor(Math.random()*c.length)];vuGo('move');vu.sport=x[0];vu.duration=x[3];vu.ownAct=false;vu.notice=tr('Wylosowane:')+' '+tr(x[0]);return render();}
  if(a==='lazy-rest'){
    // Odpoczynek jest wyborem: dzisiejszą sesję z planu oznaczamy jako odpuszczoną, bez zawstydzania.
    if(vuOwnPl()){const d=vuTrData(),x=vuTrNext(d);if(x&&x.iso===dayKey()){d.moves[x.key]={skip:true};if(vuTrSave(d))void vuPlanAlertSync();}}
    vuGo('home');vu.notice=tr('Odpoczynek też jest częścią planu. Do jutra.');return render();
  }
}

/* ---------- tarcza aktywności ---------- */
const VU_ACT_KEY='vitaup.acts.v1.';
const VU_ACT_ADULT=['Siłownia','Bieganie','Rower','Trenażer','Pływanie','Spacer','Ćwiczenia w domu'];
const VU_ACT_KID=['Rower','Piłka nożna','Koszykówka','Pływanie','Judo','W-F w szkole','Spacer'];
function vuActAdult(){return cur().role!=='dziecko'&&!vitaup.local;}
function vuActOwn(){try{const o=JSON.parse(localStorage.getItem(VU_ACT_KEY+cur().id)||'[]');return Array.isArray(o)?o.filter(x=>x&&typeof x.n==='string'&&x.n).slice(0,3):[];}catch(e){return [];}}
function vuActRemember(name,min){
  const n=String(name||'').trim().slice(0,40);if(!n||VU_ACTS.some(a=>a[0]===n||tr(a[0])===n))return;
  try{localStorage.setItem(VU_ACT_KEY+cur().id,JSON.stringify([{n,m:min},...vuActOwn().filter(x=>x.n.toLowerCase()!==n.toLowerCase())].slice(0,3)));}catch(e){}
}
// Własne aktywności stoją na kole pierwsze, potem domyślne dla dziecka albo dorosłego.
function vuActList(){
  const adult=vuActAdult(),order=adult?VU_ACT_ADULT:VU_ACT_KID,skip=adult?['W-F w szkole']:['Siłownia','Trenażer'];
  const rest=VU_ACTS.filter(a=>!order.includes(a[0])&&!skip.includes(a[0]));
  return [...vuActOwn().map(x=>[x.n,'star','own',x.m||30]),...order.map(n=>VU_ACTS.find(a=>a[0]===n)),...rest];
}
const vuActDash=m=>{const c=2*Math.PI*84;return `${(c*Math.min(1,m/120)).toFixed(1)} ${c.toFixed(1)}`;};
// Długa nazwa dostaje mniejszą czcionkę, żeby zmieścić się w kole.
const vuFit=(t,size,max)=>Math.max(10,Math.round(size*Math.min(1,max/Math.max(1,...String(t).split(' ').map(w=>w.length),String(t).length*.62))*10)/10);
function vuActDial(){
  const all=vuActList(),dial=all.slice(0,7),more=all.slice(7),e=vu.edit?.kind==='activity'?vu.edit.row:null;
  if(e&&!vu.actTouched){vu.sport=e.name;vu.ownAct=!all.some(a=>a[0]===e.name);if(vu.ownAct)vu.ownName=e.name;}
  if(!vu.ownAct&&!all.some(a=>a[0]===vu.sport)){vu.sport=dial[0][0];vu.duration=dial[0][3];}
  const pts=[...dial,['Własna','pen','own',30]];
  const mid=vu.ownAct?vuT('Własna'):vuT(vu.sport==='Ćwiczenia w domu'?'W domu':vu.sport==='W-F w szkole'?'W-F':vu.sport),del=!vu.ownAct&&!e&&vuActOwn().some(x=>x.n===vu.sport);
  const btn=(a,i)=>{const ang=(-90+360*i/pts.length)*Math.PI/180,own=i===pts.length-1,on=own?vu.ownAct:!vu.ownAct&&a[0]===vu.sport;
    return `<button type="button" class="vu-dial-i" style="left:${(50+38.3*Math.cos(ang)).toFixed(2)}%;top:${(47.4+37.45*Math.sin(ang)).toFixed(2)}%" data-vu="${own?'act-own':'act-pick'}" data-name="${esc(a[0])}" aria-pressed="${on}"><i>${vuIcon(a[1])}</i><span style="font-size:${vuFit(a[0]==='Ćwiczenia w domu'||a[0]==='W-F w szkole'?'':a[0],13,9)}px">${vuT(a[0]==='W-F w szkole'?'W-F':a[0]==='Ćwiczenia w domu'?'W domu':a[0])}</span></button>`;};
  return `<form class="vu-dial-form" data-vu-form="activity"><div class="vu-act-dial">${pts.map(btn).join('')}<svg viewBox="0 0 190 190" aria-hidden="true"><circle cx="95" cy="95" r="84"/><circle id="vu-act-ring" cx="95" cy="95" r="84" stroke-dasharray="${vuActDash(vu.duration)}" transform="rotate(-90 95 95)"/></svg><label class="vu-dial-mid"><b style="font-size:${vuFit(mid,14,9)}px">${mid}</b><input id="vu-duration-number" type="number" min="5" max="180" step="1" inputmode="numeric" value="${vu.duration}" aria-label="${vuT('Czas aktywności')}"><small>${vuT('minut')}</small></label></div>
    <div class="vu-dial-row"><button type="button" data-vu="act-min" data-d="-5" aria-label="${vuT('Krócej o 5 minut')}">−</button><label>${vuT('Godzina')}<input type="time" name="time" value="${esc(vu.actTime||e?.sportTime||vuLocalTime())}" required></label><button type="button" data-vu="act-min" data-d="5" aria-label="${vuT('Dłużej o 5 minut')}">+</button></div>
    ${vu.ownAct?`<label class="vu-dial-own">${vuT('Nazwa Twojej aktywności')}<input type="text" name="name" id="vu-act-name" maxlength="40" value="${esc(vu.ownName||'')}" placeholder="${vuT(vuActAdult()?'np. squash':'np. hulajnoga')}" required></label>`:`<input type="hidden" name="name" value="${vuT(vu.sport)}">`}
    ${del?`<button type="button" class="vu-act-del" data-vu="act-del">${vuT('Usuń z koła:')} ${esc(vu.sport)}</button>`:''}${vuTogether()}
    <p class="vu-form-error" role="alert"></p><button type="submit" class="vu-primary">${vuIcon('check')}${vuT(e?'Zapisz zmianę':'Zapisz ruch')}</button>
    ${more.length?`<div class="vu-dial-more" role="group" aria-label="${vuT('Inne aktywności')}">${more.map(a=>`<button type="button" data-vu="act-pick" data-name="${esc(a[0])}" aria-pressed="${!vu.ownAct&&a[0]===vu.sport}">${vuT(a[0])}</button>`).join('')}</div>`:''}</form>`;
}
function vuActFields(){
  if(typeof document==='undefined')return;
  const t=document.querySelector('.vu-dial-form input[name=time]'),n=document.getElementById('vu-act-name'),m=document.getElementById('vu-duration-number');
  if(t&&vuValidTime(t.value))vu.actTime=t.value;if(n)vu.ownName=n.value.slice(0,40);
  if(m){const v=Math.round(Number(m.value));if(v>=5&&v<=180)vu.duration=v;}
}
function vuActClick(a,t){
  vuActFields();vu.actTouched=true;vu.notice='';
  if(a==='act-pick'){const x=vuActList().find(y=>y[0]===t.dataset.name);if(!x)return;vu.sport=x[0];vu.ownAct=false;if(!vu.edit)vu.duration=x[3];}
  if(a==='act-own'){vu.ownAct=true;}
  if(a==='act-del'){
    // Znika tylko skrót na kole. Zapisane wpisy w dzienniku zostają.
    const n=vu.sport,left=vuActOwn().filter(x=>x.n!==n);if(left.length===vuActOwn().length)return;
    try{localStorage.setItem(VU_ACT_KEY+cur().id,JSON.stringify(left));}catch(e){}
    const x=vuActList()[0];vu.sport=x[0];vu.duration=x[3];vu.notice=tr('Usunięte z koła:')+' '+n;return render();
  }
  if(a==='act-min'){const d=Number(t.dataset.d);if(![-5,5].includes(d))return;vu.duration=Math.max(5,Math.min(180,vu.duration+d));}
  render();
  if(a==='act-own'&&typeof document!=='undefined')try{document.getElementById('vu-act-name')?.focus();}catch(e){}
}
/* ---------- kolory ślimaka: osobno dla każdego profilu na tym telefonie ---------- */
const VU_RING_KEY='vitaup.rings.v1.',VU_RING_KEYS=['food','move','water','sleep','grow'];
const VU_RING_PALETTE=['#45B39D','#8CC21F','#C8F04F','#F2C14E','#FF8A45','#F0605D','#F2A0BF','#9A8CF0','#4BA9DE','#5FD3D8','#C9A27C'];
function vuRingColors(){
  try{const o=JSON.parse(localStorage.getItem(VU_RING_KEY+cur().id)||'{}');return Object.fromEntries(VU_RING_KEYS.filter(k=>/^#[0-9a-f]{6}$/i.test(o?.[k]||'')).map(k=>[k,o[k]]));}catch(e){return {};}
}
// Napis na kolorze: ciemny na jasnym, biały na ciemnym.
function vuRingInk(hex){
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b>.2?'#0F1D24':'#FFFFFF';
}
function vuRingPaint(){
  const st=typeof document!=='undefined'&&document.body?.style;if(!st?.setProperty)return;
  const c=vuRingColors();
  for(const k of VU_RING_KEYS){
    if(c[k]){st.setProperty('--rc-'+k,c[k]);st.setProperty('--ri-'+k,vuRingInk(c[k]));}
    else{st.removeProperty('--rc-'+k);st.removeProperty('--ri-'+k);}
  }
}
function vuRingSave(k,v){
  const c=vuRingColors();if(v)c[k]=v;else delete c[k];
  try{localStorage.setItem(VU_RING_KEY+cur().id,JSON.stringify(c));vu.notice='';}catch(e){vu.notice='Nie udało się zapisać koloru.';}
  render();
}
function vuRingClick(a,t){
  if(a==='ring-pick'&&VU_RING_KEYS.includes(t.dataset.key)){vu.ring=t.dataset.key;return render();}
  if(a==='ring-color'&&VU_RING_PALETTE.includes(t.dataset.color))return vuRingSave(vu.ring||'food',t.dataset.color);
  if(a==='ring-default')return vuRingSave(vu.ring||'food',null);
}
const vuRingEntry=()=>vuSection('ringcolors','Kolory ślimaka',`<section class="card"><p>${vuT('Każda część koła „Twój dzień” może mieć własny kolor.')}</p><div class="chips"><button type="button" data-vu="ring-open">${vuT('Wybierz kolory')}</button></div></section>`);
function vuColorsPage(){
  const {vals}=vuRingVals(day(journalKey())),keys=vals.map(v=>v.key),on=keys.includes(vu.ring)?vu.ring:'food',c=vuRingColors(),now=c[on]||'';vu.ring=on;
  const own=now&&!VU_RING_PALETTE.includes(now),name=vuT(vals.find(v=>v.key===on).label);
  // W podglądzie wszystkie tory są wypełnione, żeby było widać kolory.
  return vuHeader('Kolory ślimaka','Dotknij części i wybierz jej kolor.')+`<section class="vu-colors">${vuArcs(vals.map((v,i)=>({...v,f:.9-i*.08})),0)}
    <div class="vu-colors-keys" role="group" aria-label="${vuT('Część ślimaka')}">${vals.map(v=>`<button type="button" class="vu-ck vu-ck-${v.key}" data-vu="ring-pick" data-key="${v.key}" aria-pressed="${v.key===on}"><i aria-hidden="true"></i>${vuT(v.label)}</button>`).join('')}</div>
    <div class="vu-colors-pal" role="group" aria-label="${vuT('Kolor')}: ${name}">${VU_RING_PALETTE.map((x,i)=>`<button type="button" style="--c:${x};--i:${vuRingInk(x)}" data-vu="ring-color" data-color="${x}" aria-label="${vuT('Kolor')} ${i+1}" aria-pressed="${x===now}">${x===now?vuIcon('check'):''}</button>`).join('')}<label class="vu-colors-own${own?' on':''}" style="--c:${own?now:'transparent'};--i:${own?vuRingInk(now):'var(--vu-ink)'}">${vuIcon(own?'check':'plus')}<input type="color" id="vu-ring-own" value="${now||'#45b39d'}" aria-label="${vuT('Własny kolor')}"></label></div>
    <button type="button" class="vu-act-del" data-vu="ring-default"${now?'':' disabled'}>${vuT('Przywróć domyślny kolor')}</button></section><p class="vu-footnote">${vuT('Kolory zapisują się dla tego profilu na tym telefonie.')}</p>`;
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  document.addEventListener('change',e=>{if(e.target?.id==='vu-ring-own'&&/^#[0-9a-f]{6}$/i.test(e.target.value))vuRingSave(vu.ring||'food',e.target.value.toUpperCase());});
  // Przesunięcie palcem w bok po dniach zmienia tydzień.
  let from=null;
  document.addEventListener('touchstart',e=>{const w=e.target?.closest?.('.vu-week'),p=e.touches[0];from=w&&e.touches.length===1?{x:p.clientX,y:p.clientY}:null;},{passive:true});
  document.addEventListener('touchend',e=>{
    if(!from)return;const p=e.changedTouches[0],dx=p.clientX-from.x,dy=p.clientY-from.y;from=null;
    if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*2)return;
    const b=document.querySelector(dx>0?'.vu-week-go:not(.next)':'.vu-week-go.next');if(b&&!b.disabled){vuBuzz('tap');vitaupSportClick(b);}
  },{passive:true});
}
// „Razem”: rodzic zapisuje swój posiłek lub ruch i ten sam wpis trafia do dziennika dziecka.
function vuTogetherKids(){return vuOwn()&&vuWritable()&&!vitaup.deviceKey&&state.fam?.role==='rodzic'&&!vu.edit?state.profiles.filter(p=>p.role==='dziecko'):[];}
function vuTogether(){
  const kids=vuTogetherKids();if(!kids.length)return '';
  return `<div class="vu-together" role="group" aria-label="${vuT('Razem z dzieckiem')}">${kids.map(p=>`<label><input type="checkbox" name="with" value="${esc(p.id)}"${(vu.withKids||[]).includes(p.id)?' checked':''}><span>${vuIcon('check')}${vuT('Razem:')} ${esc(pName(p))}</span></label>`).join('')}</div>`;
}
function vuTogetherIds(data){const ok=vuTogetherKids().map(p=>p.id);return data.getAll('with').map(String).filter((x,i,a)=>ok.includes(x)&&a.indexOf(x)===i);}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('change',e=>{if(e.target?.name==='with')vu.withKids=[...document.querySelectorAll('input[name=with]:checked')].map(x=>x.value);});
function vuActReset(){Object.assign(vu,{ownAct:false,ownName:'',actTime:'',actTouched:false});}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('input',e=>{
  if(e.target?.id==='vu-duration-number'){const v=Number(e.target.value);if(v>=5&&v<=180){vu.duration=Math.round(v);document.getElementById('vu-act-ring')?.setAttribute('stroke-dasharray',vuActDash(v));}}
  if(e.target?.id==='vu-act-name')vu.ownName=e.target.value.slice(0,40);
});

/* ---------- dobre słowo zamiast monety (dorosły) ---------- */
const VU_WORD={
  both:['Ruch i woda jednego dnia. Dbasz o siebie naprawdę.','Dziś ciało dostało to, czego potrzebuje. Dobra robota.','Taki dzień robi różnicę. Zapamiętaj go.'],
  long:['Porządna sesja. Tego nikt Ci już nie zabierze.','To był solidny kawał ruchu. Możesz być z siebie zadowolony dziś i jutro.','Dużo ruchu, dużo dobrego. Teraz należy Ci się odpoczynek.'],
  move:['Jest ruch, jest lepszy dzień.','Znalazł się czas na ruch. To Twój wybór i Twoja zasługa.','Mały czy duży, ten krok się liczy.'],
  water:['Cel na wodę wykonany. Prosta rzecz, a robi różnicę.','Szklanka po szklance i cel gotowy.'],
  meals:['Regularne posiłki to spokojniejszy dzień.','Dbasz o to, co i kiedy jesz. To widać w dzienniku.'],
  sleep:['Porządny sen to najlepszy początek dnia.','Sen zadbany. Reszta pójdzie łatwiej.'],
  some:['Pierwszy krok zrobiony. Następny będzie lżejszy.','Dobry początek. Zostań przy tym rytmie.']
};
VU_WORD.long[1]='To był solidny kawał ruchu. Masz prawo do dumy.';
function vuGoodDay(iso){const d=vuDayData(iso);return (d.activities||[]).some(a=>Number(a?.min)>=10)||vuWater(d)>=WATER_GOAL||vuCount(d)>=4||(vuKiRing(iso)?.n===3);}
function vuWord(iso=journalKey()){
  const d=vuDayData(iso),min=vuMinutes(d),water=vuWater(d),meals=vuCount(d),n=vuSleepData().log[iso],len=n?vuSleepLen(n.bed,n.wake):0,facts=[];
  const acts=(d.activities||[]).filter(a=>Number(a?.min)>0);
  if(acts.length)facts.push(acts.length===1?`${acts[0].name.toLowerCase()} ${acts[0].min} min`:`${min} min ruchu`);
  if(water)facts.push(`${water} ${vuTrPl(water,'szklanka','szklanki','szklanek')} wody`);
  if(meals)facts.push(`${meals} ${vuTrPl(meals,'posiłek','posiłki','posiłków')}`);
  if(len>=420)facts.push(`sen ${vuFmtLen(len)}`);
  if(vuKiRing(iso)?.n===3)facts.push('zamknięty krąg rozwoju');
  const k=min>=10&&water>=6?'both':min>=45?'long':min>=10?'move':water>=WATER_GOAL?'water':meals>=4?'meals':len>=420?'sleep':facts.length?'some':null;
  return k?{text:vuTrPick(VU_WORD[k],iso+k),facts}:null;
}
function vuWordCard(){
  const w=vuWord();
  if(!w)return `<section class="vu-word empty"><small>Dobre słowo</small><strong>Dzień dopiero się układa. Wybierz jeden mały krok.</strong>${vuWritable()?`<button type="button" data-vu="page" data-page="quick">Co teraz?</button>`:''}</section>`;
  const kept=vuMotOk()&&vuMotData().favs.includes(w.text);
  return `<section class="vu-word"><small>Dobre słowo</small><strong>${esc(w.text)}</strong><p>Za: ${esc(w.facts.join(', '))}</p>${vuMotOk()?`<button type="button" data-vu="word-keep" aria-pressed="${kept}">${kept?'Zachowane w MOTIVIE':'Zachowaj'}</button>`:''}</section>`;
}
function vuWordKeep(){
  if(!vuMotOk())return;const w=vuWord();if(!w)return;const d=vuMotData();
  d.favs=d.favs.includes(w.text)?d.favs.filter(x=>x!==w.text):[...d.favs,w.text];
  if(!vuMotSave(d))vu.notice='Brak miejsca na telefonie.';render();
}

/* ---------- poziomy: od pierwszego ruchu do dwóch lat w rytmie ---------- */
// [nazwa, tygodnie w rytmie, dni ruchu w tygodniu, minuty w tygodniu]. Dzień ruchu to co najmniej 10 minut.
const VU_LV=[['Start',1,1,0],['Rytm',3,2,0],['Regularność',6,3,90],['Forma',10,3,150],['Wytrzymałość',16,3,150],['Konsekwencja',26,3,180],['Mistrz rytmu',39,4,180],['Rok w rytmie',52,4,200],['Niezłomność',78,4,200],['Legenda',104,4,200]];
const VU_LV_SEEN='vitaup.level.v1.';
const vuMonday=iso=>vuTrAdd(iso,-vuTrWd(iso));
function vuLvWeeks(){
  const m=new Map(),suf='|'+state.meId,today=dayKey();
  for(const [k,d] of Object.entries(state.days||{})){
    if(!k.endsWith(suf))continue;const iso=k.slice(0,10);if(iso>today)continue;
    const min=vuMinutes(d||{});if(min<10)continue;
    const w=vuMonday(iso),x=m.get(w)||{days:0,min:0};x.days++;x.min+=Math.min(300,min);m.set(w,x);
  }
  const keys=[...m.keys()].sort();if(!keys.length)return [];
  const out=[];for(let w=keys[0];w<=vuMonday(today);w=vuTrAdd(w,7))out.push({w,...(m.get(w)||{days:0,min:0})});
  return out;
}
const vuLvMet=(x,l)=>x.days>=l[2]&&x.min>=l[3];
// Słabszy tydzień nie dodaje, ale i nie kasuje. Licznik do następnego poziomu zeruje się po dwóch słabszych z rzędu.
function vuLvRun(weeks,l){
  let n=0,miss=0,best=0;const now=vuMonday(dayKey());
  for(const x of weeks){if(vuLvMet(x,l)){n++;miss=0;best=Math.max(best,n);}else if(x.w!==now){miss++;if(miss>=2)n=0;}}
  return {n,best,miss};
}
function vuLv(){return vuOnce('lv',vuLvCalc);}
function vuLvCalc(){
  const weeks=vuLvWeeks();let lv=0;
  for(let i=0;i<VU_LV.length;i++){if(vuLvRun(weeks,VU_LV[i]).best>=VU_LV[i][1])lv=i+1;else break;}
  const next=VU_LV[lv]||null,run=next?vuLvRun(weeks,next):null,now=weeks.at(-1)&&weeks.at(-1).w===vuMonday(dayKey())?weeks.at(-1):{days:0,min:0};
  const sum=(a,b)=>weeks.slice(a,b).reduce((s,x)=>s+x.min,0);
  return {weeks,lv,next,run,now,total:weeks.reduce((s,x)=>s+x.min,0),days:weeks.reduce((s,x)=>s+x.days,0),last4:sum(-4),prev4:weeks.length>=8?sum(-8,-4):null};
}
function vuLvPill(){const l=vuLv();return `<button type="button" class="vu-wallet vu-lvpill" data-vu="page" data-page="club" aria-label="${esc(tr(`Twój poziom: ${l.lv||0}`))}"><i aria-hidden="true">${l.lv||0}</i><strong>${vuT('Poziom')}</strong></button>`;}
function vuLvSeen(){try{return Number(localStorage.getItem(VU_LV_SEEN+state.meId));}catch(e){return NaN;}}
function vuLvSetSeen(n){try{localStorage.setItem(VU_LV_SEEN+state.meId,String(n));}catch(e){}}
function vuLvUpCard(){
  const l=vuLv();if(!l.lv||l.lv<=(vuLvSeen()||0))return '';
  return `<section class="vu-word up"><small>Nowy poziom: ${l.lv} z ${VU_LV.length}</small><strong>${esc(VU_LV[l.lv-1][0])}. ${l.lv===1?'Pierwszy ruch zapisany, droga otwarta.':'To nie przypadek, tylko Twoja regularność.'}</strong><button type="button" data-vu="lv-seen">Zobacz drogę</button></section>`;
}
const vuLvNeed=l=>`${l[1]} ${vuTrPl(l[1],'tydzień','tygodnie','tygodni')}, ${l[2]} ${vuTrPl(l[2],'dzień','dni','dni')} ruchu${l[3]?` i ${l[3]} min`:''} w tygodniu`;
const vuLvHours=m=>m<60?`${m} min`:`${Math.round(m/60)} h`;
function vuLevelPage(){
  const L=vuLv(),n=L.next,name=L.lv?VU_LV[L.lv-1][0]:'Przed startem',bar=(l,v,p)=>`<div class="vu-lv-bar"><span><strong>${l}</strong><b>${v}</b></span><i aria-hidden="true"><em style="width:${Math.max(0,Math.min(100,p))}%"></em></i></div>`;
  let nextCard='';
  if(n){
    const [nm,W,D,M]=n,done=Math.min(W,L.run.n),left=W-done,dl=Math.max(0,D-L.now.days),ml=Math.max(0,M-L.now.min),met=!dl&&!ml;
    const eta=vuTrAdd(vuMonday(dayKey()),7*Math.max(1,left)-1);
    const say=met?'Ten tydzień już się liczy. Reszta to bonus dla Ciebie.':`Żeby ten tydzień się liczył: ${[dl?`jeszcze ${dl} ${vuTrPl(dl,'dzień','dni','dni')} ruchu`:'',ml?`${ml} min`:''].filter(Boolean).join(' i ')}.`;
    nextCard=`<section class="vu-mot-box"><h3>Do poziomu ${esc(nm)}</h3>${bar('Tygodnie w rytmie',`${done} z ${W}`,100*done/W)}${bar('Dni ruchu w tym tygodniu',`${L.now.days} z ${D}`,100*L.now.days/D)}${M?bar('Minuty w tym tygodniu',`${L.now.min} z ${M}`,100*L.now.min/M):''}<p><b>${say}</b></p>${L.lv||L.run.n?`<p class="vu-mot-sub">W tym rytmie poziom ${esc(nm)} będzie Twój około ${esc(new Date(eta+'T12:00:00').toLocaleDateString(appLocale(),{day:'numeric',month:'long',year:'numeric'}))}.</p>`:''}${L.run.miss===1&&L.run.n?'<p class="vu-mot-sub">Jeden słabszy tydzień niczego nie kasuje. Wróć w tym.</p>':''}</section>`;
  }else nextCard='<section class="vu-mot-box"><h3>Dwa lata w rytmie</h3><p>Najwyższy poziom jest Twój. Teraz to po prostu Twój sposób na życie.</p></section>';
  // Mapa 104 tygodni: każda kratka to tydzień, rząd to kwartał.
  const shown=L.weeks.slice(-104),std=VU_LV[Math.min(VU_LV.length-1,Math.max(2,L.lv))],cells=Array.from({length:104},(_,i)=>{const x=shown[i];return !x?'':x.days===0?'z':vuLvMet(x,std)?'f':x.days>=2?'m':'l';});
  const cnt=shown.filter(x=>x.days>0).length;
  const cmp=L.prev4===null?'':L.last4>=L.prev4?`Ostatnie 4 tygodnie: ${L.last4} min, o ${L.last4-L.prev4} więcej niż poprzednie cztery.`:`Ostatnie 4 tygodnie: ${L.last4} min, poprzednie: ${L.prev4} min. Jeden dodatkowy spacer w tygodniu zmienia kierunek.`;
  return `<div class="vu-mot vu-tr vu-lv" data-mot-theme="vitaup"><header class="vu-lv-head"><small>Poziom ${L.lv} z ${VU_LV.length}</small><h1>${esc(name)}</h1><p>Zdobytego poziomu nie tracisz.</p></header><div class="vu-mot-body">${nextCard}
    <section class="vu-mot-box"><h3>Twoja droga: 2 lata</h3><p>${L.weeks.length?`Tygodni z ruchem: ${cnt} z ${shown.length}. Każda kratka to tydzień.`:'Każdy tydzień z ruchem zapali jedną kratkę.'}</p><div class="vu-lv-map" role="img" aria-label="Tygodnie z ruchem: ${cnt} ze 104">${cells.map((c,i)=>`<i class="${c}${i===shown.length-1?' now':''}"></i>`).join('')}</div><div class="vu-lv-key" aria-hidden="true"><span><i class="l"></i>1 dzień</span><span><i class="m"></i>kilka dni</span><span><i class="f"></i>pełny rytm</span></div>${cmp?`<p><b>${cmp}</b></p>`:''}</section>
    <section class="vu-mot-box vu-lv-sum"><div><strong>${L.days}</strong><span>${vuTrPl(L.days,'dzień','dni','dni')} ruchu</span></div><div><strong>${vuLvHours(L.total)}</strong><span>łącznie</span></div><div><strong>${vuTrSeries().n}</strong><span>sesji w serii</span></div></section>
    <h2 class="vu-mot-ask">Wszystkie poziomy</h2><ol class="vu-lv-list">${VU_LV.map((l,i)=>[l,i]).reverse().map(([l,i])=>`<li class="${i<L.lv-1?'done':i===L.lv-1?'cur':i===L.lv?'next':''}"><i>${i<L.lv?vuIcon('check'):i+1}</i><span><strong>${esc(l[0])}</strong><small>${i===0?'Pierwszy zapisany ruch':esc(vuLvNeed(l))}</small></span></li>`).join('')}</ol>
    <p class="vu-mot-sub">Liczy się każdy ruch z dziennika, od 10 minut dziennie. Dni odpoczynku są częścią planu, dlatego najwyższe poziomy to 4 dni w tygodniu, a nie 7.</p></div></div>`;
}
