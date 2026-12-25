const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process'),net=require('node:net'),crypto=require('node:crypto'),E=require('../shared/engine'),{simulate}=require('./simulation');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'star-market-')),file=path.join(dir,'accounts-v1.json'),pw=()=>crypto.randomBytes(24).toString('hex'),devPassword=pw();
 const port=await new Promise(resolve=>{const l=net.createServer();l.listen(0,'127.0.0.1',()=>{const p=l.address().port;l.close(()=>resolve(p))})});let proc;
 async function start(){proc=spawn(process.execPath,[path.join(__dirname,'../server/server.js')],{env:{...process.env,HOST:'127.0.0.1',PORT:String(port),STAR_DATA:dir,STAR_DEVELOPER_USERNAME:'developer',STAR_DEVELOPER_PASSWORD:devPassword}});await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('start timeout')),5000);proc.once('error',reject);proc.stdout.once('data',()=>{clearTimeout(t);resolve()})})}
 async function stop(){if(proc&&proc.exitCode===null)await new Promise(r=>{proc.once('exit',r);proc.kill()})}
 const cookies={};
 async function call(who,endpoint,data){const res=await fetch('http://127.0.0.1:'+port+'/api/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(cookies[who]?{Cookie:cookies[who]}:{})},body:JSON.stringify(data)});if(res.headers.get('set-cookie'))cookies[who]=res.headers.get('set-cookie').split(';')[0];return {status:res.status,...await res.json()}}
 try{
  await start();for(const who of ['alice','bob','charlie'])assert.equal((await call(who,'register',{username:who,password:pw()})).status,200);
  let a=await call('alice','session',{});assert.equal((await call('alice','start',{stage:0,hero:0,tier:3,testTiers:true,cleared:[0]})).status,400);assert.equal((await call('alice','market',{type:'list',id:a.profile.equipped[0],price:100})).status,400);
  a=await call('alice','command',{type:'buy',quality:0});assert.equal(a.status,200);const item=a.profile.bag.at(-1);assert.equal(a.profile.gold,80);
  let listed=await call('alice','market',{type:'list',id:item.id,price:50,item:{...item,enhance:12,level:24},seller:'bob'});assert.equal(listed.status,200);let l=listed.market.listings.find(x=>x.own);assert.deepEqual(l.item,item);assert(!listed.profile.bag.some(x=>x.id===item.id));
  assert.equal((await call('bob','market',{type:'cancel',id:l.id})).status,400);
  assert.equal((await call('bob','market',{type:'buy',id:l.id,price:1})).status,400);
  assert.equal((await call('alice','market',{type:'buy',id:l.id,price:50})).status,400);
  const [b,c]=await Promise.all(['bob','charlie'].map(who=>call(who,'market',{type:'buy',id:l.id,price:50,cost:0,gold:999999})));
  assert.equal([b,c].filter(x=>x.status===200).length,1);assert.equal([b,c].filter(x=>x.status===400).length,1);
  const winner=b.status===200?'bob':'charlie',loser=winner==='bob'?'charlie':'bob',won=b.status===200?b:c;
  assert.equal(won.profile.gold,100);assert.equal((await call(loser,'session',{})).profile.gold,150);
  assert.deepEqual({...won.profile.bag.at(-1),id:item.id},item);
  a=await call('alice','market',{type:'view'});assert.equal(a.profile.gold,127);assert.equal(a.market.listings.length,0);assert.equal(a.market.history[0].proceeds,47);
  const bought=won.profile.bag.at(-1),relist=await call(winner,'market',{type:'list',id:bought.id,price:25});assert.equal(relist.status,200);l=relist.market.listings.find(x=>x.own);assert.equal((await call(loser,'market',{type:'cancel',id:l.id})).status,400);assert.equal((await call(winner,'market',{type:'cancel',id:l.id})).status,200);assert.equal((await call(winner,'market',{type:'cancel',id:l.id})).status,400);
  assert.equal((await call('developer','login',{username:'developer',password:devPassword})).role,'developer');
  assert.equal((await call('developer','dev',{op:'endgameGear'})).status,200);let dev=await call('developer','session',{});const gear=dev.profile.bag.at(-1);
  let isolation=await call('developer','market',{type:'list',id:gear.id,price:10});assert(isolation.sandbox);assert(isolation.market.listings.some(x=>x.own));assert.equal((await call('alice','market',{type:'view'})).market.listings.length,0);
  console.log('PASS 兩個買家同時下單僅成交一次、驗證權限與價格、原始詞條、5% 扣費、拒絕開發者測試裝備進正式市場');
  let startRun=await call('alice','start',{stage:0,hero:0,tier:0});assert.equal(startRun.status,200);assert.equal((await call('alice','market',{type:'list',id:'g1',price:100})).status,409);
  let sim=simulate(startRun.profile,0,0,startRun.seed,{tier:0,dash:true});assert(sim.s.win);
  await stop();let db=JSON.parse(fs.readFileSync(file,'utf8'));db.users.alice.active.issued-=Math.ceil(sim.s.t*1000)+1500;fs.writeFileSync(file,JSON.stringify(db));await start();
  let finish=await call('alice','finish',{run:startRun.run,log:sim.log,tier:3,itemLevel:24,loot:[gear],reward:9999999});assert.equal(finish.status,200);assert.equal(finish.result.tier,0);assert(finish.result.loot.every(it=>it.level===1));assert(finish.result.farmCount>0);
  assert.equal((await call('alice','start',{stage:0,hero:0,tier:2})).status,400);startRun=await call('alice','start',{stage:0,hero:0,tier:1});assert.equal(startRun.status,200);assert.equal((await call('alice','abandon',{run:startRun.run})).status,200);
  assert.equal((await call('alice','market',{type:'view'})).market.history.length,1);assert((await call('developer','market',{type:'view'})).market.listings.some(x=>x.own));
  console.log('PASS 伺服器重演決定裝等、拒絕偽造高難度資料、合法通關解鎖、交易與帳號資料重啟持久化');
 }finally{await stop();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exit(1)});
