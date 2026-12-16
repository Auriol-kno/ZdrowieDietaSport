'use strict';
// Po npm run build uruchom serwer .vitaup-web na 127.0.0.1:8765.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try{
    for(const mode of ['local','child','parent']){
      const p=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,serviceWorkers:'block'});
      p.setDefaultTimeout(3000);
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto('http://127.0.0.1:8765/');
      await p.waitForFunction(()=>vitaup.ready);
      await p.evaluate(async mode=>{
        await ZdsI18n.set('en');
        if(mode==='local')await vuStartLocal();
        else{
          vitaupStartDemo();vitaup.demo=false;window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=true;
          state.dayVersions={};state.reward={start:dayKey()};rw();
          if(mode==='child'){state.fam.role='dziecko';state.meId=state.current='demo-child';}
          else {setParent(true);state.current=state.meId;}
        }
        tab='profile';setTab='ust';render();
      },mode);
      await p.context().setOffline(true);
      const tap=selector=>p.locator(selector).first().tap();
      const sound='.vu-section[data-section=sounds]';
      for(const [lang,theme,width] of [['pl','blush',320],['en','sport',390]]){
        await p.setViewportSize({width,height:812});
        await p.evaluate(async ({lang,theme})=>{
          await ZdsI18n.set(lang);state.theme=theme;render();
        },{lang,theme});
        assert.equal(await p.locator('.vu-section[open]').count(),0);
        const keys=await p.locator('.vu-section').evaluateAll(nodes=>nodes.map(el=>el.dataset.section));
        assert.equal(new Set(keys).size,keys.length);
        assert.ok(keys.includes('privacy')&&keys.includes('sounds'),mode+' '+keys.join(','));
        assert.equal(await p.locator(sound+' summary').textContent(),lang==='pl'?'Dźwięki i przypomnienia':'Sounds and reminders');
        for(const key of keys){
          const section='.vu-section[data-section="'+key+'"]';
          await tap(section+'>summary');
          assert.equal(await p.locator(section+'[open]').count(),1,key);
          assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,mode+' '+key);
          await tap(section+'>summary');
        }
        if(mode==='local'){
          await tap('[data-section=name] summary');await p.locator('[name=name]').first().fill('Test');
        }
        await tap(sound+' summary');
        await tap('[data-vu=meal-alert][data-v=on]');
        await tap('[data-vu=meal-sound][data-v=gong]');
        await tap('[data-vu=sound][data-v=pik]');
        assert.equal(await p.locator(sound+'[open]').count(),1);
        assert.ok((await p.locator('[data-vu=sound-test] svg').boundingBox()).width<=24);
        assert.deepEqual(await p.evaluate(()=>[vuMealSound(),vuSound()]),['gong','pik']);
        await tap('[data-vu=meal-alert][data-v=off]');
        assert.equal(await p.locator('[data-vu=meal-sound]').count(),0);
        if(mode==='local'){
          assert.equal(await p.locator('[name=name]').first().inputValue(),'Test');
          await tap('[data-section=name] summary');
        }
        await tap(sound+' summary');
        await p.evaluate(()=>{tab='dzis';render();});
        assert.equal(await p.evaluate(()=>vuMealAlertOn()),false);
        if(mode==='parent')assert.equal(await p.evaluate(()=>localStorage.getItem(VU_PREF_KEY)),null);
        await p.evaluate(()=>{tab='profile';render();});
      }
      assert.deepEqual(errors,[]);console.log(mode,'PL/EN OK');await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
