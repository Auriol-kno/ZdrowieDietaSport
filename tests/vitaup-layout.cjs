'use strict';
// Po npm run build uruchom serwer .vitaup-web na 127.0.0.1:8765.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM});
  try {
    const p = await browser.newPage({isMobile:true,hasTouch:true,serviceWorkers:'block'});
    p.setDefaultTimeout(3000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto('http://127.0.0.1:8765/');
    await p.waitForFunction(()=>vitaup.ready);
    await p.addStyleTag({content:'* { animation:none!important; transition:none!important }'});
    await p.evaluate(async () => {
      await ZdsI18n.set('en');
      vitaupStartDemo();
      vitaup.demo=false;
      window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=true;
      state.dayVersions={};
      state.reward={start:dayKey()};
      rw();
      state.days={};
      // Stały zegar i fikcyjne dane, bez dostępu do ZDS.
      state.mealTimes={sniadanie:'07:00'};
      state.recipes=[{id:'sample',name:'Owsianka testowa'}];
    });
    await p.clock.setFixedTime(new Date(2026,11,16,6,52));
    await p.context().setOffline(true);
    for(const width of [320,375,390,430]){
      await p.setViewportSize({width,height:812});
      for(const lang of ['pl','en'])for(const theme of ['blush','sport']){
        const label=[width,lang,theme].join(' ');
        await p.evaluate(async ({lang,theme})=>{
          await ZdsI18n.set(lang);state.theme=theme;
          setParent(true);state.current=state.meId;vitaupSportReset();vuGo('home');
        },{lang,theme});
        for(const child of [false,true]){
          if(child)await p.evaluate(()=>{
            setParent(false);state.current='demo-child';vitaupSportReset();vuGo('home');
          });
          await p.locator('.vu-cap').tap();
          const field=p.locator('.vu-bubble-field');
          await field.fill('Ow');
          await p.locator('.vu-bubble-wrap .vu-sugg').waitFor();
          const ok=await p.evaluate(()=>{
            const rect=s=>document.querySelector(s).getBoundingClientRect();
            const btn=rect('.vu-bubble-x'),icon=rect('.vu-bubble-x svg'),circle=rect('.vu-bubble');
            const x=btn.x+btn.width/2,y=btn.y+btn.height/2;
            const distance=Math.hypot(x-circle.x-circle.width/2,y-circle.y-circle.height/2);
            return distance>circle.width/2+btn.width/2 && btn.width>=44 && btn.height>=44 &&
              Math.abs(x-icon.x-icon.width/2)<1 && Math.abs(y-icon.y-icon.height/2)<1 &&
              [[0,0],[17,0],[-17,0],[0,17],[0,-17]].every(([dx,dy])=>
                document.elementFromPoint(x+dx,y+dy)?.closest('.vu-bubble-x')) &&
              rect('.vu-bubble-wrap .vu-sugg').top>circle.bottom &&
              rect('.vu-bubble-cta').top>rect('.vu-bubble-field').bottom;
          });
          assert.ok(ok,label+' · pozycja i obszar dotyku');
          await p.locator('.vu-bubble-x').tap();
          assert.equal(await p.locator('.vu-bubble-wrap,.vu-cap').count(),0,label);
          assert.deepEqual(await p.evaluate(()=>day().meals),{},label);
        }
        const issues=await p.evaluate(()=>{
          setParent(true);state.current=state.meId;vitaupSportReset();
          const issues=[];
          for(const page of ['home','food','move','water','quick','club','more','progress','add-meal','plan','timer','interwaly','sleep','profile','sounds']){
            if(page==='profile'){tab='profile';render();}
            else if(page==='sounds'){document.querySelector('[data-section="sounds"]').open=true;}
            else if(page==='interwaly'){vuTm.mode='interwaly';vuGo('timer');}
            else {vuTm.mode='stoper';vuGo(page);}
            if(document.documentElement.scrollWidth>innerWidth+1)issues.push(page);
            for(const el of document.querySelectorAll('#view button, #view input, .tabs button')){
              const r=el.getBoundingClientRect();
              if(r.width && (r.left < -1 || r.right > innerWidth+1))issues.push(page+' '+el.className);
            }
            const tabs=[...document.querySelectorAll('.vu-parent .tabsseg button')];
            for(const [i,t] of tabs.entries()){
              const a=t.getBoundingClientRect();
              for(const next of tabs.slice(i+1)){
                const b=next.getBoundingClientRect();
                if(a.right>b.left && a.bottom>b.top)issues.push('tabs');
              }
            }
          }
          return issues;
        });
        assert.deepEqual(issues,[],label);
      }
    }
    await p.evaluate(()=>{vitaupSportReset();vuGo('home');});
    await p.locator('.vu-cap').tap();
    await p.locator('.vu-bubble-field').fill('Ow');
    const first=p.locator('.vu-bubble-wrap .vu-sugg button').first();
    const dish=await first.innerText();
    await first.tap();
    assert.equal(await p.locator('.vu-bubble-field').inputValue(),dish);
    await p.locator('.vu-bubble-cta').tap();
    await p.locator('.vu-bubble').waitFor({state:'detached'});
    assert.equal(await p.evaluate(()=>day().meals.sniadanie.items[0].name),dish);
    assert.deepEqual(await p.evaluate(()=>day(dayKey(),'demo-child').meals),{});
    assert.deepEqual(errors,[]);
    console.log('VitaUp: 32 próby zamknięcia i 240 kontroli układu — OK');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
