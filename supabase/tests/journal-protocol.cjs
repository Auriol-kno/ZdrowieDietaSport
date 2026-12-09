// Run against a disposable local cluster, from the repository root.
const { Client } = require('pg');
const { readFileSync } = require('node:fs');
const { randomUUID: uuid } = require('node:crypto');
const assert = require('node:assert/strict');
async function run() {
  const socket = process.argv[2];
  assert(socket && (socket.startsWith('/') || socket === '127.0.0.1'), 'Local PostgreSQL required');
  const db = 'journal_test_' + uuid().replaceAll('-', '');
  const clients = [];
  async function connect(database) {
    const client = new Client({host: socket, database, port: Number(process.argv[3] || 5432), user: require('node:os').userInfo().username});
    await client.connect();
    clients.push(client);
    return client;
  }
  try {
    const admin = await connect('postgres');
    await admin.query('create database ' + db);
    const owner = await connect(db);
    const sql = (path) => owner.query(readFileSync('supabase/' + path, 'utf8'));
    const up = async () => { await sql('vitaup/journal-protocol.sql'); await sql('vitaup/journal-device.sql'); };
    const down = () => sql('vitaup/journal-rollback.sql');
    await sql('tests/stub_supabase.sql');
    await sql('schema.sql');
    await sql('vitaup/parowanie-dziecka.sql');
    await up();
    await down();
    await up();
    const actor = uuid(), family = uuid(), member = uuid(), item = uuid(), request = uuid();
    await owner.query('insert into auth.users(id) values($1)',[actor]);
    await owner.query("insert into families(id,name) values($1,'Test')",[family]);
    await owner.query("insert into members(id,family_id,user_id,name,role) values($1,$2,$3,'Fixture','dziecko')",[member,family,actor]);
    async function login() {
      const c = await connect(db);
      await c.query('set role authenticated');
      await c.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
      return c;
    }
    const a=await login(), b=await login();
    const legacy = () => b.query("insert into day_logs(member_id,day,data) values($1,'2026-01-03',$2) on conflict(member_id,day) do update set data=excluded.data",[member,{water:2}]);
    const change = (c,meal,id,prev,name,req) => c.query("select vitaup_meal_change($1,'2026-01-03',$2,$3,$4,$5,$6)",[member,meal,id,prev,name,req]);
    const add = () => change(a,'obiad',item,null,'Soup',request);
    await legacy();
    await assert.rejects(add(),{code:'42501'});
    await owner.query('grant execute on function vitaup_meal_change(uuid,date,text,uuid,uuid,text,uuid) to authenticated');
    await Promise.all([add(),change(b,'kolacja',uuid(),null,'Toast',uuid())]);
    await assert.rejects(legacy(),{code:'40001'});
    await add();
    const edits=await Promise.allSettled(['Apple','Pear'].map((name,i)=>change(i?a:b,'obiad',item,request,name,uuid())));
    assert.equal(edits.filter(x=>x.status==='fulfilled').length,1);
    assert.equal(edits.find(x=>x.status==='rejected').reason.code,'40001');
    const read=async()=> (await owner.query('select data from day_logs where member_id=$1',[member])).rows[0].data;
    const saved=await read();
    assert.equal(saved.water,2);
    assert.equal(saved.meals.obiad.items.length,1);
    assert.equal(saved.meals.kolacja.items.length,1);
    await b.query("select set_config('request.jwt.claim.sub',$1,false)",[uuid()]);
    await assert.rejects(change(b,'ii',uuid(),null,'Foreign',uuid()),{code:'42501'});
    if (process.env.POSTGREST_BIN) {
      await require('./journal-http.cjs')({owner,db,actor,member,item,saved,port:Number(process.argv[3])});
    }
    const beforeRollback = await read();
    await down();
    assert.deepEqual(await read(),beforeRollback);
    await assert.rejects(a.query('delete from day_logs where member_id=$1',[member]),{code:'40001'});
    console.log('PASS', (await owner.query('show server_version')).rows[0], db);
  } finally { await Promise.all(clients.map(c=>c.end())); }
}
run().catch(e=>{ console.error(e);process.exitCode=1; });
