const {spawn} = require('node:child_process');
const {randomBytes,randomUUID,createHmac} = require('node:crypto');
const assert = require('node:assert/strict');
module.exports = async ({owner,db,actor,member,item,saved,port}) => {
  const secret=randomBytes(48).toString('hex'), key=randomBytes(32).toString('hex');
  const api='http://127.0.0.1:29872';
  await owner.query("insert into vitaup_child_devices(key_hash, member_id,family_id,expires_at) select sha256(convert_to($1,'UTF8')),id,family_id,now()+interval '1 hour' from members where id=$2",[key,member]);
  await owner.query('grant execute on function vitaup_device_meal(text,date,text,uuid,uuid,text,uuid),vitaup_meal_versions(uuid,date,text) to anon, authenticated');
  await owner.query("create or replace function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$");
  await owner.query(require('node:fs').readFileSync('supabase/tests/journal-restore-fixture.sql','utf8'));
  const parentId=randomUUID();
  await owner.query('insert into auth.users(id) values($1)',[parentId]);
  await owner.query("insert into members(user_id,family_id,name,role) select $1,family_id,'Backup tester','rodzic' from members where id=$2",[parentId,member]);
  const binary=spawn(process.env.POSTGREST_BIN,[],{env:{PATH:process.env.PATH,
    PGRST_DB_URI:'postgresql://'+require('node:os').userInfo().username+'@127.0.0.1:'+port+'/'+db,
    PGRST_DB_ANON_ROLE:'anon',PGRST_SERVER_HOST:'127.0.0.1',PGRST_SERVER_PORT:'29872',PGRST_JWT_SECRET:secret},stdio:'ignore'});
  const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const payload=enc({alg:'HS256',typ:'JWT'})+'.'+enc({role:'authenticated',sub:actor});
  const token=payload+'.'+createHmac('sha256',secret).update(payload).digest('base64url');
  const post=(path,body,headers={})=>fetch(api+'/'+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  const rpc=(name,body)=>post('rpc/'+name,body);
  try {
    for(let n=0;n<80;n++){try{if((await fetch(api)).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
    await owner.query("update day_logs set data=jsonb_set(data,'{meals,obiad,items,0,kcal}','321') where member_id=$1",[member]);
    const snapshot=await rpc('vitaup_read_child_device',{p_key:key});
    assert.equal(snapshot.status,200);
    const safe=await snapshot.json();
    assert(!JSON.stringify(safe).includes('kcal'));
    assert.equal(safe.journal[0].data.meals.obiad.items.length,1);
    // Supabase Gateway wstawia prefiks /rest/v1, samodzielny PostgREST obsługuje /.
    const realFetch=global.fetch;
    const clientFetch=(url,opts)=>realFetch(String(url).replace(api+'/rest/v1/',api+'/'),opts);
    const config={SUPABASE_URL:api,SUPABASE_ANON_KEY:'sb_publishable_fixture',VITAUP_JOURNAL_WRITE:true};
    global.window={ZDS_CONFIG:config};
    global.VitaUpData=require('../../vitaup-data.js');
    const sync=require('../../sync.js');
    const {PostgrestClient}=require('@supabase/postgrest-js');
    sync._setClient(new PostgrestClient(api,{headers:{Authorization:'Bearer '+token}}));
    const family=(await owner.query('select family_id from members where id=$1',[member])).rows[0].family_id;
    const localKey='2026-01-03|fixture';
    const st={profiles:[{id:'fixture',name:'Fixture',role:'dziecko',remoteId:member}],current:'fixture',synced:{},days:{[localKey]:{water:7,u:1,meals:{}}}};
    await assert.rejects(sync.syncAll(family,'dziecko',{state:st,mkId:randomUUID}),e=>e.journalDraft?.row.data.water===7);
    assert.equal(st.days[localKey].water,7);
    const args={p_member:member,p_day:'2026-01-03',p_key:key};
    const read=await rpc('vitaup_meal_versions',args);
    assert.equal(read.status,200);
    const entries=await read.json(), entry=entries.find(e=>e.item===item);
    assert.equal(entry.name,saved.meals.obiad.items[0].name);
    assert.deepEqual(Object.keys(entry).sort(),['item','meal','name','version']);
    const add={p_key:key,p_day:args.p_day,p_meal:'ii',p_item:randomUUID(),p_previous:null,p_name:'Fruit',p_request:randomUUID()};
    global.fetch=clientFetch;
    try {
      const {p_key,...change}=add;
      await sync.journalChange(member,change,key);
      await sync.journalChange(member,change,key);
      assert((await sync.journalVersions(member,args.p_day,key)).some(x=>x.version===change.p_request));
    } finally { global.fetch=realFetch; }
    const again=await (await rpc('vitaup_meal_versions',args)).json();
    assert.equal(again.filter(e=>e.item===add.p_item && e.version===add.p_request).length,1);
    const parentPayload=enc({alg:'HS256',typ:'JWT'})+'.'+enc({role:'authenticated',sub:parentId});
    const parentToken=parentPayload+'.'+createHmac('sha256',secret).update(parentPayload).digest('base64url');
    const parentRpc=(name,body)=>post('rpc/'+name,body,{Authorization:'Bearer '+parentToken});
    const exported=async()=>{const r=await parentRpc('fixture_export',{fid:family});assert(r.ok);return r.json();};
    await owner.query("insert into family_data(family_id,key,data) values($1,'plan',$2)",[family,{'meal':['Synthetic soup']}]);
    const original=await exported();
    assert(!(await post('rpc/fixture_export',{fid:family},{Authorization:'Bearer '+token})).ok);
    const later={...add,p_meal:'przekaska',p_name:'Restore fixture',p_item:randomUUID(),p_request:randomUUID()};
    assert((await rpc('vitaup_device_meal',later)).ok);
    await owner.query("update family_data set data=$2 where family_id=$1 and key='plan'",[family,{'meal':['Synthetic bread']}]);
    const updated=await exported();
    const restore=(archive,preview,file=archive.file)=>parentRpc('fixture_restore',{fid:family,backup_id:archive.id,file,preview_id:preview});
    assert(!(await restore(original,original.id)).ok);
    assert(!(await restore(original,updated.id,{...original.file,format:2})).ok);
    assert.deepEqual((await exported()).file,updated.file);
    const preview=await (await restore(original,null)).json();
    // Błąd po usunięciu dni, przy odtwarzaniu wersji: cała transakcja musi się wycofać.
    await owner.query("create function vitaup_journal.test_abort() returns trigger language plpgsql as $$ begin raise exception 'Synthetic restore fault'; end $$; create trigger test_abort before insert on vitaup_journal.receipts for each row execute function vitaup_journal.test_abort()");
    assert(!(await restore(original,preview.id)).ok);
    assert.deepEqual((await exported()).file,updated.file);
    await owner.query('drop trigger test_abort on vitaup_journal.receipts; drop function vitaup_journal.test_abort()');
    const restored=await restore(original,preview.id);
    assert(restored.ok);
    const undo=await restored.json();
    assert.deepEqual((await exported()).file,original.file);
    assert.equal((await (await rpc('vitaup_device_meal',later)).json()).code,'40001');
    assert(!(await (await rpc('vitaup_meal_versions',args)).json()).some(e=>e.version===later.p_request));
    assert((await restore(undo,(await exported()).id)).ok);
    assert.deepEqual((await exported()).file,updated.file);
    console.log('PASS parent HTTP application journal restore and undo including receipt versions');
    if(process.env.VITAUP_IOS_API==='1'){
      const invitation=await parentRpc('vitaup_issue_child_code',{p_member_id:member});
      assert(invitation.ok);
      await require('../../tools/vitaup-local/ios-api.cjs')((await invitation.json()).code);
      console.log('PASS WKWebView real API pairing, meal, process restart, conflict, labels');
    }
    const legacy=await post('day_logs?on_conflict=member_id,day',{member_id:member,day:args.p_day,data:{water:1}},{Authorization:'Bearer '+token,Prefer:'resolution=merge-duplicates'});
    assert.equal((await legacy.json()).code,'40001');
    assert(!(await rpc('vitaup_meal_versions',{...args,p_member:randomUUID()})).ok);
    await owner.query('update vitaup_child_devices set revoked_at=now() where member_id=$1',[member]);
    assert(!(await rpc('vitaup_device_meal',add)).ok);
    console.log('PASS PostgREST: wersja, sparowane urządzenie, retry, konflikt ZDS, obcy profil i cofnięcie dostępu');
  } finally {binary.kill();}
};
