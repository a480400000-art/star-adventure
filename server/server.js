/* 星野冒險｜© 2026 風風。保留所有權利。
 * 使用 Node.js 18+；不需要第三方套件。伺服器管理存檔、隨機種子及結算。
 * 注意：重演可攔截不合理的輸入與偽造結果，但不能辨別合法輸入是否由真人操作。 */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const E=require('../shared/engine.js'),ROOT=path.resolve(__dirname,'..'),DATA=path.resolve(process.env.STAR_DATA||path.join(__dirname,'data'));
fs.mkdirSync(DATA,{recursive:true,mode:0o700});const FILE=path.join(DATA,'accounts-v1.json');
let db={users:{},sessions:{},market:E.newMarket()};try{db=JSON.parse(fs.readFileSync(FILE,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
if(!db.market)db.market=E.newMarket();
function persist(){const tmp=FILE+'.tmp';fs.writeFileSync(tmp,JSON.stringify(db),{mode:0o600});fs.renameSync(tmp,FILE)}
const secret=()=>crypto.randomBytes(32).toString('hex'),hash=t=>crypto.createHash('sha256').update(t).digest('hex'),random=()=>crypto.randomInt(0,4294967296)/4294967296;
const has=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const normalize=x=>typeof x==='string'?x.trim().toLowerCase():'';
const validUser=x=>/^[a-z0-9_]{3,24}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const validPassword=x=>typeof x==='string'&&x.length>=8&&x.length<=128;
function makeAccount(username,password,role){let salt=crypto.randomBytes(16).toString('hex');return {id:secret().slice(0,12),username,role,salt,passwordHash:crypto.scryptSync(password,salt,64).toString('hex'),profile:E.newProfile(),active:null,lastResult:null}}
function checkPassword(s,password){if(!validPassword(password))return false;let actual=crypto.scryptSync(password,s?.salt||'invalid-account-placeholder',64);return !!s&&crypto.timingSafeEqual(actual,Buffer.from(s.passwordHash,'hex'))}
const developerName=normalize(process.env.STAR_DEVELOPER_USERNAME||'developer'),developerPassword=process.env.STAR_DEVELOPER_PASSWORD;
if(!validUser(developerName))throw Error('STAR_DEVELOPER_USERNAME 格式錯誤');
if(developerPassword!==undefined){if(!validPassword(developerPassword))throw Error('STAR_DEVELOPER_PASSWORD 必須 8 至 128 字元');if(!has(db.users,developerName)){db.users[developerName]=makeAccount(developerName,developerPassword,'developer');persist()}else if(db.users[developerName].role!=='developer')throw Error('開發者帳號名稱已被一般玩家使用，禁止自動升權')}
const COOKIE='star_session',SESSION_MS=24*3600000;
const cookieFlags='; Path=/api; HttpOnly; SameSite=Strict'+(process.env.STAR_SECURE_COOKIE==='1'?'; Secure':'');
function sessionCookie(t){return COOKIE+'='+t+cookieFlags+'; Max-Age='+Math.floor(SESSION_MS/1000)}
function clearCookie(){return COOKIE+'='+cookieFlags+'; Max-Age=0'}
function readToken(req){const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));const t=cookie?.slice(COOKIE.length+1)||'';return /^[a-f0-9]{64}$/.test(t)?t:null}
function getSession(req){const t=readToken(req),key=t?hash(t):null,v=key&&db.sessions[key];if(!v||v.expires<=Date.now()||!has(db.users,v.username))return null;return db.users[v.username]}
function publicSession(s){return {username:s.username,role:s.role,profile:s.profile,activeRun:s.active?.id||null}}
function issueSession(req,res,s){const old=readToken(req);if(old)delete db.sessions[hash(old)];const t=secret();for(const [key,v] of Object.entries(db.sessions))if(v.expires<=Date.now())delete db.sessions[key];db.sessions[hash(t)]={username:s.username,expires:Date.now()+SESSION_MS};persist();res.setHeader('Set-Cookie',sessionCookie(t));return respond(res,200,publicSession(s))}
const rate=new Map();
function limited(key,max,seconds){const now=Date.now();let v=rate.get(key);if(!v||now>v.until)v={n:0,until:now+seconds*1000};v.n++;rate.set(key,v);return v.n>max}
setInterval(()=>{const now=Date.now();for(const [k,v] of rate)if(now>v.until)rate.delete(k)},60000).unref();
function respond(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body))}
function error(res,status,message){return respond(res,status,{error:message})}
function body(req){return new Promise((resolve,reject)=>{let chunks=[],bytes=0,done=false;req.on('data',c=>{if(done)return;bytes+=c.length;if(bytes>350000){done=true;reject(Error('請求超過限制'));req.resume()}else chunks.push(c)});req.on('end',()=>{if(done)return;try{const p=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');if(!p||Array.isArray(p)||typeof p!=='object')throw Error();resolve(p)}catch{reject(Error('無效 JSON'))}});req.on('error',reject)})}
function logRejected(code,session,detail=''){console.warn(JSON.stringify({time:new Date().toISOString(),event:'reject',code,account:session?.id||null,detail:String(detail).slice(0,120)}))}
function validRun(s,id){return s.active&&typeof id==='string'&&s.active.id===id&&Date.now()-s.active.issued<2*3600000}
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost'),p=url.pathname,ip=req.socket.remoteAddress||'none';
 if(p.startsWith('/api/')){
  if(limited(ip+':api',160,60))return error(res,429,'請稍後再試');
  if(req.method==='GET'&&p==='/api/status')return respond(res,200,{authoritative:true,version:E.VERSION,replay:true,accounts:true,market:true});
  if(req.method!=='POST')return error(res,405,'Method not allowed');
  if(req.headers['sec-fetch-site']==='cross-site')return error(res,403,'異常來源');
  if(req.headers.origin){const host=req.headers.host;try{if(new URL(req.headers.origin).host!==host)return error(res,403,'異常來源')}catch{return error(res,403,'異常來源')}}
  const data=await body(req);
  if(p==='/api/register'||p==='/api/login'){
   if(limited(ip+':auth',12,300))return error(res,429,'登入嘗試過於頻繁，請稍後再試');
   const username=normalize(data.username),password=data.password;
   if(!validUser(username)||!validPassword(password))return error(res,400,'帳號 3–24 位英數或底線，密碼 8–128 字元');
   if(p==='/api/register'){
    if(username===developerName||username==='developer'||has(db.users,username))return error(res,409,'此帳號不可使用');
    if(limited(ip+':register',8,3600))return error(res,429,'註冊過於頻繁');
    // 無論客戶端傳來何種 role，註冊永遠只建立一般玩家。
    const s=makeAccount(username,password,'player');db.users[username]=s;return issueSession(req,res,s);
   }
   const s=has(db.users,username)?db.users[username]:null;
   if(!checkPassword(s,password)){logRejected('login-failed',null);return error(res,401,'帳號或密碼錯誤')}
   return issueSession(req,res,s);
  }
  if(p==='/api/logout'){const t=readToken(req);if(t){delete db.sessions[hash(t)];persist()}res.setHeader('Set-Cookie',clearCookie());return respond(res,200,{ok:true})}
  const s=getSession(req);if(!s)return error(res,401,'請先登入');
  if(p==='/api/session')return respond(res,200,publicSession(s));
  if(limited(s.id+':api',100,60))return error(res,429,'操作太頻繁');
  if(s.active&&Date.now()-s.active.issued>=2*3600000){s.active=null;persist()}
  if(p==='/api/dev'){
   if(s.role!=='developer'){logRejected('developer-permission-denied',s);return error(res,403,'只有開發者可以使用測試工具')}
   if(s.active)return error(res,409,'請先結束或放棄目前冒險');
   const r=E.developerCommand(s.profile,data.op,random);if(!r.ok)return error(res,400,r.message);
   console.info(JSON.stringify({time:new Date().toISOString(),event:'developer-test',account:s.id,op:data.op}));persist();return respond(res,200,{profile:s.profile,message:r.message});
  }
  if(p==='/api/market'){
   const sandbox=s.role==='developer',owner=sandbox?'developer':s.username;
   if(data.type==='view'){const m=sandbox?E.demoMarket(s.profile,owner):db.market;return respond(res,200,{profile:s.profile,market:E.marketView(m,owner),sandbox})}
   if(s.active)return error(res,409,'冒險進行中，不能交易');
   if(limited(s.id+':market',30,60))return error(res,429,'交易操作過於頻繁');
   const before=E.clone(s.profile),beforeMarket=E.clone(db.market);let seller=null,sellerBefore=null,r;
   if(sandbox)r=E.demoTrade(s.profile,owner,data);
   else if(data.type==='list')r=E.marketList(db.market,s.profile,owner,data.id,data.price);
   else if(data.type==='cancel')r=E.marketCancel(db.market,s.profile,owner,data.id);
   else if(data.type==='buy'){
    const listing=db.market.listings.find(l=>l.id===data.id);
    seller=listing&&has(db.users,listing.seller)?db.users[listing.seller]:null;
    if(!seller||seller.role!=='player')return error(res,400,'找不到商品或賣家');
    sellerBefore=E.clone(seller.profile);r=E.marketBuy(db.market,s.profile,owner,seller.profile,data.id,data.price);
   }else return error(res,400,'無效交易操作');
   if(!r.ok)return error(res,400,r.message);
   try{persist()}catch(e){s.profile=before;db.market=beforeMarket;if(seller&&seller!==s)seller.profile=sellerBefore;throw e}
   console.info(JSON.stringify({time:new Date().toISOString(),event:'market',account:s.id,op:data.type,sandbox,listing:data.id}));
   const m=sandbox?E.demoMarket(s.profile,owner):db.market;
   return respond(res,200,{profile:s.profile,market:E.marketView(m,owner),message:r.message,sandbox});
  }
  if(p==='/api/command'){
   if(s.active)return error(res,409,'冒險進行中，不能修改裝備');const r=E.command(s.profile,data,random);if(!r.ok)return error(res,400,r.message);persist();return respond(res,200,{profile:s.profile,message:r.message,...(r.refine?{refine:r.refine}:{}),...(r.sale?{sale:r.sale}:{})});
  }
  if(p==='/api/start'){
   const stage=data.stage,hero=data.hero,mode=data.mode===undefined?'normal':data.mode,tier=data.tier===undefined?0:data.tier;
   if(!E.tierUnlocked(s.profile,stage,tier)||!Number.isInteger(hero)||!E.heroes[hero]||hero!==s.profile.selected||!['normal','endless'].includes(mode)||(mode==='endless'&&(stage!==5||tier!==0))){logRejected('invalid-stage',s);return error(res,400,'未解鎖的關卡或職業')}
   if(s.active)return error(res,409,'已有尚未結算的冒險，請先放棄');
   const seed=crypto.randomBytes(4).readUInt32LE(0),id=secret();s.active={id,stage,hero,mode,tier,seed,issued:Date.now(),snapshot:E.clone(s.profile),version:E.VERSION};persist();
   return respond(res,200,{run:id,seed,profile:s.profile});
  }
  if(p==='/api/abandon'){if(!validRun(s,data.run))return error(res,409,'冒險已不存在');s.active=null;persist();return respond(res,200,{ok:true})}
  if(p==='/api/finish'){
   if(s.lastResult&&data.run===s.lastResult.id)return respond(res,200,{profile:s.profile,result:s.lastResult.result});
   if(!validRun(s,data.run)){logRejected('invalid-run',s);return error(res,409,'冒險憑證無效或已逾時')}
   if(limited(s.id+':replay',4,60))return error(res,429,'重演次數過多');
   const a=s.active;let battle;if(a.version!==E.VERSION){s.active=null;persist();return error(res,409,'版本更新，舊冒險無法重演，請重新挑戰')}
   try{
    // 先快速驗證輸入總長、最短實際遊玩時間，再重演；任何額外傷害/金幣欄位都不採用。
    if(!Array.isArray(data.log)||data.log.length>20000)throw Error('輸入長度異常');
    let ticks=0;for(const x of data.log){if(!Array.isArray(x)||x.length!==2||!x.every(Number.isInteger)||x[1]<0||x[1]>900||x[0]<0||(x[1]>0&&x[0]>E.MAX_INPUT))throw Error('輸入格式異常');ticks+=x[1]}
    if(ticks>(E.runLimit(a.stage,a.mode)+1)*30||ticks*1000/30>Date.now()-a.issued+1800)throw Error('戰鬥時間不合理');
    battle=E.replay(a.snapshot,a.stage,a.hero,a.seed,data.log,a.mode,a.tier??0);
   }catch(e){logRejected('replay-invalid',s,e.message);s.active=null;persist();return error(res,422,'驗證未通過：'+e.message)}
   // 切勿使用客戶端傳來的勝負、金錢、裝備或傷害；完全由伺服器重演資料產生。
   const result=E.settle(s.profile,battle,random);s.lastResult={id:a.id,result};s.active=null;persist();return respond(res,200,{profile:s.profile,result});
  }
  return error(res,404,'API 不存在');
 }
 // 靜態檔案僅允許指定的客戶端與素材；絕不提供 server/data 或其他路徑。
 if(req.method!=='GET'&&req.method!=='HEAD')return error(res,405,'Method not allowed');
 const pathname=p==='/'?'/index.html':p==='/client/'?'/client/index.html':p;
 const allowed=new Set(['/index.html','/client/index.html','/client/game.css','/client/game.js','/shared/engine.js','/assets/moon-sakura.jpg','/assets/battle-atlas.webp','/assets/hero-expansion.webp','/assets/stage-ground.webp','/assets/stage-props.webp','/assets/event-atlas.webp']);
 if(!allowed.has(pathname))return error(res,404,'Not found');
 const target=path.join(ROOT,pathname),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp'};
 const length=fs.statSync(target).size;res.writeHead(200,{'Content-Type':types[path.extname(target)],'Content-Length':length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"});
 if(req.method==='HEAD')return res.end();fs.createReadStream(target).pipe(res);
 }catch(e){console.error(e.message);if(!res.headersSent)error(res,400,'請求無法處理');else res.end()}
});
const port=Number(process.env.PORT||8080);server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('星野冒險驗證伺服器：http://'+(process.env.HOST||'127.0.0.1')+':'+port));
