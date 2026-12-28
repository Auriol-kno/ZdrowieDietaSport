'use strict';
/* Audyt angielskiego: każdy ekran rysujemy po polsku i po angielsku. Napis identyczny w obu wersjach jest podejrzany. */
const { chromium } = require('playwright');const { serve } = require('./demo-server');
// Nazwy własne, liczby z jednostką, źródła badań i słowa identyczne w obu językach.
const SAME=/^([\d ≈+·\/,.]*(min|kcal|zł|ml|h)([ ·\d]*kcal)?|https?:.*|NIH.*|.*\d{4};.*|AASM.*|AAP.*|REM|Air fryer|Thermomix TM6|Vita|Up|Mila!?|Ola!?|Maraton X|Aqua|Reporter|Quinoa|Kefir|\+ Kefir|\+ Espresso|Kiwi|Aronia|Oregano|Melon|Curry|Popcorn|Fanta|Sprite|Amarantus|▶ Start|Coins this week.*|Earned .*|.*\(\+5 zł each\)|.*zł for every.*|Piggy bank.*|To level: .*|VitaUp|MOTIVA|Studio|Nature|Premium|Zen|Universe|Judo|Start|Plan|PL|EN|Polski|English|Timer|min|kcal|Alex|Franek|Status|Demo|Import|Menu|Test|OK|Email|E-mail|Profil|Hasło|Legend|Rower)$/;
(async()=>{
  const s=serve({release:true});await new Promise(r=>s.listen(0,'127.0.0.1',r));const b=await chromium.launch({executablePath:process.env.CHROMIUM});
  const p=await b.newPage({viewport:{width:393,height:852},serviceWorkers:'block',locale:'pl-PL'});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(`http://127.0.0.1:${s.address().port}/`);await p.waitForFunction(()=>vitaup.ready);
  const grab=()=>p.evaluate(()=>{const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(n.parentElement.closest('script,style,.language-switch'))continue;const t=n.nodeValue.trim();if(/\p{L}{2,}/u.test(t))out.push(t);}
    document.querySelectorAll('[aria-label],[placeholder],[alt],[title]').forEach(e=>{for(const a of ['aria-label','placeholder','alt','title']){const t=(e.getAttribute(a)||'').trim();if(/\p{L}{2,}/u.test(t)&&!e.closest('.language-switch'))out.push('@'+t);}});return out;});
  const lang=async l=>{await p.evaluate(async l=>{await ZdsI18n.set(l);render();},l);await p.waitForTimeout(120);};
  const bad=new Map(),screens=[];
  const check=async(name,fn,arg)=>{
    try{await lang('pl');await p.evaluate(fn,arg);await p.waitForTimeout(80);const pl=await grab();await lang('en');await p.waitForTimeout(60);const en=await grab();const P=new Set(pl);
      for(const t of en){const x=t.replace(/^@/,'');if((P.has(t)||/[ąęłńśźżĄĘŁŃŚŹŻ]/.test(x))&&!SAME.test(x))bad.set(t,(bad.get(t)||new Set()).add(name));}screens.push(name);}
    catch(e){errs.push(name+': '+e.message.split('\n')[0]);}
  };
  await check('start',()=>render());
  for(const sel of ['[data-action="vitaup-show-login"]','[data-action="vitaup-local-start"]'])if(await p.locator(sel).count())await check('start '+sel,sel=>document.querySelector(sel)?.click(),sel);
  await p.evaluate(()=>{vitaupStartDemo();vitaup.demo=false;window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=true;state.fam={...state.fam,id:'t',role:'rodzic'};});
  const kid=()=>p.evaluate(()=>{setParent(false);state.current=state.profiles.find(x=>x.role==='dziecko').id;vuGo('home');});
  const own=()=>p.evaluate(()=>{state.current=state.meId;setParent(true);vitaupSportReset();state.current=state.meId;vuGo('home');});
  const pages=['home','food','add-meal','move','water','plan','progress','club','more','quick','sleep','timer','sleep-facts','calm','lazy','colors'];
  await kid();for(const g of pages)await check('dziecko '+g,g=>{vuGo(g);document.querySelectorAll('details').forEach(d=>d.open=true);},g);
  for(let i=0;i<4;i++)await check('dziecko lazy '+i,i=>{vu.lazy={i,n:0};vuGo('lazy');},i);
  for(const g of ['plan','przepisy','sprawdz','profile'])await check('dziecko tab '+g,g=>{tab=g;render();document.querySelectorAll('details').forEach(d=>d.open=true);},g);
  await own();for(const g of [...pages,'train','motiva','grow','grow-set','grow-road'])await check('rodzic '+g,g=>{tab='dzis';vuGo(g);},g);
  for(let i=0;i<4;i++)await check('rodzic lazy '+i,i=>{vu.lazy={i,n:i};vuGo('lazy');},i);
  const tr=(a,d={})=>`vuTrClick(${JSON.stringify(a)},${JSON.stringify({dataset:d})})`;
  await check('trening formularz',c=>{vuGo('train');eval(c);},tr('tr-new'));
  await check('trening zapisany',c=>eval(c),tr('tr-save'));
  await check('trening dzień',()=>{const iso=vuTrAdd(dayKey(),1);vuTrClick('tr-day',{dataset:{iso}});if(!vuTr.form)vuTrClick('tr-once',{dataset:{}});});
  await check('trening dodane',c=>eval(c),tr('tr-save'));
  await check('trening cel',c=>eval(c),tr('tr-goal'));
  await check('trening cel zapisany',()=>{const d=vuTrData();d.goal={name:'Maraton X',date:vuTrAdd(dayKey(),40)};vuTrSave(d);vuTr.goal=false;render();});
  await check('trening dziś',()=>{const d=vuTrData();d.plan.push({id:'q',kind:'Rower',days:[0,1,2,3,4,5,6],time:'00:01',min:30,from:dayKey()});vuTrSave(d);vuTr.move=true;render();});
  await check('dzień z treningiem',()=>vuGo('home'));
  await check('trening sesja',()=>{const x=vuTrNext();vuTrClick('tr-start',{dataset:{key:x.key}});});
  await check('trening koniec',()=>{const d=vuTrData();d.live.acc=40*60000;d.live.run=false;vuTrSave(d);vuTrClick('tr-end',{dataset:{}});});
  await check('po treningu',()=>vuGo('home'));await check('poziom',()=>vuGo('club'));
  await check('słowo',()=>{const k=dayKey()+'|'+state.meId;state.days[k]={...(state.days[k]||{}),water:8,activities:[{name:'Rower',min:50}],meals:{obiad:{done:true,items:[{name:'X'}]}}};vuTr.done=null;vuGo('home');});
  for(let i=0;i<5;i++)await check('rozwój nastrój '+i,i=>{const d=vuKiData();d.days[dayKey()]={m:i};d.since||=dayKey();vuKiSave(d);vuGo('grow');},i);
  for(let i=0;i<4;i++)for(let k=0;k<6;k++)await check(`rozwój krok ${i}.${k}`,([i,k])=>{const d=vuKiData();d.days[dayKey()]={m:k%2?0:3,n:i};vuKiSave(d);vuGo('grow');vuKi.k=k;render();},[i,k]);
  await check('rozwój wieczór',()=>vuKiClick('ki-take',{dataset:{}}));await check('rozwój dom',()=>vuGo('home'));
  for(let i=0;i<3;i++)await check('rozwój wynik '+i,i=>{vuGo('grow');const d=vuKiData();delete d.days[dayKey()].res;delete d.days[dayKey()].after;vuKiSave(d);vuKiClick('ki-res',{dataset:{i:String(i)}});},i);
  for(let i=0;i<3;i++)await check('rozwój po '+i,i=>{const d=vuKiData();delete d.days[dayKey()].after;vuKiSave(d);vuKiClick('ki-after',{dataset:{i:String(i)}});},i);
  await check('rozwój droga',()=>{const d=vuKiData();for(let k=1;k<6;k++)d.days[vuTrAdd(dayKey(),-k)]={m:4,n:1,took:true,res:k%3,step:'Weź trzy wolne oddechy.',after:1};d.since=vuTrAdd(dayKey(),-6);vuKiSave(d);vuGo('grow-road');});
  await check('rozwój ciężko',()=>{const d=vuKiData();d.days[dayKey()]={m:4,n:1};vuKiSave(d);vuGo('grow');});
  for(let i=0;i<6;i++)for(let o=0;o<2;o++)await check(`kierunek ${i}.${o}`,([i,o])=>{vuGo('grow-set');vuKi.set={d:i,o,rem:true};render();},[i,o]);
  await check('kierunek start',()=>{vuKi.set={d:0,o:0,rem:true};vuKiClick('ki-start',{dataset:{}});});await check('kierunek droga',()=>vuGo('grow-road'));
  for(const k of ['today','library','studio','mine'])await check('motiva '+k,k=>{vuGo('motiva');vuMotLoad();return new Promise(r=>setTimeout(()=>{vuMotUi.tab=k;vuMotUi.soft=vuMotUi.mean=true;render();r();},300));},k);
  await check('motiva refleksja',()=>{vuMotUi.tab='today';vuMotClick('mot-refl',{dataset:{}});});await check('motiva zapis',()=>vuMotClick('mot-finish',{dataset:{}}));
  for(const g of ['dzis','plan','przepisy','sprawdz','profile'])await check('panel tab '+g,g=>{tab=g;setTab='ust';render();document.querySelectorAll('details').forEach(d=>d.open=true);},g);
  await p.evaluate(()=>{state.current=state.profiles.find(x=>x.role==='dziecko').id;});
  for(const g of ['ust','pomiary','lekarz'])await check('panel '+g,g=>{tab='profile';setTab=g;render();document.querySelectorAll('details').forEach(d=>d.open=true);},g);
  for(const g of ['home','food','move','sleep'])await check('dziennik dziecka '+g,g=>{tab='dzis';vuGo(g);},g);
  await check('ustawienia lokalne',()=>{setParent(false);vitaup.local=true;tab='profile';render();document.querySelectorAll('details').forEach(d=>d.open=true);});
  await check('konto rodziny',()=>{vitaup.local=false;vitaup.demo=false;state.current=state.meId;setParent(false);tab='profile';render();document.querySelectorAll('details').forEach(d=>d.open=true);});
  console.log(`Ekrany: ${screens.length}, podejrzane napisy: ${bad.size}`);
  for(const [t,w] of bad)console.log(`${JSON.stringify(t).slice(0,300)}  ← ${[...w].slice(0,3).join(', ')}`);
  if(errs.length)console.log('BŁĘDY\n'+[...new Set(errs)].join('\n'));
  await b.close();process.exit(0);
})();
