/* 星野冒險｜© 2026 風風。保留所有權利。
 * 使用 Node.js 18+；不需要第三方套件。伺服器管理存檔、隨機種子及結算。
 * 注意：重演可攔截不合理的輸入與偽造結果，但不能辨別合法輸入是否由真人操作。 */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const E=require('../shared/engine.js'),ROOT=path.resolve(__dirname,'..'),DATA=path.resolve(process.env.STAR_DATA||path.join(__dirname,'data'));
fs.mkdirSync(DATA,{recursive:true});const FILE=path.join(DATA,'profiles.json');
let db={};try{db=JSON.parse(fs.readFileSync(FILE,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
function persist(){const tmp=FILE+'.tmp';fs.writeFileSync(tmp,JSON.stringify(db),{mode:0o600});fs.renameSync(tmp,FILE)}
const secret=()=>crypto.randomBytes(32).toString('hex'),hash=t=>crypto.createHash('sha256').update(t).digest('hex'),random=()=>crypto.randomInt(0,4294967296)/4294967296;
const rate=new Map();
function limited(key,max,seconds){const now=Date.now();let v=rate.get(key);if(!v||now>v.until)v={n:0,until:now+seconds*1000};v.n++;rate.set(key,v);return v.n>max}
setInterval(()=>{const now=Date.now();for(const [k,v] of rate)if(now>v.until)rate.delete(k)},60000).unref();
function respond(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body))}
function error(res,status,message){return respond(res,status,{error:message})}
function body(req){return new Promise((resolve,reject)=>{let chunks=[],bytes=0,done=false;req.on('data',c=>{if(done)return;bytes+=c.length;if(bytes>350000){done=true;reject(Error('請求超過限制'));req.resume()}else chunks.push(c)});req.on('end',()=>{if(done)return;try{const p=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');if(!p||Array.isArray(p)||typeof p!=='object')throw Error();resolve(p)}catch{reject(Error('無效 JSON'))}});req.on('error',reject)})}
function getSession(req){const m=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'');return m?db[hash(m[1])]:null}
function logRejected(code,session,detail=''){console.warn(JSON.stringify({time:new Date().toISOString(),event:'reject',code,account:session?.id||null,detail:String(detail).slice(0,120)}))}
function validRun(s,id){return s.active&&typeof id==='string'&&s.active.id===id&&Date.now()-s.active.issued<2*3600000}
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost'),p=url.pathname,ip=req.socket.remoteAddress||'none';
 if(p.startsWith('/api/')){
  if(limited(ip+':api',160,60))return error(res,429,'請稍後再試');
  if(req.method==='GET'&&p==='/api/status')return respond(res,200,{authoritative:true,version:'0.6',replay:true});
  if(req.method!=='POST')return error(res,405,'Method not allowed');
  if(req.headers.origin){const host=req.headers.host;try{if(new URL(req.headers.origin).host!==host)return error(res,403,'異常來源')}catch{return error(res,403,'異常來源')}}
  const data=await body(req);
  if(p==='/api/session'){
   let t=typeof data.token==='string'&&/^[a-f0-9]{64}$/.test(data.token)?data.token:null,s=t?db[hash(t)]:null;
   if(!s){if(limited(ip+':new',10,3600))return error(res,429,'建立存檔過於頻繁');t=secret();s={id:secret().slice(0,12),profile:E.newProfile(),active:null,lastResult:null};db[hash(t)]=s;persist()}
   return respond(res,200,{token:t,profile:s.profile,activeRun:s.active?.id||null});
  }
  const s=getSession(req);if(!s)return error(res,401,'請重新連線');
  if(limited(s.id+':api',100,60))return error(res,429,'操作太頻繁');
  if(s.active&&Date.now()-s.active.issued>=2*3600000){s.active=null;persist()}
  if(p==='/api/command'){
   if(s.active)return error(res,409,'冒險進行中，不能修改裝備');const r=E.command(s.profile,data,random);if(!r.ok)return error(res,400,r.message);persist();return respond(res,200,{profile:s.profile,message:r.message});
  }
  if(p==='/api/start'){
   const stage=data.stage,hero=data.hero;
   if(!Number.isInteger(stage)||stage<0||stage>s.profile.unlocked||!E.stages[stage]||!Number.isInteger(hero)||!E.heroes[hero]||hero!==s.profile.selected){logRejected('invalid-stage',s);return error(res,400,'未解鎖的關卡或職業')}
   if(s.active)return error(res,409,'已有尚未結算的冒險，請先放棄');
   const seed=crypto.randomBytes(4).readUInt32LE(0),id=secret();s.active={id,stage,hero,seed,issued:Date.now(),snapshot:E.clone(s.profile)};persist();
   return respond(res,200,{run:id,seed,profile:s.profile});
  }
  if(p==='/api/abandon'){if(!validRun(s,data.run))return error(res,409,'冒險已不存在');s.active=null;persist();return respond(res,200,{ok:true})}
  if(p==='/api/finish'){
   if(s.lastResult&&data.run===s.lastResult.id)return respond(res,200,{profile:s.profile,result:s.lastResult.result});
   if(!validRun(s,data.run)){logRejected('invalid-run',s);return error(res,409,'冒險憑證無效或已逾時')}
   if(limited(s.id+':replay',4,60))return error(res,429,'重演次數過多');
   const a=s.active;let battle;
   try{
    // 先快速驗證輸入總長、最短實際遊玩時間，再重演；任何額外傷害/金幣欄位都不採用。
    if(!Array.isArray(data.log)||data.log.length>20000)throw Error('輸入長度異常');
    let ticks=0;for(const x of data.log){if(!Array.isArray(x)||x.length!==2||!x.every(Number.isInteger)||x[1]<0||x[1]>900)throw Error('輸入格式異常');ticks+=x[1]}
    if(ticks>(E.stages[a.stage].duration+76)*30||ticks*1000/30>Date.now()-a.issued+1800)throw Error('戰鬥時間不合理');
    battle=E.replay(a.snapshot,a.stage,a.hero,a.seed,data.log);
   }catch(e){logRejected('replay-invalid',s,e.message);s.active=null;persist();return error(res,422,'驗證未通過：'+e.message)}
   // 切勿使用客戶端傳來的勝負、金錢、裝備或傷害；完全由伺服器重演資料產生。
   const result=E.settle(s.profile,battle,random);s.lastResult={id:a.id,result};s.active=null;persist();return respond(res,200,{profile:s.profile,result});
  }
  return error(res,404,'API 不存在');
 }
 // 靜態檔案僅允許指定的客戶端與素材；絕不提供 server/data 或其他路徑。
 if(req.method!=='GET'&&req.method!=='HEAD')return error(res,405,'Method not allowed');
 const pathname=p==='/'?'/index.html':p==='/client/'?'/client/index.html':p;
 const allowed=new Set(['/index.html','/client/index.html','/client/game.css','/client/game.js','/shared/engine.js','/assets/moon-sakura.jpg','/assets/battle-atlas.webp','/assets/hero-expansion.webp']);
 if(!allowed.has(pathname))return error(res,404,'Not found');
 const target=path.join(ROOT,pathname),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp'};
 const length=fs.statSync(target).size;res.writeHead(200,{'Content-Type':types[path.extname(target)],'Content-Length':length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"});
 if(req.method==='HEAD')return res.end();fs.createReadStream(target).pipe(res);
 }catch(e){console.error(e.message);if(!res.headersSent)error(res,400,'請求無法處理');else res.end()}
});
const port=Number(process.env.PORT||8080);server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('星野冒險驗證伺服器：http://'+(process.env.HOST||'127.0.0.1')+':'+port));
