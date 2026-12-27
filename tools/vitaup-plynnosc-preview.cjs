'use strict';
// Podmiana zmian musi dawać to samo co pełne rysowanie: HTML, wartości pól i zachowane elementy kręgów. Uruchom po `npm run build`.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./demo-server');
(async()=>{
  const s=serve({release:true});await new Promise(r=>s.listen(0,'127.0.0.1',r));
  const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined}),p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block',locale:'pl-PL',timezoneId:'Europe/Warsaw'}),errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  try{
    await p.goto(`http://127.0.0.1:${s.address().port}/`);await p.waitForFunction(()=>vitaup.ready);
    await p.evaluate(()=>{vitaupStartDemo();vitaup.demo=false;window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=true;state.fam.id='t';state.reward={start:dayKey()};rw();render();});
    for(const own of [false,true]){
      if(own)await p.evaluate(()=>{setParent(true);vitaupSportReset();state.current=state.meId;vuGo('home');});
      const bad=await p.evaluate(()=>{
        const view=document.querySelector('#view'),snap=()=>view.innerHTML+'|'+JSON.stringify([...view.querySelectorAll('input,textarea,select')].map(e=>e.type==='checkbox'||e.type==='radio'?e.checked:e.value)),out=[];
        for(const g of ['home','food','add-meal','move','water','plan','sleep','timer','club','progress','more','quick','lazy','calm','sleep-facts','motiva','train','grow','grow-set','grow-read']){
          vuGo(g);const clean=(vuPaint.key='',render(),snap());
          // Ktoś coś wpisał i przyszło odświeżenie: wynik jak po pełnym rysowaniu.
          view.querySelectorAll('input:not([type=file]):not([type=checkbox]):not([type=radio]),textarea').forEach(e=>{try{e.value=e.type==='time'?'01:23':e.type==='date'?'2020-01-02':e.type==='number'||e.type==='range'?'7':'zmiana';}catch(x){}});
          view.querySelectorAll('input[type=checkbox]').forEach(e=>{e.checked=!e.checked;});view.querySelectorAll('select').forEach(e=>{e.selectedIndex=e.options.length-1;});
          render();const now=snap();if(now!==clean){vuPaint.key='';render();if(now!==snap())out.push(g);}
        }
        vuGo('home');return out;
      });
      assert.deepEqual(bad,[],'różnice po podmianie');
    }
    assert.equal(await p.evaluate(()=>{const e=document.querySelector('.vu-arc-water .vu-arc-fill');vitaupSportClick({dataset:{vu:'water',delta:'1'}});return e===document.querySelector('.vu-arc-water .vu-arc-fill');}),true,'krąg dopływa, bo zostaje ten sam element');
    assert.deepEqual(errs,[]);console.log('Podgląd płynności: OK');
  }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exit(1);});
