// Mostek loopback przekazuje wyłącznie RPC do rzeczywistego PostgREST.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const {execFileSync}=require('node:child_process');
module.exports=async function runPhone(code) {
  let stage=1, finish, fail;
  const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
  const root=path.resolve('.vitaup-web');
  const server=http.createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://127.0.0.1:8765'), route=url.pathname;
      if(route.startsWith('/rest/v1/rpc/') && req.method==='POST') {
        const parts=[]; for await(const part of req) parts.push(part);
        const upstream=await fetch('http://127.0.0.1:29872'+route.slice(8),{method:'POST',headers:{'Content-Type':'application/json'},body:Buffer.concat(parts)});
        res.writeHead(upstream.status,{'Content-Type':'application/json'}); return res.end(Buffer.from(await upstream.arrayBuffer()));
      }
      if(route==='/probe-stage') return res.end(JSON.stringify({stage,code:stage===1?code:null}));
      if(route==='/probe-result' && req.method==='POST'){
        let body=''; for await(const chunk of req) body+=chunk;
        const result=JSON.parse(body);res.end();
        if(!result.ok) return fail(Error('WKWebView: '+String(result.step).slice(0,100)));
        if(stage===2){finish();return;}
        stage=2;
        setImmediate(()=>{try{sim('terminate');sim('launch');}catch(e){fail(e);}});
        return;
      }
      if(route==='/config.js') {res.setHeader('Content-Type','application/javascript');return res.end('window.ZDS_CONFIG={VITAUP:true,VITAUP_JOURNAL_WRITE:true,SUPABASE_URL:location.origin,SUPABASE_ANON_KEY:"sb_publishable_fixture"};');}
      const filename=route==='/probe.js'?path.join(__dirname,'ios-api-probe.js'):path.resolve(root,'.'+(route==='/'?'/index.html':route));
      if(route!=='/probe.js' && !filename.startsWith(root+path.sep)) return res.writeHead(404).end();
      const type=path.extname(filename);
      res.setHeader('Content-Type',({'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'})[type]||'application/octet-stream');
      if(!fs.existsSync(filename)) return res.writeHead(404).end();
      if(type==='.html')return res.end(fs.readFileSync(filename,'utf8').replace('</body>','<script src="/probe.js"></script></body>'));
      res.end(fs.readFileSync(filename));
    } catch(e){res.writeHead(500).end();fail(e);}
  });
  const sim=cmd=>execFileSync('xcrun',['simctl',cmd,'booted','pl.knoflow.vitaup'],{stdio:'ignore'});
  await new Promise((r,j)=>{server.once('error',j);server.listen(8765,'127.0.0.1',r);});
  const timer=setTimeout(()=>fail(Error('Timeout WKWebView, stage '+stage)),150000);
  try{try{sim('terminate');}catch{}sim('launch');await completed;}finally{clearTimeout(timer);server.closeAllConnections();server.close();}
};
