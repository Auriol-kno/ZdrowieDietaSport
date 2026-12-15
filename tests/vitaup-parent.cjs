'use strict';
// Uruchom po npm run build z lokalnym serwerem .vitaup-web na porcie 8765.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
 for(const [width,height,theme] of [[390,844,'blush'],[430,932,'sport']]){
  const p=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.setDefaultTimeout(2500);
  await p.goto('http://127.0.0.1:8765/');
  await p.evaluate(theme=>{
    vitaupStartDemo();vitaup.demo=false;window.ZDS_CONFIG.VITAUP_FAMILY_WRITE=true;
    state.theme=theme;state.dayVersions={};state.fam.id='test';render();
  },theme);
  await p.context().setOffline(true);
  const click=s=>p.locator(s).first().click(),action=a=>click('[data-vu="'+a+'"]'),page=a=>click('[data-page="'+a+'"]');
  const read=()=>p.evaluate(()=>day());
  assert.equal(await p.locator('.vu-personal').count(),0);
  await p.evaluate(()=>{setParent(true);tab='profile';render()});
  await page('home');
  await p.evaluate(()=>openJournalDate('2025-01-03'));
  await page('water');await click('[data-delta="1"]');await click('[data-delta="1"]');await click('[data-delta="-1"]');
  assert.equal((await read()).water,1);
  await action('clear-water');await click('[data-ask="1"]');
  assert.equal((await read()).water,0);
  await page('home');await page('food');await action('meal');
  for(const name of ['Ryż','Kasza']){
    await p.locator('[name=dish]').first().fill(name);
    await click('[data-vu-form=meal] [type=submit]');
    assert.equal(Object.values((await read()).meals)[0].items[0].name,name);
    if(name==='Ryż')await action('edit-meal');
  }
  await action('remove-meal');await click('[data-ask="1"]');
  assert.deepEqual((await read()).meals,{});
  await page('home');await page('move');
  for(const min of [20,45]){
    await p.locator('#vu-duration-number').fill(String(min));
    await click('[data-vu-form=activity] [type=submit]');
    assert.equal((await read()).activities[0].min,min);
    if(min===20)await action('edit-activity');
  }
  await action('remove-activity');await click('[data-ask="1"]');
  assert.deepEqual((await read()).activities,[]);
  assert.deepEqual(await p.evaluate(()=>Object.keys(vuQueue())),['2025-01-03|demo-child']);
  assert.equal(await p.evaluate(()=>day(dayKey(),'demo-child').water),4);
  await p.evaluate(async()=>{
    Object.defineProperty(navigator,'onLine',{value:true});
    window.calls=[];
    ZdsSync.vitaUpWriteDay=async(member,date,expected,data)=>{
      window.calls.push([member,date,expected,data.water]);
      return {status:'saved',updated_at:'2025-01-04T00:00:00Z'};
    };
    await vuFlushPending();
  });
  assert.deepEqual(await p.evaluate(()=>window.calls),[['demo-child','2025-01-03',null,0]]);
  assert.deepEqual(await p.evaluate(()=>vuQueue()),{});
  assert.equal(await p.evaluate(()=>{
    vitaup.deviceKey='paired';const allowed=vuWritable();vitaup.deviceKey=null;return allowed;
  }),false);
  await click('[data-action=pick-profile][data-id=demo-parent]');
  await action('accent');await click('[data-color=rose]');
  assert.equal(await p.locator('.vu-personal.rose').count(),1);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log(width,await p.evaluate(()=>document.documentElement.dataset.theme),'OK');
  await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
