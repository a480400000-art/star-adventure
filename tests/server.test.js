const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process'),net=require('node:net'),E=require('../shared/engine'),{simulate}=require('./simulation');
async function main(){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'star-test-'));const port=await new Promise(r=>{let n=net.createServer();n.listen(0,'127.0.0.1',()=>{const p=n.address().port;n.close(()=>r(p))})});let proc,cookie;
 async function start(){proc=spawn(process.execPath,[path.join(__dirname,'../server/server.js')],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',STAR_DATA:dir,STAR_DEVELOPER_USERNAME:'developer',STAR_DEVELOPER_PASSWORD:'only-test-secret-9348'}});await new Promise((resolve,reject)=>{let t=setTimeout(()=>reject(Error('server start timeout')),4000);proc.once('error',reject);proc.stdout.once('data',()=>{clearTimeout(t);resolve()})})}
 async function stop(){if(!proc||proc.exitCode!==null)return;await new Promise(r=>{proc.once('exit',r);proc.kill()})}
 async function request(endpoint,data,auth=true){let r=await fetch('http://127.0.0.1:'+port+'/api/'+endpoint,{method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(auth&&cookie?{Cookie:cookie}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{})});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,...await r.json()}}
 try{await start();assert((await request('status')).authoritative);assert.equal((await request('session',{},false)).status,401);
 let session=await request('register',{username:'tester',password:'player-pass-1234',role:'developer'},false);assert.equal(session.role,'player');assert.equal(session.profile.gold,150);
 const playerCookie=cookie;assert.equal((await request('dev',{op:'gold',role:'developer'})).status,403);assert.equal((await request('register',{username:'developer',password:'fake-password'},false)).status,409);
 assert.equal((await request('login',{username:'developer',password:'incorrect-123'},false)).status,401);
 const dev=await request('login',{username:'developer',password:'only-test-secret-9348'},false);assert.equal(dev.role,'developer');assert.equal((await request('dev',{op:'gold'})).profile.gold,10150);assert.equal((await request('dev',{op:'unlock'})).profile.unlocked,5);assert.equal((await request('dev',{op:'gear'})).profile.bag.filter(x=>x.rarity===3).length,5);const devCookie=cookie;
 await request('logout',{});cookie=devCookie;assert.equal((await request('dev',{op:'gold'})).status,401);
 cookie=playerCookie;session=await request('session',{});assert.equal(session.role,'player');assert.equal(session.profile.gold,150);assert.equal(session.profile.unlocked,0);
 console.log('PASS 註冊不可升權、密碼驗證、玩家 API 拒絕、開發者測試工具、帳號隔離、登出撤銷憑證');
 let r=await request('command',{type:'buy',quality:0,gold:1000000});assert.equal(r.status,200);assert.equal(r.profile.gold,80);assert.equal(r.profile.bag.length,3);assert.equal((await request('start',{stage:5,hero:0})).status,400);
 let begin=await request('start',{stage:0,hero:0});assert.equal(begin.status,200);assert.equal((await request('command',{type:'hero',index:1})).status,409);
 let {log,s}=simulate(begin.profile,0,0,begin.seed);assert.equal((await request('finish',{run:begin.run,log})).status,422,'accelerated replay must fail');
 begin=await request('start',{stage:0,hero:0});({log,s}=simulate(begin.profile,0,0,begin.seed));
 // 僅在測試的獨立臨時資料庫中調整時間，模擬實際已過完一場冒險；正式 API 無此功能。
 await stop();let db=JSON.parse(fs.readFileSync(path.join(dir,'accounts-v1.json'),'utf8'));let entry=db.users.tester;entry.active.issued-=Math.ceil(s.t*1000)+1000;fs.writeFileSync(path.join(dir,'accounts-v1.json'),JSON.stringify(db));await start();
 let res=await request('finish',{run:begin.run,log,gold:999999,win:true,kills:999999,damage:99999});assert.equal(res.status,200);assert.equal(res.result.kills,s.p.kills);assert.equal(res.result.win,s.win);assert.equal(res.profile.gold,80+res.result.reward+res.result.overflow);let repeat=await request('finish',{run:begin.run,log});assert.equal(repeat.profile.gold,res.profile.gold);
 let file=await fetch('http://127.0.0.1:'+port+'/server/data/accounts-v1.json');assert.equal(file.status,404);let page=await fetch('http://127.0.0.1:'+port+'/client/');assert.equal(page.status,200);assert((await page.text()).includes('V0.6.1'));
 console.log('PASS 伺服器權威存檔、鎖關、金幣修改忽略、時間作弊拒絕、合法重演、重覆結算阻擋、私人資料路徑封鎖');
 }finally{await stop();fs.rmSync(dir,{recursive:true,force:true})}}
main().catch(e=>{console.error(e);process.exit(1)})
