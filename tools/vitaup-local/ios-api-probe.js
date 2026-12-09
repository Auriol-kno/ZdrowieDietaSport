(async()=>{
  let step='initialization';
  const wait=async fn=>{for(let n=0;n<200;n++){const v=fn();if(v)return v;await new Promise(r=>setTimeout(r,120));}throw Error(step);};
  const report=ok=>fetch('/probe-result',{method:'POST',body:JSON.stringify({ok,step})});
  try{
    const {stage,code}=await (await fetch('/probe-stage')).json();
    await wait(()=>vitaup.ready);
    if(stage===1){
      step='pairing with one-time code';
      await vitaupConnectPhone(code);
      await wait(()=>vitaup.connected && vitaup.deviceKey);
      step='write from meal card';
      window.prompt=()=> 'WK fixture';
      (await wait(()=>[...document.querySelectorAll('.meal button')].find(b=>b.textContent==='Dodaj wpis posiłku'))).click();
      await wait(()=>[...document.querySelectorAll('.itemname')].some(e=>e.textContent.includes('WK fixture')));
    }else{
      step='paired session after process restart';
      await wait(()=>vitaup.connected && vitaup.deviceKey);
      const member=state.meId,key=vitaup.deviceKey,date=journalKey();
      const entries=await ZdsSync.journalVersions(member,date,key);
      const it=entries.find(v=>v.name==='WK fixture');
      if(!it) throw Error(step);
      step='stale edit conflict';
      const op={p_day:date,p_item:it.item,p_previous:it.version,p_meal:it.meal,p_name:'WK updated',p_request:crypto.randomUUID()};
      await ZdsSync.journalChange(member,op,key);
      let conflict=false;
      try{await ZdsSync.journalChange(member,{...op,p_request:crypto.randomUUID(),p_name:'Stale'},key);}catch(e){conflict=e.code==='40001';}
      if(!conflict)throw Error(step);
      await vitaupLoad();render();
      step='child text and accessibility labels';
      const view=document.querySelector('#view');
      const labels=[...view.querySelectorAll('[aria-label],[aria-valuetext],[title],[alt]')].flatMap(e=>['aria-label','aria-valuetext','title','alt'].map(k=>e.getAttribute(k)||''));
      if(parent || /\d[\s\u00a0]*(kcal|calories|kilokalor)/i.test([view.innerText,...labels].join(' ')))throw Error(step);
    }
    await report(true);
  }catch{await report(false);}
})();
