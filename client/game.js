/* 星野冒險 V0.6.2｜© 2026 風風，保留所有權利。
 * 客戶端只負責介面、輸入與畫面；線上模式的金幣、裝備及通關由伺服器重演結算。
 * GitHub Pages 沒有 Node.js 後端，因此預設為本機單人版；不能拿本機存檔參加伺服器驗證。 */
'use strict';
const E=StarEngine,$=id=>document.getElementById(id),c=$('c'),g=c.getContext('2d');
const PLAYER_KEY='star_v06_profile',DEV_KEY='star_v061_developer_profile';
let profile=E.newProfile(),tab='guild',online=false,role='',username='',loggedIn=false,demoAvailable=false,busy=false,run=null,runToken='',log=[],townMessage='',settlement=null,paused=false,settling=false,selectedStage=0,saveOK=true,recoverRun='';
let W=320,H=240,keys={},pointer=null,joy={x:0,y:0,dx:0,dy:0},last=performance.now(),acc=0,clock=0,hudAt=0;
const escapeHTML=s=>String(s).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
function save(){if(online||!loggedIn)return;try{localStorage.setItem(role==='developer'?DEV_KEY:PLAYER_KEY,JSON.stringify(profile))}catch{saveOK=false}}
async function api(path,data){const opt={method:data===undefined?'GET':'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'}};if(data!==undefined)opt.body=JSON.stringify(data);const res=await fetch('/api/'+path,opt);const out=await res.json();if(!res.ok)throw Error(out.error||'伺服器無法完成操作');return out}
function enter(session){profile=session.profile;role=session.role;username=session.username;recoverRun=session.activeRun||'';loggedIn=true;tab='guild';show('menu');renderTown('歡迎回來，'+username+'。')}
function demoLogin(which){if(!demoAvailable||online||loggedIn||!['player','developer'].includes(which))return;let p=E.newProfile();saveOK=true;try{const old=JSON.parse(localStorage.getItem(which==='developer'?DEV_KEY:PLAYER_KEY));if(E.validProfile(old))p=old;if(which==='player')p.best=Math.max(p.best,Number(localStorage.getItem('star_best_v03'))||0)}catch{}enter({profile:p,role:which,username:which==='developer'?'開發者 Demo':'一般玩家 Demo'});save()}
function loginScreen(message=''){loggedIn=false;role='';username='';run=null;recoverRun='';release();$('hud').style.display='none';$('tip').style.display='none';$('toast').textContent='';show('login');$('loginNote').textContent=message}
async function connect(){if(busy)return;loginScreen();$('demoAccounts').hidden=true;$('loginForm').hidden=true;$('retryConnection').hidden=true;
 if(location.hostname.endsWith('.github.io')||location.protocol==='file:'){demoAvailable=true;online=false;$('loginTitle').textContent='選擇測試帳號';$('loginDescription').textContent='無需密碼的本機試玩，隨時切換兩種權限。';$('demoAccounts').hidden=false;return}
 busy=true;try{const flag=await api('status');if(!flag.authoritative||!flag.accounts)throw Error('伺服器版本不相容');online=true;demoAvailable=false;$('loginTitle').textContent='登入冒險者帳號';$('loginDescription').textContent='伺服器帳號與雲端存檔。開發者需由管理者建立。';$('loginForm').hidden=false;try{const r=await api('session',{});enter(r)}catch{}}catch{online=false;demoAvailable=false;$('loginDescription').textContent='無法連線到帳號伺服器。';$('retryConnection').hidden=false}finally{busy=false}
}
$('demoPlayer').addEventListener('click',()=>demoLogin('player'));$('demoDeveloper').addEventListener('click',()=>demoLogin('developer'));$('retryConnection').addEventListener('click',connect);
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(!online||busy)return;busy=true;$('loginNote').textContent='驗證中…';try{const mode=e.submitter?.dataset.mode==='register'?'register':'login',r=await api(mode,{username:$('username').value,password:$('password').value});$('password').value='';enter(r)}catch(e){$('loginNote').textContent=e.message}finally{busy=false}});
$('logoutBtn').addEventListener('click',async()=>{if(busy||run)return;busy=true;try{if(online)await api('logout',{});else save();loginScreen('已登出。')}catch(e){renderTown(e.message)}finally{busy=false}});
async function devCommand(op){if(!loggedIn||role!=='developer'||busy||run)return;busy=true;try{let r;if(online){r=await api('dev',{op});profile=r.profile}else{r=E.developerCommand(profile,op);if(r.ok)save()}renderTown(r.message)}catch(e){renderTown(e.message)}finally{busy=false}}
const oldAtlas=new Image(),newAtlas=new Image(),groundAtlas=new Image(),propAtlas=new Image();oldAtlas.src='../assets/battle-atlas.webp?v=051';newAtlas.src='../assets/hero-expansion.webp?v=060';groundAtlas.src='../assets/stage-ground.webp?v=062';propAtlas.src='../assets/stage-props.webp?v=062';const ready=(a,n)=>a.complete&&a.naturalWidth===n;
function sprite(i){let isNew=i>=3,j=isNew?i-3:i,n=isNew?2:3;return '<span aria-hidden="true" class="sprite '+(isNew?'new':'')+'" style="--sprite-pos:'+((j%n)*100/(n-1))+'% '+(Math.floor(j/n)*100/(n-1))+'%"></span>'}
function head(title,desc,extra=''){return '<div class="page-heading"><div><h2>'+title+'</h2><p>'+desc+'</p></div>'+extra+'</div>'}
function action(type,id,label,disabled=false,primary=false){return '<button class="'+(primary?'primary':'secondary')+'" data-act="'+type+'" data-id="'+escapeHTML(id)+'" '+(disabled?'disabled':'')+'>'+label+'</button>'}
function fmtAff(a){let f=E.affixes[a.key];return f.name+' +'+a.value+f.unit}
function itemCard(it,mode='bag'){let r=E.rarity[it.rarity],equipped=profile.equipped.includes(it.id),buttons='';
 if(mode==='bag')buttons=action(equipped?'unequip':'equip',it.id,equipped?'卸下':'裝備',false,!equipped)+action('sell',it.id,'出售 '+E.sellValue(it),equipped);
 if(mode==='forge')buttons=action('forge',it.id,it.enhance>=5?'已滿強化':'強化 '+E.forgeCost(it),it.enhance>=5||profile.gold<E.forgeCost(it),true)+action('reroll',it.id,'重鑄 '+E.rerollCost(it),profile.gold<E.rerollCost(it));
 return '<article class="item" style="--rarity:'+r.color+'"><div class="item-head"><div><strong>'+E.itemName(it)+'</strong><small>'+E.slots[it.slot]+' · 等級 '+it.level+(equipped?' · 已裝備':'')+'</small></div><span class="rarity">'+r.name+'</span></div><ul><li>'+fmtAff(E.intrinsic(it))+'（基礎）</li>'+it.affixes.map(a=>'<li>✦ '+fmtAff(a)+'</li>').join('')+'</ul>'+(buttons?'<div class="actions">'+buttons+'</div>':'')+'</article>'
}
function renderTown(message=''){if(!loggedIn)return;townMessage=message;$('devNav').hidden=role!=='developer';$('accountIdentity').textContent=(role==='developer'?'開發者':'一般玩家')+' · '+username;$('accountIdentity').classList.toggle('developer-role',role==='developer');$('gold').textContent=profile.gold.toLocaleString();$('chapterCount').textContent='關卡 '+profile.cleared.length+'/'+E.stages.length;$('best').textContent='最佳擊殺 '+profile.best;$('saveMode').textContent=online?'伺服器驗證模式 · 自動存檔':saveOK?'單人測試版 · 本機自動存檔':'本機儲存失敗，重新整理可能遺失進度';const h=E.heroes[profile.selected],s=E.statsFor(profile);$('activeHero').innerHTML=sprite(profile.selected)+'<div><strong>'+h.name+' · '+h.job+'</strong><small>生命 '+s.hp+' · 傷害 '+Math.round(s.damage)+'</small></div>';
 if(tab==='developer'&&role!=='developer')tab='guild';
 for(const b of document.querySelectorAll('#townNav button')){b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false')}
 let content='';
 if(tab==='guild'){content=head('冒險公會','選擇關卡。擊敗首領並存活至時間結束，即可解鎖下一章。','<span class="tag">'+(online?'伺服器驗證':'單人冒險')+'</span>')+(recoverRun?'<p class="desc">有一場尚未結算的冒險。 '+action('recover','','放棄舊冒險')+'</p>':'')+'<div class="stage-grid">'+E.stages.map((st,i)=>{let locked=i>profile.unlocked,clear=profile.cleared.includes(i);return '<article class="stage '+(locked?'locked':'')+'"><div class="stage-art" style="--sc:'+st.palette[0]+';--tint:'+st.tint+';--stageTile:'+(i%3*50)+'% '+(Math.floor(i/3)*100)+'%"><strong>'+String(i+1).padStart(2,'0')+' · '+st.name+'</strong></div><div class="stage-body"><div class="stage-meta"><span>'+Math.floor(st.duration/60)+':'+String(st.duration%60).padStart(2,'0')+'</span><span>首領：'+st.boss+'</span></div><p>'+st.desc+'</p><p class="'+(clear?'cleared':'')+'">'+(clear?'✓ 已通關':locked?'需完成上一關':'首通獎勵：稀有以上裝備')+'</p>'+action('start',i,locked?'尚未解鎖':clear?'再次挑戰':'前往冒險',locked||!!recoverRun,true)+'</div></article>'}).join('')+'</div>'}
 if(tab==='heroes'){content=head('職業殿堂','七個職業免費開放，所有職業共用裝備背包。')+'<div class="hero-grid">'+E.heroes.map((h,i)=>'<button class="hero-card '+(i===profile.selected?'selected':'')+'" data-act="hero" data-id="'+i+'" aria-pressed="'+(i===profile.selected)+'">'+sprite(i)+'<div class="hero-copy"><strong>'+h.name+'</strong><small>'+h.job+(i===profile.selected?' · 使用中':'')+'</small><p>'+h.desc+'</p><div class="hero-stats">生命 '+h.hp+'　攻擊 '+h.damage+'　速度 '+h.speed+'</div></div></button>').join('')+'</div>'}
 if(tab==='bag'){let equipped=E.equippedItems(profile);content=head('裝備背包','裝備的基礎屬性與隨機詞條會直接影響下一次戰鬥。','<span class="tag">'+profile.bag.length+'/'+E.BAG_MAX+'</span>')+'<div class="summary"><div><small>最大生命</small><strong>'+s.hp+'</strong></div><div><small>攻擊傷害</small><strong>'+Math.round(s.damage)+'</strong></div><div><small>每秒攻擊</small><strong>'+ (1/s.rate).toFixed(2)+'</strong></div><div><small>暴擊率 / 減傷</small><strong>'+Math.round(s.crit*100)+'% / '+Math.round(s.armor*100)+'%</strong></div></div><div class="slots">'+E.slots.map((name,i)=>'<div class="slot"><small>'+name+'</small><strong style="color:'+(equipped[i]?E.rarity[equipped[i].rarity].color:'#a9b4d1')+'">'+(equipped[i]?E.itemName(equipped[i]):'未裝備')+'</strong></div>').join('')+'</div><h3 class="section-heading">持有裝備</h3><div class="item-list">'+(profile.bag.length?profile.bag.slice().sort((a,b)=>Number(profile.equipped.includes(b.id))-Number(profile.equipped.includes(a.id))||b.rarity-a.rarity||b.level-a.level).map(i=>itemCard(i)).join(''):'<p class="empty">背包沒有裝備，去冒險或商店獲取。</p>')+'</div>'}
 if(tab==='forge'){content=head('鐵匠鋪','強化提升基礎屬性（最高 +5）；重鑄隨機更換全部詞條，品質不變。')+'<div class="item-list">'+(profile.bag.length?profile.bag.map(i=>itemCard(i,'forge')).join(''):'<p class="empty">目前沒有可強化的裝備。</p>')+'</div>'}
 if(tab==='shop'){content=head('星幣商店','使用遊戲內星幣購買隨機裝備，沒有真實金錢交易。')+'<div class="shop-grid"><article class="shop-box"><h3>冒險補給箱</h3><p>隨機一件裝備，可能獲得普通至傳說品質。</p>'+action('buy',0,'◆ 70 星幣',profile.gold<70||profile.bag.length>=E.BAG_MAX,true)+'</article><article class="shop-box"><h3>星輝寶箱</h3><p>隨機一件精良以上裝備，裝備等級依解鎖關卡決定。</p>'+action('buy',1,'◆ 180 星幣',profile.gold<180||profile.bag.length>=E.BAG_MAX,true)+'</article></div>'}
 if(tab==='developer'&&role==='developer'){content=head('開發者測試工具','僅影響這個開發者的獨立測試存檔，不會更改一般玩家。','<span class="tag">TEST ONLY</span>')+'<div class="shop-grid"><article class="shop-box"><h3>測試星幣</h3><p>增加 10,000 星幣，用於測試購買、強化與重鑄。</p>'+action('dev','gold','發放測試星幣',false,true)+'</article><article class="shop-box"><h3>關卡權限</h3><p>解鎖六個關卡，不會標記為已通關。</p>'+action('dev','unlock','解鎖所有關卡',false,true)+'</article><article class="shop-box"><h3>傳說裝備組</h3><p>發放滿級五部位傳說裝備，測試隨機詞條與裝備搭配。</p>'+action('dev','gear','發放傳說裝備',profile.bag.length+5>E.BAG_MAX,true)+'</article></div><p class="desc">戰鬥驗證仍然有效。開發者測試獎勵不應用於正式排行或商城。</p>'}
 $('townContent').innerHTML=content;$('townNote').textContent=message;
}
function show(id){for(let e of document.querySelectorAll('.overlay'))e.classList.toggle('show',e.id===id)}
function release(){keys={};pointer=null;joy.dx=joy.dy=0;$('joy').style.display='none'}
function menu(message=''){run=null;paused=false;settling=false;release();show('menu');$('hud').style.display='none';$('tip').style.display='none';$('toast').textContent='';tab='guild';renderTown(message)}
async function townCommand(cmd){if(!loggedIn||busy||run)return;busy=true;try{let r;if(online){r=await api('command',cmd);profile=r.profile}else{r=E.command(profile,cmd);if(r.ok)save()}renderTown(r.message)}catch(e){renderTown(e.message)}finally{busy=false}}
$('townNav').addEventListener('click',e=>{let b=e.target.closest('button[data-tab]');if(!b||!loggedIn||(b.dataset.tab==='developer'&&role!=='developer'))return;tab=b.dataset.tab;renderTown();$('menu').scrollTop=0});
$('townContent').addEventListener('click',e=>{let b=e.target.closest('button[data-act]');if(!b||b.disabled||busy)return;const type=b.dataset.act,id=b.dataset.id;if(type==='start'){start(Number(id));return}if(type==='recover'){recover();return}if(type==='dev'){devCommand(id);return}const cmd={type,id};if(type==='hero')cmd.index=Number(id);if(type==='buy')cmd.quality=Number(id);townCommand(cmd)});
async function recover(){if(!online||!recoverRun||busy)return;busy=true;try{await api('abandon',{run:recoverRun});recoverRun='';renderTown('舊冒險已放棄。')}catch{try{const r=await api('session',{});profile=r.profile;recoverRun=r.activeRun||'';renderTown(recoverRun?'無法放棄舊冒險，稍後再試。':'舊冒險已不存在。')}catch{renderTown('連線失敗，請稍後再試。')}}finally{busy=false}}
function randomSeed(){return crypto.getRandomValues(new Uint32Array(1))[0]}
async function start(i){if(!loggedIn||busy||recoverRun||i>profile.unlocked||!E.stages[i])return;busy=true;try{let seed=randomSeed();selectedStage=i;runToken='';if(online){const res=await api('start',{stage:i,hero:profile.selected});seed=res.seed;runToken=res.run;profile=res.profile}run=E.newRun(profile,i,profile.selected,seed);log=[];settlement=null;paused=false;settling=false;release();show('');$('hud').style.display='block';$('tip').style.display='block';$('tip').textContent='WASD / 方向鍵 · 手機拖曳 · 自動攻擊';$('toast').textContent='';acc=0;last=performance.now();updateHUD()}catch(e){renderTown(e.message)}finally{busy=false}}
function pushInput(dir){if(!online)return;let prev=log[log.length-1];if(prev&&prev[0]===dir&&prev[1]>0&&prev[1]<900)prev[1]++;else log.push([dir,1])}
function upgradeMenu(){if(!run||run.phase!=='upgrade')return;release();$('levelTitle').textContent='Lv.'+run.p.lv+'｜選擇強化';const host=$('upgradeChoices');host.replaceChildren();run.choices.forEach((id,i)=>{const u=E.upgrades[id],el=document.createElement('button');el.className='upgrade';el.type='button';el.innerHTML='<span class="icon">'+u.icon+'</span><span><b>'+u.name+'</b><small>'+u.desc+'</small></span>';el.addEventListener('click',()=>{if(!run||!E.choose(run,i))return;if(online)log.push([i,0]);if(run.phase==='upgrade')upgradeMenu();else{show('');acc=0;last=performance.now()}updateHUD()},{once:true});host.append(el)});show('upgradeMenu');updateHUD()}
function pause(){if(!run||run.phase!=='play'||paused)return;paused=true;release();show('pauseMenu')}
function resume(){if(!run||!paused)return;paused=false;release();show('');last=performance.now();acc=0}
async function abandon(){if(settling)return;if(online&&runToken){try{await api('abandon',{run:runToken});recoverRun=''}catch{recoverRun=runToken}}menu('已放棄本次冒險。')}
async function finish(){if(settling||settlement||!run||run.phase!=='end')return;settling=true;release();$('tip').style.display='none';$('toast').textContent='';$('resultTitle').textContent='結算中…';$('resultStats').textContent='';$('resultLoot').innerHTML='';$('home').disabled=$('retry').disabled=true;show('endMenu');try{
 if(online){let res=await api('finish',{run:runToken,log});profile=res.profile;recoverRun='';settlement=res.result}else{settlement=E.settle(profile,run);save()}
 const a=settlement;$('resultTitle').textContent=a.win?E.stages[a.stage].name+'・通關！':'冒險結束';$('resultStats').textContent=E.heroes[a.hero].name+' · Lv.'+a.level+' · 擊殺 '+a.kills+' 隻 · 生存 '+a.seconds+' 秒';
 $('resultLoot').innerHTML='<div class="reward">獲得 ◆ '+a.reward+' 星幣'+(a.first?' · 首通獎勵':'')+'</div>'+(a.first&&a.stage<E.stages.length-1?'<p class="cleared">解鎖下一關：'+E.stages[a.stage+1].name+'</p>':'')+(a.overflow?'<p class="desc">背包已滿，額外裝備已自動出售。</p>':'')+'<div class="item-list">'+a.loot.map(i=>itemCard(i,'loot')).join('')+'</div>';
 }catch(e){if(online)recoverRun=runToken;$('resultTitle').textContent='戰鬥未結算';$('resultStats').textContent='伺服器未接受此次紀錄：'+e.message;$('resultLoot').innerHTML='<p class="desc">本次沒有發放伺服器獎勵。請返回主城重新挑戰。</p>'}
 finally{settling=false;$('home').disabled=$('retry').disabled=false}}
$('pauseBtn').addEventListener('click',pause);$('resume').addEventListener('click',resume);$('quit').addEventListener('click',abandon);$('home').addEventListener('click',()=>menu());$('retry').addEventListener('click',()=>{const i=selectedStage;run=null;start(i)});
function resize(){const r=c.getBoundingClientRect();W=Math.max(176,Math.floor(r.width/2));H=Math.max(150,Math.floor(r.height/2));c.width=W*3;c.height=H*3;g.setTransform(3,0,0,3,0,0);g.imageSmoothingEnabled=true}addEventListener('resize',resize);resize();
addEventListener('keydown',e=>{if(!run)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)&&!paused)e.preventDefault();if(e.key==='Escape'){if(paused)resume();else pause();return}keys[e.key.toLowerCase()]=true});addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden){release();pause()}});
c.addEventListener('pointerdown',e=>{if(!run||run.phase!=='play'||paused||pointer!==null)return;pointer=e.pointerId;joy.x=e.clientX;joy.y=e.clientY;joy.dx=joy.dy=0;let j=$('joy');j.style.left=joy.x+'px';j.style.top=joy.y+'px';j.style.display='block';$('knob').style.transform='translate(-50%,-50%)';try{c.setPointerCapture(e.pointerId)}catch{}});
c.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;let x=e.clientX-joy.x,y=e.clientY-joy.y,d=Math.max(34,Math.hypot(x,y));joy.dx=x/d;joy.dy=y/d;$('knob').style.transform='translate(-50%,-50%) translate('+joy.dx*25+'px,'+joy.dy*25+'px)'});
for(let event of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(event,e=>{if(e.pointerId===pointer){pointer=null;joy.dx=joy.dy=0;$('joy').style.display='none'}});
function direction(){let x=+(!!(keys.d||keys.arrowright))-+(!!(keys.a||keys.arrowleft)),y=+(!!(keys.s||keys.arrowdown))-+(!!(keys.w||keys.arrowup));return pointer!==null?E.dirFor(joy.dx,joy.dy):E.dirFor(x,y)}
function updateHUD(){if(!run)return;const p=run.p,st=E.stages[run.stage];$('heroName').textContent=p.name+' · '+p.job;$('lv').textContent='Lv.'+p.lv;$('hpBar').style.width=Math.max(0,p.hp/p.max*100)+'%';$('hpText').textContent=Math.ceil(p.hp)+' / '+p.max+' HP';$('xpBar').style.width=Math.min(100,p.xp/(p.lv*3)*100)+'%';$('xpText').textContent=p.xp+' / '+p.lv*3+' 星晶';const remaining=Math.max(0,Math.ceil(st.duration-run.t));$('stageLabel').textContent=st.name;$('time').textContent=remaining?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'首領戰';$('kills').textContent='擊殺 '+p.kills;$('skills').textContent=[p.weapon,...Object.entries(p.upgrades).map(([k,v])=>k+' '+v)].join(' · ');$('bossBar').style.display=run.boss&&run.boss.hp>0?'block':'none';$('bossName').textContent=st.boss;if(run.boss)$('bossHealth').style.width=Math.max(0,run.boss.hp/run.boss.max*100)+'%';if(run.t>9)$('tip').style.display='none';$('toast').textContent=run.t<run.noticeAt?run.notice:''}
function rnd(x,y){let k=Math.sin(x*12.9898+y*78.233)*43758.5453;return k-Math.floor(k)}
const cells={slime:3,bat:4,elite:5,wisp:6,boss:7,tree:8};
const VIEW_Y=.74,GROUND_CELL=384,PROP_CELL=320;
const propSizes=[100,95,93,93,87,100];
function draw(){
 if(!run)return;
 const p=run.p,stage=run.stage,st=E.stages[stage],pal=st.palette,t=clock;
 // Render-only oblique projection. Simulation, hitboxes, replay ticks and saved data stay in world coordinates.
 const sx=x=>W/2+x-p.x,sy=y=>H/2+(y-p.y)*VIEW_Y;
 const visible=(x,y,margin=40)=>sx(x)>=-margin&&sx(x)<=W+margin&&sy(y)>=-margin&&sy(y)<=H+margin;
 const scaleAt=y=>Math.max(.86,Math.min(1.12,1+(sy(y)-H/2)/Math.max(H,160)*.20));
 const col=stage%3,row=Math.floor(stage/3);
 const oval=(x,y,rx,ry,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(sx(x),sy(y),rx,ry,0,0,E.TAU);g.fill()};
 const shadow=(x,y,r)=>{oval(x+2,y+2,r*1.15,r*.40,'#060a1850');oval(x,y,r*.83,r*.23,'#060a1880')};
 function glow(x,y,r,color){const a=g.createRadialGradient(sx(x),sy(y),0,sx(x),sy(y),r);if(!a)return;a.addColorStop(0,color);a.addColorStop(1,'#00000000');g.fillStyle=a;g.fillRect(sx(x)-r,sy(y)-r,r*2,r*2)}
 function img(k,x,y,w,h,flip=false,bob=0){
  const hero=typeof k==='number',isNew=hero&&k>=3,atlas=isNew?newAtlas:oldAtlas,n=isNew?2:3,i=hero?(isNew?k-3:k):cells[k];
  g.save();g.translate(sx(x),sy(y)+bob);if(flip)g.scale(-1,1);
  // The sprites' bases are anchored to the projected ground, not their midpoints.
  if(ready(atlas,n*256)){g.drawImage(atlas,(i%n)*256,Math.floor(i/n)*256,256,256,-w/2,-h*.77,w,h)}
  else{g.fillStyle=hero?p.color:'#c3a6e5';g.beginPath();g.ellipse(0,-h*.18,w*.28,h*.36,0,0,E.TAU);g.fill()}g.restore();
 }
 g.fillStyle=pal[0];g.fillRect(0,0,W,H);g.imageSmoothingEnabled=true;
 // Repeat mirrored painted terrain chunks. Adjacent edges match as the world scrolls.
 const tile=244,firstX=Math.floor((p.x-W/2)/tile)-1,lastX=Math.ceil((p.x+W/2)/tile)+1,
 firstY=Math.floor((p.y-H/2/VIEW_Y)/tile)-1,lastY=Math.ceil((p.y+H/2/VIEW_Y)/tile)+1;
 if(ready(groundAtlas,GROUND_CELL*3)){
  for(let ix=firstX;ix<=lastX;ix++)for(let iy=firstY;iy<=lastY;iy++){
   const x=sx(ix*tile),y=sy(iy*tile),fx=Math.abs(ix%2),fy=Math.abs(iy%2),h=tile*VIEW_Y;
   g.save();g.translate(x+(fx?tile:0),y+(fy?h:0));g.scale(fx?-1:1,fy?-1:1);
   g.drawImage(groundAtlas,col*GROUND_CELL,row*GROUND_CELL,GROUND_CELL,GROUND_CELL,0,0,tile+.35,h+.35);g.restore();
  }
 } else {
  // Readable fallback while images load, including on a weak network.
  for(let ix=firstX;ix<=lastX;ix++)for(let iy=firstY;iy<=lastY;iy++){
   g.fillStyle=(ix+iy)%2?pal[1]:pal[0];g.fillRect(sx(ix*tile),sy(iy*tile),tile+.5,tile*VIEW_Y+.5);
  }
 }
 g.fillStyle=stage===4?'#152a471f':'#0a142823';g.fillRect(0,0,W,H);
 // Deterministic multi-layer scene objects. No collision or hidden game state.
 const decor=[],spacing=146,minX=Math.floor((p.x-W/2-100)/spacing),maxX=Math.ceil((p.x+W/2+100)/spacing),
 minY=Math.floor((p.y-H/2/VIEW_Y-80)/spacing),maxY=Math.ceil((p.y+H/2/VIEW_Y+170)/spacing);
 for(let ix=minX;ix<=maxX;ix++)for(let iy=minY;iy<=maxY;iy++){
  const x=ix*spacing+spacing*(.26+rnd(ix+stage*19,iy+7)*.46),y=iy*spacing+spacing*(.26+rnd(ix+9,iy+stage*13)*.46);
  const n=rnd(ix+stage*5,iy+117);if(n<.15||Math.hypot(x,y)<62)continue;
  const size=propSizes[stage]*(.76+n*.33)*scaleAt(y);
  if(sx(x)<-size||sx(x)>W+size||sy(y)<-size*.3||sy(y)>H+size)continue;
  decor.push({x,y,size,flip:rnd(ix,iy+51)>.5});
  shadow(x,y,size*.36);
  if(stage===0||stage===3||stage===5)glow(x,y-12,size*.64,pal[4]+'24');
 }
 // Subtle world ambient wash: broad light pools, independent of gameplay.
 glow(p.x-W*.31,p.y-H*.42/VIEW_Y,Math.max(W,H)*.67,pal[4]+'1a');
 // Experience crystals always visible above the terrain.
 for(const x of run.xp){
  if(!visible(x.x,x.y,15))continue;
  glow(x.x,x.y,11,'#99ffce60');
  g.fillStyle='#d0ffe9';g.beginPath();g.moveTo(sx(x.x),sy(x.y)-5);g.lineTo(sx(x.x)+3,sy(x.y));g.lineTo(sx(x.x),sy(x.y)+4);g.lineTo(sx(x.x)-3,sy(x.y));g.fill();
 }
 // Draw world actors and tall scenery by y. Fade foreground objects when they would hide a combatant.
 const list=[...decor.map(d=>({...d,kind:'decor'})),...run.m.filter(e=>visible(e.x,e.y,80)).map(e=>({x:e.x,y:e.y,kind:'enemy',e})),{x:p.x,y:p.y,kind:'player'}].sort((a,b)=>a.y-b.y);
 for(const item of list){
  const {x,y}=item;
  if(item.kind==='decor'){
   if(!ready(propAtlas,PROP_CELL*3))continue;
   const s=item.size,occludes=q=>q.y<=y+12&&Math.abs(sx(q.x)-sx(x))<s*.48+12&&sy(q.y)>sy(y)-s-12;
   const fade=occludes(p)||run.m.some(occludes);
   g.save();g.globalAlpha=fade?.30:1;g.translate(sx(x),sy(y));if(item.flip&&stage!==2)g.scale(-1,1);
   g.drawImage(propAtlas,col*PROP_CELL,row*PROP_CELL,PROP_CELL,PROP_CELL,-s/2,-s*.95,s,s);g.restore();
  } else if(item.kind==='enemy'){
   const e=item.e,z=e.r*(e.kind==='boss'?3.4:3.15)*scaleAt(y);
   shadow(x,y,e.r);img(e.kind,x,y,z,z,false,Math.sin(t*8+e.id)*1.4);
   if(e.flash>0)oval(x,y,e.r,e.r*VIEW_Y,'#ffffff56');
   if(e.kind==='boss'||e.kind==='elite'){
    const bx=sx(x)-e.r,by=sy(y)-z*.82-4;g.fillStyle='#21182e';g.fillRect(bx,by,e.r*2,3);g.fillStyle='#ffaaca';g.fillRect(bx,by,e.r*2*Math.max(0,e.hp/e.max),3);
   }
  } else {
   shadow(x,y,14);oval(x,y,12,6,'#acdbff45');g.strokeStyle='#eae6ffe0';g.lineWidth=1;g.beginPath();g.ellipse(sx(x),sy(y),11,5,0,0,E.TAU);g.stroke();
   if(!(p.inv>0&&Math.floor(t*20)%2===0))img(run.hero,x,y,49,49,p.face<0,p.moving?Math.sin(t*15)*1.8:0);
  }
 }
 // Project damage effects to the same ground plane, with a clear top layer for enemy bullets.
 for(const b of run.b){
  if(!visible(b.x,b.y))continue;
  oval(b.x,b.y,6,4,b.color+'55');g.strokeStyle=b.color;g.lineWidth=b.mode==='blade'?4:2;
  g.beginPath();g.moveTo(sx(b.x-b.dx*.038),sy(b.y-b.dy*.038));g.lineTo(sx(b.x),sy(b.y));g.stroke();oval(b.x,b.y,b.mode==='blade'?4:2.6,2.5,'#fff6ec');
 }
 for(const b of run.hazards){oval(b.x,b.y,7,5,'#ff79b455');oval(b.x,b.y,b.r,b.r,'#ff91ba');oval(b.x,b.y,1.4,1.4,'#fff')}
 for(const f of run.fx){
  if(f.ring){let radius=f.ring*(1-f.life*.75);g.strokeStyle=f.color;g.lineWidth=1.8;g.beginPath();g.ellipse(sx(f.x),sy(f.y),radius,radius*VIEW_Y,0,0,E.TAU);g.stroke()}
  else oval(f.x,f.y,1.7,1.7,f.color);
 }
 // Parallax drifting petals, snow or luminous motes; toned down so bullets remain readable.
 const mod=(x,n)=>((x%n)+n)%n;
 for(let i=0;i<24;i++){
  const x=mod(i*73+t*(stage===4?5:9)-p.x*.14,W),y=mod(i*49+t*(stage===4?10:4)-p.y*.12,H),a=.38+.24*Math.sin(t+i);
  g.globalAlpha=a;g.fillStyle=pal[4];g.beginPath();g.ellipse(x,y,stage===0?2.1:1.5,stage===4?1.4:.9,t+i,0,E.TAU);g.fill();
 }
 g.globalAlpha=1;
 const vignette=g.createRadialGradient(W/2,H*.48,Math.min(W,H)*.25,W/2,H*.48,Math.hypot(W,H)*.56);
 if(vignette){vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#070d205e');g.fillStyle=vignette;g.fillRect(0,0,W,H)}
}
function loop(now){let dt=Math.min(.10,Math.max(0,(now-last)/1000));last=now;clock=now/1000;if(run&&run.phase==='play'&&!paused){acc+=dt;while(acc>=E.DT&&run.phase==='play'){let d=direction();pushInput(d);E.step(run,d);acc-=E.DT}if(run.phase==='upgrade')upgradeMenu();if(run.phase==='end')finish();if(now>=hudAt){updateHUD();hudAt=now+100}}if(run)draw();requestAnimationFrame(loop)}
connect();requestAnimationFrame(loop);
