/* 星野冒險 V0.6｜© 2026 風風，保留所有權利。
 * 客戶端與伺服器共用的確定性戰鬥規則；不依賴 DOM、系統時間或網路。
 * 伺服器用相同種子與輸入紀錄重演，禁止信任玩家上傳的傷害、金幣、掉落與通關數值。 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StarEngine=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TAU=Math.PI*2, DT=1/30, BAG_MAX=72;
const heroes=[
 {name:'星璃',job:'星光法師',weapon:'追蹤星彈',desc:'追蹤星光魔彈，穩定遠距攻擊。',hp:110,speed:83,damage:23,rate:.52,shots:1,pierce:0,mode:'homing',color:'#9ce6e2',crit:.08,armor:0,regen:0},
 {name:'夜汐',job:'月輪魔女',weapon:'月輪散射',desc:'三重月輪，適合清理群怪。',hp:92,speed:94,damage:15,rate:.63,shots:3,pierce:0,mode:'fan',color:'#c5a9ff',crit:.07,armor:0,regen:0},
 {name:'緋櫻',job:'櫻刃劍士',weapon:'櫻刃劍氣',desc:'穿透劍氣，高生命、群體斬擊。',hp:140,speed:83,damage:35,rate:.73,shots:2,pierce:2,mode:'blade',color:'#ffabc8',crit:.08,armor:.05,regen:0},
 {name:'翠羽',job:'疾風弓手',weapon:'風之箭',desc:'高速遠射，較高暴擊與射程。',hp:95,speed:101,damage:24,rate:.47,shots:1,pierce:1,mode:'arrow',color:'#b7f0bc',crit:.23,armor:0,regen:0},
 {name:'銀曜',job:'聖盾騎士',weapon:'月盾震波',desc:'近距離範圍震波，減傷與高生命。',hp:180,speed:74,damage:39,rate:.72,shots:1,pierce:2,mode:'shield',color:'#ffe2a1',crit:.05,armor:.24,regen:.4},
 {name:'晨曦',job:'祝禱祭司',weapon:'聖光祈禱',desc:'每秒恢復生命，聖光彈與治療。',hp:125,speed:84,damage:23,rate:.58,shots:2,pierce:0,mode:'heal',color:'#ffe2bb',crit:.07,armor:.08,regen:2.2},
 {name:'幽紫',job:'幻影刺客',weapon:'影刃連擊',desc:'迅捷雙刃，高暴擊、近程高速。',hp:98,speed:112,damage:19,rate:.34,shots:2,pierce:1,mode:'dagger',color:'#d9a4ff',crit:.31,armor:0,regen:0}
];
// 關卡：duration 秒數、scale 敵人倍率、pattern 首領彈幕、palette 場地色。
const stages=[
 {name:'月櫻森林',boss:'月蝕之靈',duration:90,scale:1,spawn:1.04,pattern:'ring',palette:['#344e50','#3a5654','#45625c','#9ebba1','#e2b5d6'],tint:'#b27ea7',pos:'20% 60%',desc:'花雨中的新手試煉',types:['slime','slime','wisp','bat']},
 {name:'星霧湖畔',boss:'星霧幻狐',duration:120,scale:1.18,spawn:.93,pattern:'aim',palette:['#253e5b','#2b4865','#36526d','#7baaba','#86c6e6'],tint:'#5d9dca',pos:'50% 60%',desc:'迷霧與追蹤彈',types:['wisp','bat','bat','slime']},
 {name:'風鳴丘陵',boss:'風暴之王',duration:150,scale:1.38,spawn:.85,pattern:'spiral',palette:['#385248','#466249','#4b6854','#adc298','#f4d7a3'],tint:'#8fba72',pos:'10% 73%',desc:'高速群怪與旋轉彈幕',types:['bat','bat','slime','wisp']},
 {name:'晶岩礦窟',boss:'晶魄巨像',duration:180,scale:1.6,spawn:.79,pattern:'cross',palette:['#343d50','#41495c','#4c546a','#a5b6d0','#93e0ef'],tint:'#8fafe0',pos:'78% 72%',desc:'強韌敵人與十字晶彈',types:['elite','slime','wisp','bat']},
 {name:'霜月古道',boss:'霜月女王',duration:210,scale:1.82,spawn:.72,pattern:'double',palette:['#364d62','#466175','#4d6b7e','#b7d8e5','#eaf5ff'],tint:'#b8d3f7',pos:'65% 35%',desc:'雙重環形彈幕',types:['wisp','wisp','bat','elite']},
 {name:'月蝕神殿',boss:'月蝕之主',duration:240,scale:2.08,spawn:.67,pattern:'chaos',palette:['#3d314e','#483655','#523d62','#ad87bf','#f3a5cb'],tint:'#bf7cbf',pos:'90% 50%',desc:'最終首領與密集彈幕',types:['elite','wisp','bat','slime']}
];
const slots=['武器','防具','飾品','護符','鞋靴'];
const bases=['星紋武器','月光護甲','星晶戒指','櫻之護符','逐風靴'];
const rarity=[{name:'普通',color:'#b9c5d7',n:1,m:1},{name:'精良',color:'#75c6eb',n:2,m:1.2},{name:'稀有',color:'#c9a0fa',n:3,m:1.45},{name:'傳說',color:'#ffcf75',n:4,m:1.8}];
const affixes={
 attack:{name:'攻擊傷害',unit:'%',min:6,max:13},health:{name:'最大生命',unit:'',min:12,max:26},
 haste:{name:'攻擊速度',unit:'%',min:4,max:9},speed:{name:'移動速度',unit:'%',min:4,max:8},
 crit:{name:'暴擊率',unit:'%',min:3,max:7},armor:{name:'減傷',unit:'%',min:3,max:7},
 magnet:{name:'拾取範圍',unit:'',min:8,max:18},regen:{name:'每秒回血',unit:'',min:1,max:3}
};
const slotStats=['attack','health','crit','haste','speed'];
const clone=x=>JSON.parse(JSON.stringify(x));
function rng(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function randInt(r,a,b){return a+Math.floor(r()*(b-a+1))}
function makeItem(profile,r,stage=0,minR=0,fixedSlot=null){
 const roll=r();let quality=roll<.04?3:roll<.23?2:roll<.62?1:0;quality=Math.max(minR,quality);
 const slot=fixedSlot??randInt(r,0,4), level=stage+1, stats=Object.keys(affixes), selected=[];
 const factors=rarity[quality];for(let i=0;i<factors.n;i++){const k=stats.splice(randInt(r,0,stats.length-1),1)[0],s=affixes[k];selected.push({key:k,value:Math.max(1,Math.round(randInt(r,s.min,s.max)*factors.m*(1+stage*.13)))})}
 return {id:'g'+profile.nextId++,slot,rarity:quality,level,enhance:0,affixes:selected};
}
function newProfile(){let p={version:1,gold:150,unlocked:0,cleared:[],selected:0,stage:0,best:0,bag:[],equipped:[null,null,null,null,null],nextId:1};let r=rng(1265);for(let i=0;i<2;i++){const it=makeItem(p,r,0,0,i);it.rarity=0;it.affixes=it.affixes.slice(0,1);p.bag.push(it);p.equipped[i]=it.id}return p}
function validProfile(p){return p&&p.version===1&&Number.isSafeInteger(p.gold)&&p.gold>=0&&Number.isInteger(p.unlocked)&&p.unlocked>=0&&p.unlocked<stages.length&&Array.isArray(p.bag)&&Array.isArray(p.equipped)&&p.equipped.length===5&&Array.isArray(p.cleared)&&Number.isInteger(p.selected)&&p.selected>=0&&p.selected<heroes.length&&Number.isInteger(p.nextId)}
const itemName=it=>['','精製・','星輝・','月神・'][it.rarity]+bases[it.slot]+(it.enhance?' +'+it.enhance:'');
const intrinsic=it=>{const k=slotStats[it.slot],v=Math.round((k==='health'?14:5)*(1+(it.level-1)*.23)*(1+it.rarity*.35)*(1+it.enhance*.2));return {key:k,value:v}};
const equippedItems=p=>p.equipped.map((id,i)=>p.bag.find(x=>x.id===id&&x.slot===i)||null);
function statsFor(p,i=p.selected){const h=heroes[i], sums={attack:0,health:0,haste:0,speed:0,crit:0,armor:0,magnet:0,regen:0};for(const it of equippedItems(p)){if(!it)continue;for(const a of [intrinsic(it),...it.affixes])sums[a.key]+=a.value}
 return {...h,hp:Math.round(h.hp+sums.health),damage:h.damage*(1+sums.attack/100),rate:Math.max(.16,h.rate/(1+sums.haste/100)),speed:h.speed*(1+sums.speed/100),crit:Math.min(.75,h.crit+sums.crit/100),armor:Math.min(.60,h.armor+sums.armor/100),regen:h.regen+sums.regen,magnet:55+sums.magnet};
}
function sellValue(it){return 15+it.level*6+it.rarity*20+it.enhance*10}
function forgeCost(it){return 45+it.enhance*35+it.rarity*12}
function rerollCost(it){return 65+it.rarity*18}
function addItem(p,it){if(p.bag.length<BAG_MAX){p.bag.push(it);return true}p.gold+=sellValue(it);return false}
function command(p,cmd,r=Math.random){
 const fail=message=>({ok:false,message});if(!cmd||typeof cmd.type!=='string')return fail('無效操作');
 const it=p.bag.find(x=>x.id===cmd.id);
 switch(cmd.type){
 case 'hero':if(!Number.isInteger(cmd.index)||!heroes[cmd.index])return fail('職業不存在');p.selected=cmd.index;return {ok:true,message:'已切換職業'};
 case 'equip':if(!it)return fail('找不到裝備');p.equipped[it.slot]=it.id;return {ok:true,message:'已裝備 '+itemName(it)};
 case 'unequip':if(!it||p.equipped[it.slot]!==it.id)return fail('未裝備');p.equipped[it.slot]=null;return {ok:true,message:'已卸下'};
 case 'sell':if(!it||p.equipped.includes(it.id))return fail('先卸下裝備才能出售');p.bag=p.bag.filter(x=>x.id!==it.id);p.gold+=sellValue(it);return {ok:true,message:'出售成功，獲得 '+sellValue(it)+' 星幣'};
 case 'forge':if(!it||it.enhance>=5)return fail('裝備已達強化上限');if(p.gold<forgeCost(it))return fail('星幣不足');p.gold-=forgeCost(it);it.enhance++;return {ok:true,message:'強化成功：'+itemName(it)};
 case 'reroll':if(!it)return fail('找不到裝備');if(p.gold<rerollCost(it))return fail('星幣不足');p.gold-=rerollCost(it);{const a=Object.keys(affixes),list=[];for(let j=0;j<rarity[it.rarity].n;j++){let k=a.splice(randInt(r,0,a.length-1),1)[0],s=affixes[k];list.push({key:k,value:Math.round(randInt(r,s.min,s.max)*rarity[it.rarity].m*(1+(it.level-1)*.13))})}it.affixes=list}return {ok:true,message:'詞條重鑄完成'};
 case 'buy':{const cost=cmd.quality===1?180:70;if(p.gold<cost)return fail('星幣不足');if(p.bag.length>=BAG_MAX)return fail('背包已滿');p.gold-=cost;let x=makeItem(p,r,p.unlocked,cmd.quality===1?1:0);p.bag.push(x);return {ok:true,message:'購買成功：'+itemName(x)}}
 default:return fail('未知操作');
 }
}
// 僅供開發者自己的測試存檔。線上模式必須先在伺服器驗證角色；不得直接公開為玩家指令。
function developerCommand(profile,op,r=Math.random){
 if(op==='gold'){profile.gold=Math.min(1000000,profile.gold+10000);return {ok:true,message:'測試星幣 +10,000'}}
 if(op==='unlock'){profile.unlocked=stages.length-1;return {ok:true,message:'已解鎖全部關卡（不更改通關紀錄）'}}
 if(op==='gear'){if(profile.bag.length+5>BAG_MAX)return {ok:false,message:'背包至少需要五格空間'};for(let slot=0;slot<5;slot++)profile.bag.push(makeItem(profile,r,stages.length-1,3,slot));return {ok:true,message:'已發放五件滿級傳說測試裝備'}}
 return {ok:false,message:'未知測試指令'}
}
const upgrades=[
 {name:'星力增幅',desc:'傷害 +30%',icon:'✦',apply:p=>p.damage*=1.3},
 {name:'流光',desc:'攻擊間隔縮短 18%',icon:'↯',ok:p=>p.rate>.11,apply:p=>p.rate=Math.max(.1,p.rate*.82)},
 {name:'星雨',desc:'額外投射物 +1，盾衛擴大震波',icon:'✧',ok:p=>p.shots<7,apply:p=>p.shots++},
 {name:'破界',desc:'額外穿透 +1，盾衛提高傷害',icon:'➶',ok:p=>p.pierce<6,apply:p=>p.pierce++},
 {name:'引星',desc:'拾取範圍 +26',icon:'◇',ok:p=>p.magnet<175,apply:p=>p.magnet+=26},
 {name:'月下祝福',desc:'最大生命 +25，回復 45',icon:'♥',apply:p=>{p.max+=25;p.hp=Math.min(p.max,p.hp+45)}},
 {name:'櫻風步',desc:'移動速度 +12%',icon:'≈',ok:p=>p.speed<180,apply:p=>p.speed*=1.12},
 {name:'星環護體',desc:'每 3 秒造成近身範圍傷害',icon:'❋',ok:p=>p.nova<6,apply:p=>p.nova++},
 {name:'星瞳',desc:'暴擊率 +12%',icon:'✷',ok:p=>p.crit<.75,apply:p=>p.crit=Math.min(.85,p.crit+.12)},
 {name:'星月屏障',desc:'傷害減免 +10%',icon:'◈',ok:p=>p.armor<.65,apply:p=>p.armor=Math.min(.72,p.armor+.1)}
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const directions=Array.from({length:17},(_,i)=>i===0?{x:0,y:0}:{x:Math.cos((i-1)*TAU/16),y:Math.sin((i-1)*TAU/16)});
function dirFor(x,y){if(Math.hypot(x,y)<.1)return 0;return 1+((Math.round(Math.atan2(y,x)*16/TAU)+16)%16)}
function newRun(profile,stage,hero,seed){if(!Number.isInteger(stage)||!stages[stage]||stage>profile.unlocked||!heroes[hero])throw Error('Stage/class unavailable');
 const h=statsFor(profile,hero);return {stage,hero,seed:seed>>>0,r:rng(seed),ticks:0,t:0,phase:'play',win:false,p:{...h,x:0,y:0,hp:h.hp,max:h.hp,lv:1,xp:0,kills:0,nova:0,novaCD:0,upgrades:{},inv:0,face:1,moving:false},m:[],b:[],xp:[],hazards:[],fx:[],boss:null,bossSpawned:false,bossKilled:false,spawn:0,cd:0,eliteAt:25,nextId:1,choices:[],notice:'',noticeAt:0};}
function notice(s,msg){s.notice=msg;s.noticeAt=s.t+2.1}
function spawnEnemy(s,kind){let r=s.r, a=r()*TAU,rad=kind==='boss'?127:kind==='elite'?125:112+r()*40,st=stages[s.stage],base=kind==='boss'?385+st.duration*.9:kind==='elite'?96:kind==='wisp'?20:kind==='bat'?19:28;
 let hp=Math.round((base+(kind==='boss'?0:Math.floor(s.t/30)*6))*st.scale);
 let e={id:s.nextId++,kind,x:s.p.x+Math.cos(a)*rad,y:s.p.y+Math.sin(a)*rad,hp,max:hp,r:kind==='boss'?22:kind==='elite'?10:kind==='bat'?7:8,speed:(kind==='boss'?30:kind==='elite'?25:kind==='bat'?39:kind==='wisp'?27:21)*(1+s.stage*.045),shot:2.3,flash:0};s.m.push(e);if(kind==='boss'){s.boss=e;s.bossSpawned=true;notice(s,'警告：'+st.boss+' 降臨！')}return e}
function burst(s,x,y,color,count=4){for(let i=0;i<count&&s.fx.length<190;i++){const a=(i/count)*TAU;s.fx.push({x,y,dx:Math.cos(a)*31,dy:Math.sin(a)*31,life:.3,color})}}
function hurt(s,v){const p=s.p;if(p.inv>0||p.hp<=0)return;p.hp=Math.max(0,p.hp-v*(1-p.armor));p.inv=.68;burst(s,p.x,p.y,'#ff98ad',8)}
function hit(s,e,d){if(e.hp<=0)return;e.hp-=d;e.flash=.09;if(e.hp<=0){s.p.kills++;s.xp.push({x:e.x,y:e.y,v:e.kind==='boss'?24:e.kind==='elite'?7:1});burst(s,e.x,e.y,e.kind==='boss'?'#ffb6e0':'#c8b0ff',e.kind==='boss'?18:5);if(e.kind==='boss'){s.bossKilled=true;notice(s,stages[s.stage].boss+' 已擊破！')}}}
function shoot(s){const p=s.p;let target=null,range=Infinity;for(let e of s.m){if(e.hp<=0)continue;let d=dist(p,e);if(d<range){target=e;range=d}}if(!target||range>360)return;const st=stages[s.stage];if(s.t>=st.duration&&s.boss&&s.boss.hp>0&&dist(p,s.boss)<290){target=s.boss;range=dist(p,s.boss)}let a=Math.atan2(target.y-p.y,target.x-p.x);
 if(p.mode==='shield'){const rr=66+p.shots*12;p.hp=Math.min(p.max,p.hp+.6);if(range>rr)return;for(let e of s.m)if(dist(p,e)<rr)hit(s,e,p.damage*(1+p.pierce*.1)*(s.r()<p.crit?1.8:1));s.fx.push({x:p.x,y:p.y,life:.35,ring:rr,color:p.color});s.cd=p.rate;return}
 const sp=p.mode==='arrow'?330:p.mode==='dagger'?280:242,life=p.mode==='dagger'?.56:p.mode==='blade'?1.1:p.mode==='arrow'?1.6:1.4; if(p.mode==='dagger'&&range>155)return;
 for(let i=0;i<p.shots;i++){let ang=a+(i-(p.shots-1)/2)*(p.mode==='fan'?.24:.12);s.b.push({x:p.x,y:p.y,dx:Math.cos(ang)*sp,dy:Math.sin(ang)*sp,life,damage:p.damage*(s.r()<p.crit?1.8:1),pierce:p.pierce,hit:[],color:p.color,homing:p.mode==='homing'&&i===0,mode:p.mode});}
 s.cd=p.rate;
}
function enemyShot(s,e){if(s.hazards.length>220)return;let aim=Math.atan2(s.p.y-e.y,s.p.x-e.x),pat=e.kind==='boss'?stages[s.stage].pattern:'aim',angles=[];
 if(pat==='ring')angles=Array.from({length:10},(_,i)=>aim+i*TAU/10);
 if(pat==='aim')angles=Array.from({length:e.kind==='boss'?7:3},(_,i)=>aim+(i-(e.kind==='boss'?3:1))*.17);
 if(pat==='spiral')angles=Array.from({length:12},(_,i)=>s.t*.85+i*TAU/12);
 if(pat==='cross')angles=Array.from({length:8},(_,i)=>Math.PI/4*i+s.t*.25);
 if(pat==='double')angles=Array.from({length:16},(_,i)=>aim+i*TAU/16);
 if(pat==='chaos')angles=[...Array.from({length:12},(_,i)=>s.t*.62+i*TAU/12),aim-.18,aim,aim+.18];
 for(let i=0;i<angles.length;i++){let speed=(pat==='double'&&i%2===0?49:68)+s.stage*5;s.hazards.push({x:e.x,y:e.y,dx:Math.cos(angles[i])*speed,dy:Math.sin(angles[i])*speed,life:4.1,r:e.kind==='boss'?4:3})}
}
function checkLevel(s){const p=s.p;if(p.xp<p.lv*3||s.phase!=='play')return;p.xp-=p.lv*3;p.lv++;p.hp=Math.min(p.max,p.hp+10);s.phase='upgrade';let a=upgrades.map((_,i)=>i).filter(i=>!upgrades[i].ok||upgrades[i].ok(p));for(let i=a.length-1;i>0;i--){let j=randInt(s.r,0,i);[a[i],a[j]]=[a[j],a[i]]}s.choices=a.slice(0,3)}
function choose(s,index){if(s.phase!=='upgrade'||!Number.isInteger(index)||index<0||index>=s.choices.length)return false;let u=upgrades[s.choices[index]];u.apply(s.p);s.p.upgrades[u.name]=(s.p.upgrades[u.name]||0)+1;s.phase='play';s.choices=[];checkLevel(s);return true}
function finish(s,win){s.phase='end';s.win=win}
// 每幀固定 1/30 秒，輸入僅允許 17 種方向。伺服器重演同一時序。
function step(s,dir){if(s.phase!=='play'||!Number.isInteger(dir)||dir<0||dir>16)return false;
 const dt=DT,p=s.p,st=stages[s.stage],v=directions[dir];s.t=++s.ticks*dt;p.x+=v.x*p.speed*dt;p.y+=v.y*p.speed*dt;p.moving=dir!==0;if(Math.abs(v.x)>.05)p.face=Math.sign(v.x);p.inv=Math.max(0,p.inv-dt);p.hp=Math.min(p.max,p.hp+p.regen*dt);
 s.spawn-=dt;if(s.t<st.duration&&s.spawn<=0&&s.m.length<135){let k=st.types[randInt(s.r,0,st.types.length-1)];if(k==='elite'&&(s.t<35||s.r()<.68))k='slime';spawnEnemy(s,k);s.spawn=Math.max(.26,st.spawn-s.t*.0026)}
 if(s.t>=s.eliteAt&&s.eliteAt<st.duration-20){spawnEnemy(s,'elite');s.eliteAt+=30}if(s.t>=st.duration-25&&!s.bossSpawned)spawnEnemy(s,'boss');
 s.cd-=dt;if(s.cd<=0)shoot(s);
 for(const e of s.m){if(e.hp<=0)continue;let a=Math.atan2(p.y-e.y,p.x-e.x),d=dist(e,p),speed=e.speed+Math.min(12,s.t*.065)+(e.kind==='boss'&&d>95?Math.min(125,(d-95)*1.1):0);e.x+=Math.cos(a)*speed*dt;e.y+=Math.sin(a)*speed*dt;e.flash=Math.max(0,e.flash-dt);if(d<e.r+7)hurt(s,(e.kind==='boss'?17:e.kind==='elite'?12:7)*(1+s.stage*.12));if(e.kind==='boss'||e.kind==='elite'){e.shot-=dt;if(e.shot<=0&&d<290){enemyShot(s,e);e.shot=e.kind==='boss'?Math.max(1.25,2.2-s.stage*.11):4}}}
 for(const b of s.b){if(b.homing){let en=null,d=125;for(let e of s.m){let l=dist(e,b);if(e.hp>0&&!b.hit.includes(e.id)&&l<d){d=l;en=e}}if(en){let a=Math.atan2(en.y-b.y,en.x-b.x);b.dx=b.dx*(1-dt*6)+Math.cos(a)*242*dt*6;b.dy=b.dy*(1-dt*6)+Math.sin(a)*242*dt*6}}
 b.x+=b.dx*dt;b.y+=b.dy*dt;b.life-=dt;for(let e of s.m){if(b.life>0&&e.hp>0&&!b.hit.includes(e.id)&&dist(b,e)<e.r+5){hit(s,e,b.damage);b.hit.push(e.id);if(b.pierce--<=0){b.life=0;break}}}}
 for(const b of s.hazards){b.x+=b.dx*dt;b.y+=b.dy*dt;b.life-=dt;if(b.life>0&&dist(b,p)<b.r+6){hurt(s,10+s.stage*2);b.life=0}}
 if(p.nova){p.novaCD-=dt;if(p.novaCD<=0){p.novaCD=3;let rr=42+p.nova*8;for(let e of s.m)if(dist(p,e)<rr)hit(s,e,24+p.nova*23);s.fx.push({x:p.x,y:p.y,life:.35,ring:rr,color:p.color})}}
 for(const x of s.xp){let d=dist(x,p);if(d<p.magnet&&d>0){const z=Math.min(170,d/dt);x.x+=(p.x-x.x)/d*z*dt;x.y+=(p.y-x.y)/d*z*dt}if(dist(x,p)<10){p.xp+=x.v;x.v=0}}
 for(let f of s.fx){f.life-=dt;if(!f.ring){f.x+=f.dx*dt;f.y+=f.dy*dt}}
 s.m=s.m.filter(e=>e.hp>0&&(e.kind==='boss'||dist(e,p)<410));s.b=s.b.filter(b=>b.life>0).slice(-250);s.hazards=s.hazards.filter(b=>b.life>0);s.xp=s.xp.filter(e=>e.v).slice(-280);s.fx=s.fx.filter(f=>f.life>0);
 if(p.hp<=0||s.t>=st.duration+75){finish(s,false);return true}if(s.t>=st.duration&&s.bossKilled){finish(s,true);return true}checkLevel(s);return true
}
function settle(profile,s,r=Math.random){if(s.phase!=='end')throw Error('Run incomplete');const first=s.win&&!profile.cleared.includes(s.stage),reward=Math.floor(s.p.kills*.65)+Math.floor(s.t*.24)+(s.win?80+35*s.stage:0)+(first?50:0),loot=[];profile.gold+=reward;profile.best=Math.max(profile.best,s.p.kills);
 if(s.win){if(first){profile.cleared.push(s.stage);profile.unlocked=Math.min(stages.length-1,Math.max(profile.unlocked,s.stage+1))}const n=first?3:2;for(let i=0;i<n;i++)loot.push(makeItem(profile,r,s.stage,i===0?(first?2:1):0))}
 else if(s.p.kills>=15)loot.push(makeItem(profile,r,s.stage,0));
 let overflow=0;for(const it of loot)if(!addItem(profile,it))overflow+=sellValue(it);return {win:s.win,first,reward,loot,overflow,kills:s.p.kills,seconds:Math.floor(s.t),level:s.p.lv,stage:s.stage,hero:s.hero};
}
// 重演必須逐筆驗證方向、步數與升級選項，拒絕未完成或超額遊戲。
function replay(profile,stage,hero,seed,log){if(!Array.isArray(log)||log.length>20000)throw Error('invalid log');let s=newRun(profile,stage,hero,seed),max=Math.ceil((stages[stage].duration+76)*30);for(const entry of log){if(!Array.isArray(entry)||entry.length!==2||!entry.every(Number.isInteger))throw Error('invalid input');let [d,n]=entry;if(n===0){if(!choose(s,d))throw Error('invalid upgrade');continue}if(n<1||n>900||d<0||d>16||s.ticks+n>max)throw Error('invalid input range');for(let i=0;i<n;i++)if(!step(s,d))throw Error('input outside battle')}if(s.phase!=='end')throw Error('run not finished');return s}
return {TAU,DT,BAG_MAX,heroes,stages,slots,rarity,affixes,upgrades,clone,rng,newProfile,validProfile,statsFor,itemName,intrinsic,equippedItems,sellValue,forgeCost,rerollCost,command,newRun,step,choose,settle,replay,dirFor,makeItem,developerCommand};
});
