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
    // Przewijanie palcem zaczęte na kole aktywności i zapis widoczny bez przewijania (część strony widoczna na iPhonie).
    for(const [w,h] of [[393,772],[320,568]]){
      const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,serviceWorkers:'block',locale:'pl-PL'}),q=await c.newPage();
      await q.goto(`http://127.0.0.1:${s.address().port}/`);await q.waitForFunction(()=>vitaup.ready);
      await q.evaluate(()=>{vitaupStartDemo();vitaup.demo=false;window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=true;state.fam.id='t';rw();setParent(true);vitaupSportReset();state.current=state.meId;state.theme='sport';vuGo('move');});
      for(const g of ['move','add-meal']){
        await q.evaluate(g=>vuGo(g),g);await q.waitForTimeout(250);
        const r=await q.evaluate(()=>{const x=document.querySelector('.vu-app form .vu-primary').getBoundingClientRect(),n=document.querySelector('nav').getBoundingClientRect(),card=document.querySelector('.vu-app form').getBoundingClientRect();return {gap:Math.round(n.top-x.bottom),top:x.top,out:[...document.querySelectorAll('.vu-app form :is(input:not([type=file]),select,button:not(.vu-dial-i))')].filter(e=>e.getBoundingClientRect().right>card.right+1).length};});
        assert.ok(r.gap>=0&&r.top>0,`${g} ${w}: zapis nad paskiem ${JSON.stringify(r)}`);assert.equal(r.out,0);
        if(process.env.OUT)await q.screenshot({path:`${process.env.OUT}/${g}-${w}.png`});
      }
      await q.evaluate(()=>vuGo('move'));const box=await q.locator('.vu-act-dial').boundingBox(),cdp=await c.newCDPSession(q);
      const px=box.x+box.width/2,py=Math.min(h-200,box.y+box.height/2),touch=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:px,y}]});
      await touch('touchStart',py);for(let i=1;i<=12;i++){await touch('touchMove',py-i*15);await q.waitForTimeout(16);}await touch('touchEnd');await q.waitForTimeout(250);
      assert.ok(await q.evaluate(()=>scrollY)>80,'koło aktywności przewija ekran');await c.close();
    }
    assert.deepEqual(errs,[]);console.log('Podgląd płynności: OK');
  }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exit(1);});
