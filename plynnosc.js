'use strict';
/* PŁYNNOŚĆ (27.12): podmiana tylko tego, co się zmieniło, wibracja na iPhonie, krótkie przejścia
   oraz „Mój dzień” i „Posiłki” w Swift (ios/App/App/VitaUpNative.swift). Dane i reguły zostają w JS. */

/* ---------- jedna klatka: wyniki liczone raz na odświeżenie ---------- */
let vuFrame=null;
function vuFramed(fn){const prev=vuFrame;vuFrame={};try{return fn();}finally{vuFrame=prev;}}
function vuOnce(key,fn){if(!vuFrame)return fn();return key in vuFrame?vuFrame[key]:vuFrame[key]=fn();}

/* ---------- rysowanie ---------- */
const vuSameNode=(a,b)=>a.nodeType===b.nodeType&&a.nodeName===b.nodeName&&(a.nodeType!==1||
  !/^(video|canvas|iframe|audio)$/i.test(a.nodeName)&&a.id===b.id&&(a.getAttribute('class')||'').split(' ')[0]===(b.getAttribute('class')||'').split(' ')[0]&&a.getAttribute('type')===b.getAttribute('type'));
function vuMorph(a,b){
  if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return;}
  for(const n of a.getAttributeNames())if(!b.hasAttribute(n))a.removeAttribute(n);
  for(const n of b.getAttributeNames()){const v=b.getAttribute(n);if(a.getAttribute(n)!==v)a.setAttribute(n,v);}
  // Pola zachowują się jak po pełnym narysowaniu: wartość zawsze bierzemy z nowego widoku.
  // Odczytujemy ją przed przeniesieniem dzieci, bo treść textarea i wybór w select są w dzieciach.
  const tag=a.nodeName,value=b.value,pick=b.selectedIndex;
  if(tag==='TEXTAREA'){a.defaultValue=b.defaultValue;if(a.value!==value)a.value=value;return;}
  vuMorphKids(a,b);
  if(tag==='INPUT'){
    if(a.type==='file'){if(a.value)a.value='';}
    else if(a.type==='checkbox'||a.type==='radio')a.checked=b.checked;
    else if(a.value!==value)a.value=value;
  }else if(tag==='SELECT'&&a.selectedIndex!==pick)a.selectedIndex=pick;
}
// Wstawiony lub usunięty element (np. komunikat) nie może przesunąć reszty, bo karty rysowałyby się od nowa.
function vuMorphKids(a,b){
  const now=[...b.childNodes];let o=a.firstChild;
  now.forEach((n,i)=>{
    if(!o){a.appendChild(n);return;}
    if(!vuSameNode(o,n)){
      let k=o.nextSibling;while(k&&!vuSameNode(k,n))k=k.nextSibling;
      const later=now.slice(i+1).some(x=>vuSameNode(o,x));
      if(later||!k){if(later)a.insertBefore(n,o);else{const next=o.nextSibling;a.replaceChild(n,o);o=next;}return;}
      while(o!==k){const next=o.nextSibling;a.removeChild(o);o=next;}
    }
    const next=o.nextSibling;vuMorph(o,n);o=next;
  });
  while(o){const next=o.nextSibling;a.removeChild(o);o=next;}
}
const vuCalm=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return true;}};
function vuPaint(view,html){
  const box=document.createElement('div'),key=[tab,!!parent,state.current,tab==='dzis'?vu.page:''].join('|'),same=vuPaint.key===key&&tab==='dzis';
  box.innerHTML=html;vitaupLimit(box);
  if(same)vuMorphKids(view,box);
  else{
    view.replaceChildren(...box.childNodes);
    if(vuPaint.key&&view.animate&&!vuCalm())view.animate([{opacity:.2},{opacity:1}],{duration:150,easing:'ease-out'});
  }
  vuPaint.key=key;
}

/* ---------- dotyk ---------- */
function vuNat(){try{return window.Capacitor?.isNativePlatform?.()&&window.Capacitor.Plugins?.VitaUpNative||null;}catch(e){return null;}}
// kind: tap (lekko), ok (zapisane), alert (koniec czasu). iPhone nie zna navigator.vibrate.
function vuBuzz(kind='tap'){
  const p=vuNat();
  if(p){try{Promise.resolve(p.buzz({kind})).catch(()=>{});}catch(e){}return;}
  if(kind==='alert')try{navigator.vibrate?.([220,120,220]);}catch(e){}
}
const VU_BUZZ_OK=['water','toggle-meal','ki-close','ki-take','ki-start','ki-week','ki-letter','tr-end','word-keep'];
if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  // Bez tego nasłuchu iOS nie pokazuje stanu wciśnięcia przycisku.
  document.addEventListener('touchstart',()=>{},{passive:true});
  document.addEventListener('click',e=>{
    const t=e.target?.closest?.('button,summary,[data-vu-arc],[data-action],a[href]');if(!t||t.disabled)return;
    vuBuzz(t.type==='submit'&&t.form||VU_BUZZ_OK.includes(t.dataset?.vu)?'ok':'tap');
  },true);
}

/* ---------- „Mój dzień” i „Posiłki” w Swift ---------- */
const vuNatState={open:false,acts:[],last:''};
function vuNatColor(v){
  const s=String(v||'').trim(),m=/^rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(s);
  if(m)return '#'+m.slice(1,4).map(x=>Number(x).toString(16).padStart(2,'0')).join('');
  return /^#[0-9a-f]{6}$/i.test(s)?s:/^#[0-9a-f]{3}$/i.test(s)?'#'+[...s.slice(1)].map(x=>x+x).join(''):'';
}
// Swift dostaje gotowy opis ekranu. Zamiast akcji dostaje numer, a wykonuje ją zawsze kod aplikacji.
function vuNatDay(){
  const food=vu.page==='food',acts=[],reg=el=>acts.push({...el.dataset})-1,live=q=>{const el=document.querySelector('#view .vu-head '+q);return el?{label:el.textContent.trim(),act:acts.push({live:el})-1}:null;},box=html=>{const d=document.createElement('div');d.innerHTML=vuEn()?ZdsI18n.fragment(html):html;return d;},txt=el=>el?el.textContent.trim():'';
  const card=(key,html)=>{const r=box(html).firstElementChild;if(!r)return null;
    const b=[...r.querySelectorAll('button[data-vu]')],link=x=>!!x.closest('.vu-ki-links'),f=x=>({label:txt(x),act:reg(x)});
    return {key,small:txt(r.querySelector('small')),title:txt(r.querySelector('strong,h2,h3')),text:[...r.querySelectorAll('p')].map(txt).filter(Boolean).join('\n'),buttons:b.filter(x=>!link(x)).map(f),links:b.filter(link).map(f)};};
  const d=day(journalKey()),R=vuRingVals(d),css=getComputedStyle(document.body),v=n=>vuNatColor(css.getPropertyValue(n));
  const ring={food:'--vu-c-food',move:'--vu-c-move',water:'--vu-c-water',sleep:'--vu-c-sleep',grow:'--own-gr'},fall={food:'#45b39d',move:'#ff8a45',water:'#4ba9de',sleep:'#9a8cf0',grow:'#f2a0bf'};
  const go=page=>acts.push({vu:'page',page})-1;
  const wk=box(vuWeek()),turn=q=>{const b=wk.querySelector(q);return b&&!b.disabled?reg(b):-1;},week=[...wk.querySelectorAll('button:not(.vu-week-go)')].map(b=>({wd:txt(b.querySelector('small')),num:txt(b.querySelector('strong')),on:b.getAttribute('aria-pressed')==='true',off:b.disabled,ok:!!b.querySelector('.vu-day-ok'),act:reg(b)}));
  const plus=[...box(vuPlusWheel(false)).querySelectorAll('button[data-vu]')].map(b=>({label:txt(b),key:/vu-plus-(?!i\b)(\w+)/.exec(b.className)?.[1]||'food',act:reg(b)}));
  // Posiłki: czynności bierzemy z tych samych przycisków co zwykły ekran.
  const meals=!food?[]:[...box(vuFood()).querySelectorAll('.vu-meal')].map((el,i)=>{const [key,name,time]=MEALS[i],m=d.meals?.[key]||{},ph=photosOf(m)[0]?.src||'',b=[...el.querySelectorAll('button[data-vu]:not(.vu-meal-tap)')],tog=b.find(x=>x.dataset.vu==='toggle-meal');
    return {key,name:tr(name),time:state.mealTimes?.[key]||time,text:vuMealLabel(m,key).text,photo:/^data:image\/(?:jpeg|png|webp);base64,/i.test(ph)?ph:'',done:!!m.done,now:el.classList.contains('next'),has:!!(m.items?.length||photosOf(m).length),toggle:tog?reg(tog):-1,buttons:b.filter(x=>x!==tog).map(x=>({label:txt(x),act:reg(x)}))};});
  const day0={en:vuEn(),page:vu.page,notice:vu.notice?tr(vu.notice):'',kid:live('.vu-personal-kid'),gear:live('[data-action="open-settings"]'),add:go('add-meal'),dishes:acts.push({live:document.querySelector('#view [data-tab="przepisy"]')})-1,meals,name:cur().nick||cur().name||'',date:vuFormatDate(journalKey()),dark:document.documentElement.dataset.theme==='sport',score:R.h.score,level:vuLv().lv,levelAct:go('club'),lazyAct:go('lazy'),
    water:vuWater(d),goal:WATER_GOAL,waterAct:acts.push({vu:'water',delta:'1'})-1,
    colors:{bg:v('--own-bg'),card:v('--own-card'),ink:v('--own-ink'),mu:v('--own-mu'),line:v('--own-line'),accent:v('--own-ac'),deep:v('--own-dp'),head:v('--own-hd'),head2:v('--own-hd2'),grow:v('--own-gr')},
    prev:turn('.vu-week-go:not(.next)'),next:turn('.vu-week-go.next'),week,rings:R.vals.map((x,i)=>({key:x.key,label:tr(x.label),value:String(x.value),more:String(R.legend[i][2]),f:Math.max(0,Math.min(1,Number(x.f)||0)),color:v('--rc-'+x.key)||v(ring[x.key])||fall[x.key],act:go(x.page)})),plus,
    cards:food?[]:[card('train',vuTrEntry()),card('rest',vuTrRest()),card('grow',vuKiHome()),card('word',vuWordCard())].filter(x=>x&&x.title),
    tabs:[['home','Dziś'],['food','Posiłki'],['quick','Dodaj'],['club','Poziom'],['more','Więcej']].map(([k,l])=>({key:k,label:tr(l),act:go(k)}))};
  vuNatState.acts=acts;return JSON.stringify(day0);
}
function vuNatCan(){return !!vuNat()&&vuOwnPl();}
// Swift jest domyślny w osobistym profilu. Wybór „Zwykła wersja” pamięta ten telefon.
const VU_NAT_KEY='vitaup.swift.v1';
function vuNatPref(){try{return localStorage.getItem(VU_NAT_KEY)!=='0';}catch(e){return true;}}
function vuNatSetPref(on){try{localStorage.setItem(VU_NAT_KEY,on?'1':'0');}catch(e){}}
function vuNatWant(){return vuNatCan()&&vuNatPref()&&tab==='dzis'&&['home','food'].includes(vu.page)&&!vu.bubbleOpen&&!document.hidden&&!document.querySelector('.askbg');}
function vuNatSwitch(){vuNatSetPref(!vuNatPref());return vuNatPref()?vuGo('home'):render();}
// Po każdym odświeżeniu ekran Swift otwiera się, dostaje nowy stan albo zamyka, gdy akcja prowadzi gdzie indziej.
function vuNatSync(){
  const p=vuNat(),S=vuNatState;if(!p)return;const want=vuNatWant();
  if(S.open&&!want){S.open=false;Promise.resolve(p.closeDay()).catch(()=>{});return;}
  if(!want)return;
  const json=vuNatDay();
  if(S.open){if(json!==S.last){S.last=json;Promise.resolve(p.updateDay({json})).catch(()=>{});}return;}
  S.open=true;S.last=json;Promise.resolve(p.openDay({json})).catch(()=>{S.open=false;});
}
// Wywoływane przez Swift.
function vuNatAct(i){
  const d=vuNatState.acts[i];if(!vuNatState.open||!d)return;
  if(d.live)d.live.click();else vitaupSportClick({dataset:{...d}});
  vuNatSync();
}
// Aplikacja mogła odświeżyć się w tle, kiedy ekranu nie wolno było otworzyć.
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(vuNatSync,50);});
/* ---------- dźwięk i głos na iPhonie ---------- */
function vuNatSound(kind,n,strong,loud){const p=vuNat();if(!p)return false;Promise.resolve(p.sound({kind,n,strong,loud})).catch(()=>{});return true;}
function vuNatSpeak(text){const p=vuNat();if(!p)return false;Promise.resolve(text?p.speak({text,en:vuEn()}):p.hush()).catch(()=>{});return true;}
