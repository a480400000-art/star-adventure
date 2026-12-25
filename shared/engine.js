/* 星野冒險 V0.9｜© 2026 風風，保留所有權利。
 * 客戶端與伺服器共用的確定性戰鬥規則；不依賴 DOM、系統時間或網路。
 * 伺服器用相同種子與輸入紀錄重演，禁止信任玩家上傳的傷害、金幣、掉落與通關數值。 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StarEngine=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION='0.9.1', ENDLESS_LIMIT=600, TAU=Math.PI*2, DT=1/30, BAG_MAX=72, DASH_FLAG=17, MAX_INPUT=33, DASH_COOLDOWN=4.5;
const heroes=[
 {name:'星璃',job:'星光法師',trait:'星術親和',traitDesc:'所有星術傷害 +15%',weapon:'追蹤星彈',desc:'追蹤星光魔彈，穩定遠距攻擊。',hp:110,speed:83,damage:23,rate:.52,shots:1,pierce:0,mode:'homing',color:'#9ce6e2',crit:.08,armor:0,regen:0},
 {name:'夜汐',job:'月輪魔女',trait:'月相共鳴',traitDesc:'元素共鳴額外傷害 +30%',weapon:'月輪散射',desc:'三重月輪，適合清理群怪。',hp:92,speed:94,damage:15,rate:.63,shots:3,pierce:0,mode:'fan',color:'#c5a9ff',crit:.07,armor:0,regen:0},
 {name:'緋櫻',job:'櫻刃劍士',trait:'櫻刃近戰',traitDesc:'75 距離內的敵人受到傷害 +16%',weapon:'櫻刃劍氣',desc:'穿透劍氣，高生命、群體斬擊。',hp:140,speed:83,damage:35,rate:.73,shots:2,pierce:2,mode:'blade',color:'#ffabc8',crit:.08,armor:.05,regen:0},
 {name:'翠羽',job:'疾風弓手',trait:'追風狙擊',traitDesc:'85 距離外的敵人受到傷害 +22%',weapon:'風之箭',desc:'高速遠射，較高暴擊與射程。',hp:95,speed:101,damage:24,rate:.47,shots:1,pierce:1,mode:'arrow',color:'#b7f0bc',crit:.23,armor:0,regen:0},
 {name:'銀曜',job:'聖盾騎士',trait:'月盾堅毅',traitDesc:'受傷後無敵時間延長至 1.05 秒',weapon:'月盾震波',desc:'近距離範圍震波，減傷與高生命。',hp:180,speed:74,damage:39,rate:.72,shots:1,pierce:2,mode:'shield',color:'#ffe2a1',crit:.05,armor:.24,regen:.4},
 {name:'晨曦',job:'祝禱祭司',trait:'晨光救贖',traitDesc:'每擊殺 12 隻敵人回復 8% 最大生命',weapon:'聖光祈禱',desc:'每秒恢復生命，聖光彈與治療。',hp:125,speed:84,damage:23,rate:.58,shots:2,pierce:0,mode:'heal',color:'#ffe2bb',crit:.07,armor:.08,regen:2.2},
 {name:'幽紫',job:'幻影刺客',trait:'影襲處決',traitDesc:'生命低於或等於 40% 的敵人受到傷害 +30%',weapon:'影刃連擊',desc:'迅捷雙刃，高暴擊、近程高速。',hp:98,speed:112,damage:19,rate:.34,shots:2,pierce:1,mode:'dagger',color:'#d9a4ff',crit:.31,armor:0,regen:0}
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
// Difficulty layers reuse the six original environments, with distinct enemy and item scaling.
const tiers=[
 {id:0,name:'普通',hp:1,boss:1,damage:1,speed:1,spawn:1,gold:1,color:'#b8d5bd'},
 {id:1,name:'菁英',hp:2.1,boss:2.6,damage:1.45,speed:1.10,spawn:1.10,gold:1.55,color:'#83c9f8'},
 {id:2,name:'夢魘',hp:4.5,boss:5.6,damage:1.95,speed:1.22,spawn:1.19,gold:2.25,color:'#d2a3ff'},
 {id:3,name:'深淵',hp:9,boss:12,damage:2.65,speed:1.35,spawn:1.30,gold:3.25,color:'#f4b57c'}
];
const tierClear=(p,stage,tier)=>tier===0?p.cleared.includes(stage):((p.tierClears?.[stage]||0)>=tier);
const tierUnlocked=(p,stage,tier)=>Number.isInteger(stage)&&!!stages[stage]&&stage<=p.unlocked&&Number.isInteger(tier)&&!!tiers[tier]&&(tier===0||tierClear(p,stage,tier-1)||p.testTiers===true);
const itemLevel=(stage,tier=0)=>stage+1+tier*stages.length;
const gearScore=it=>it?it.level*10+it.rarity*12+it.enhance*5:0;
const equipmentScore=p=>equippedItems(p).reduce((sum,it)=>sum+gearScore(it),0);
const recommendedScore=(stage,tier=0)=>Math.round(25+stage*48+tier*235);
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
function makeItem(profile,r,stage=0,minR=0,fixedSlot=null,tier=0){
 const roll=r();let quality=roll<.04+.035*tier?3:roll<.23+.08*tier?2:roll<.62+.055*tier?1:0;quality=Math.max(minR,quality);
 const slot=fixedSlot??randInt(r,0,4), level=itemLevel(stage,tier), stats=Object.keys(affixes), selected=[];
 const factors=rarity[quality];for(let i=0;i<factors.n;i++){const k=stats.splice(randInt(r,0,stats.length-1),1)[0],s=affixes[k];selected.push({key:k,value:Math.max(1,Math.round(randInt(r,s.min,s.max)*factors.m*(1+(level-1)*.13)))})}
 return {id:'g'+profile.nextId++,slot,rarity:quality,level,enhance:0,affixes:selected};
}
function newProfile(){let p={version:1,gold:150,unlocked:0,cleared:[],selected:0,stage:0,best:0,bag:[],equipped:[null,null,null,null,null],nextId:1,talents:{}};let r=rng(1265);for(let i=0;i<2;i++){const it=makeItem(p,r,0,0,i);it.rarity=0;it.affixes=it.affixes.slice(0,1);p.bag.push(it);p.equipped[i]=it.id}return p}
function validProfile(p){return p&&p.version===1&&Number.isSafeInteger(p.gold)&&p.gold>=0&&Number.isInteger(p.unlocked)&&p.unlocked>=0&&p.unlocked<stages.length&&Array.isArray(p.bag)&&Array.isArray(p.equipped)&&p.equipped.length===5&&Array.isArray(p.cleared)&&Number.isInteger(p.selected)&&p.selected>=0&&p.selected<heroes.length&&Number.isInteger(p.nextId)}
const itemName=it=>['','精製・','星輝・','月神・'][it.rarity]+bases[it.slot]+(it.enhance?' +'+it.enhance:'');
const intrinsic=it=>{const k=slotStats[it.slot],v=Math.round((k==='health'?14:5)*(1+(it.level-1)*.23)*(1+it.rarity*.35)*(1+it.enhance*.2));return {key:k,value:v}};
const equippedItems=p=>p.equipped.map((id,i)=>p.bag.find(x=>x.id===id&&x.slot===i)||null);
function statsFor(p,i=p.selected){const h=heroes[i], sums={attack:0,health:0,haste:0,speed:0,crit:0,armor:0,magnet:0,regen:0};for(const it of equippedItems(p)){if(!it)continue;for(const a of [intrinsic(it),...it.affixes])sums[a.key]+=a.value}
 return {...h,hp:Math.round(h.hp+sums.health+8*(p.talents?.life||0)),damage:h.damage*(1+sums.attack/100)*(1+.05*(p.talents?.power||0)),rate:Math.max(.16,h.rate/(1+sums.haste/100)),speed:h.speed*(1+sums.speed/100),crit:Math.min(.75,h.crit+sums.crit/100),armor:Math.min(.60,h.armor+sums.armor/100),regen:h.regen+sums.regen,magnet:55+sums.magnet+6*(p.talents?.fortune||0)};
}
function sellValue(it){return 15+it.level*6+it.rarity*20+it.enhance*10}
// Index is the target level; +1 to +4 are guaranteed.
const REFINE_RATES=Object.freeze([100,100,100,100,100,80,60,40,30,20,10,5,3]);
const REFINE_MAX=REFINE_RATES.length-1;
function forgeCost(it){return 45+it.enhance*35+it.rarity*12}
function forgeChance(it){return REFINE_RATES[it.enhance+1]??0}
// Bulk sale always protects equipped and already-refined items, regardless of quality.
function bulkSale(p,maxRarity){
 if(!Number.isInteger(maxRarity)||maxRarity<0||maxRarity>=rarity.length)return {ids:[],count:0,value:0};
 const items=p.bag.filter(it=>it.enhance===0&&!p.equipped.includes(it.id)&&it.rarity<=maxRarity);
 return {ids:items.map(it=>it.id),count:items.length,value:items.reduce((n,it)=>n+sellValue(it),0)};
}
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
 case 'sellBulk':{
  if(!Number.isInteger(cmd.maxRarity)||cmd.maxRarity<0||cmd.maxRarity>=rarity.length)return fail('無效的出售品質');
  const sale=bulkSale(p,cmd.maxRarity);
  if(!sale.count)return fail('沒有可批次出售的裝備');
  // Require the exact previewed set; reject stale views and forged/duplicate IDs atomically.
  if(!Array.isArray(cmd.ids)||cmd.ids.length!==sale.count||new Set(cmd.ids).size!==sale.count||sale.ids.some(id=>!cmd.ids.includes(id)))return fail('背包已變更，請重新確認出售清單');
  if(!Number.isSafeInteger(p.gold+sale.value))return fail('星幣已達上限');
  const ids=new Set(sale.ids);p.bag=p.bag.filter(x=>!ids.has(x.id));p.gold+=sale.value;
  return {ok:true,message:'一鍵出售 '+sale.count+' 件，獲得 '+sale.value+' 星幣',sale:{count:sale.count,value:sale.value}};
 }
 case 'forge':{
  if(!it)return fail('找不到裝備');
  if(!Number.isInteger(it.enhance)||it.enhance<0||it.enhance>=REFINE_MAX)return fail('裝備已達精煉上限');
  const cost=forgeCost(it),from=it.enhance,target=from+1,chance=forgeChance(it);
  if(p.gold<cost)return fail('星幣不足');
  const success=chance===100||r()<chance/100;p.gold-=cost;it.enhance=success?target:Math.max(0,from-1);
  // A failed roll deducts currency and one refine level; persist both changes.
  return {ok:true,refine:{success,from,target,level:it.enhance,chance,cost},message:success?'精煉成功：'+itemName(it)+'（消耗 '+cost+' 星幣）':'精煉失敗：+'+from+' → +'+it.enhance+'（降一級，消耗 '+cost+' 星幣）'};
 }
 case 'reroll':if(!it)return fail('找不到裝備');if(p.gold<rerollCost(it))return fail('星幣不足');p.gold-=rerollCost(it);{const a=Object.keys(affixes),list=[];for(let j=0;j<rarity[it.rarity].n;j++){let k=a.splice(randInt(r,0,a.length-1),1)[0],s=affixes[k];list.push({key:k,value:Math.round(randInt(r,s.min,s.max)*rarity[it.rarity].m*(1+(it.level-1)*.13))})}it.affixes=list}return {ok:true,message:'詞條重鑄完成'};
 case 'talent':{const t=talents.find(t=>t.id===cmd.id);if(!t)return fail('未知天賦');p.talents=p.talents||{};const lv=p.talents[t.id]||0,cost=talentCost(p,t.id);if(lv>=t.max)return fail('天賦已滿級');if(p.gold<cost)return fail('星幣不足');p.gold-=cost;p.talents[t.id]=lv+1;return {ok:true,message:t.name+' 升至 '+(lv+1)+' 級'}}
 case 'buy':{const cost=cmd.quality===1?180:70;if(p.gold<cost)return fail('星幣不足');if(p.bag.length>=BAG_MAX)return fail('背包已滿');p.gold-=cost;let x=makeItem(p,r,p.unlocked,cmd.quality===1?1:0);p.bag.push(x);return {ok:true,message:'購買成功：'+itemName(x)}}
 default:return fail('未知操作');
 }
}
// 僅供開發者自己的測試存檔。線上模式必須先在伺服器驗證角色；不得直接公開為玩家指令。
function developerCommand(profile,op,r=Math.random){
 if(op==='gold'){profile.gold=Math.min(1000000,profile.gold+10000);return {ok:true,message:'測試星幣 +10,000'}}
 if(op==='unlock'){profile.unlocked=stages.length-1;return {ok:true,message:'已解鎖全部關卡（不更改通關紀錄）'}}
 if(op==='tiers'){profile.testTiers=true;profile.unlocked=stages.length-1;return {ok:true,message:'已開啟全部難度的開發者測試權限'}}
 if(op==='endgameGear'){if(profile.bag.length+5>BAG_MAX)return {ok:false,message:'背包至少需要五格空間'};for(let slot=0;slot<5;slot++)profile.bag.push(makeItem(profile,r,5,3,slot,3));return {ok:true,message:'已發放五件 Lv.24 深淵測試裝備'}}
 if(op==='gear'){if(profile.bag.length+5>BAG_MAX)return {ok:false,message:'背包至少需要五格空間'};for(let slot=0;slot<5;slot++)profile.bag.push(makeItem(profile,r,stages.length-1,3,slot));return {ok:true,message:'已發放五件滿級傳說測試裝備'}}
 return {ok:false,message:'未知測試指令'}
}
// Fixed-price equipment exchange. Online callers pass the authoritative player profiles.
const MARKET_FEE=.05,MARKET_LIMIT=12,MARKET_PRICE_MAX=1000000;
const marketSuggested=it=>Math.max(10,Math.round((sellValue(it)*(1.8+it.rarity*.62)+gearScore(it)*1.6)));
const marketValue=price=>price-Math.ceil(price*MARKET_FEE);
const marketFail=message=>({ok:false,message});
function newMarket(){return {next:1,listings:[],history:[]}}
function marketList(m,p,owner,id,price){
 if(!Number.isSafeInteger(price)||price<10||price>MARKET_PRICE_MAX)return marketFail('售價必須為 10～1,000,000 星幣的整數');
 if(m.listings.length>=1000||m.listings.filter(l=>l.seller===owner).length>=MARKET_LIMIT)return marketFail('上架數量已達上限');
 const it=p.bag.find(x=>x.id===id);if(!it||p.equipped.includes(id))return marketFail('只能上架未裝備的持有裝備');
 const listing={id:'m'+m.next++,seller:owner,price,item:clone(it)};
 p.bag=p.bag.filter(x=>x.id!==id);m.listings.push(listing);return {ok:true,message:'已上架 '+itemName(it)+'，售價 '+price+' 星幣',listing:clone(listing)};
}
function marketCancel(m,p,owner,id){
 const l=m.listings.find(x=>x.id===id&&x.seller===owner);
 if(!l)return marketFail('找不到自己的待售裝備');
 if(p.bag.length>=BAG_MAX)return marketFail('背包已滿，請先清理');
 if(p.bag.some(it=>it.id===l.item.id))return marketFail('裝備識別碼重複，無法取回');
 p.bag.push(clone(l.item));m.listings=m.listings.filter(x=>x.id!==id);return {ok:true,message:'已取消上架並取回裝備'};
}
function marketBuy(m,buyer,owner,seller,id,price){
 const l=m.listings.find(x=>x.id===id);
 if(!l||l.price!==price)return marketFail('商品已售出或價格變更，請重新整理');
 if(l.seller===owner)return marketFail('不能購買自己的裝備');
 if(!seller)return marketFail('賣家已不存在');
 if(buyer.bag.length>=BAG_MAX)return marketFail('背包已滿');
 if(buyer.gold<l.price)return marketFail('星幣不足');
 const proceeds=marketValue(l.price);if(!Number.isSafeInteger(seller.gold+proceeds))return marketFail('賣家星幣已達上限');
 const item=clone(l.item);item.id='g'+buyer.nextId++;
 buyer.gold-=l.price;seller.gold+=proceeds;buyer.bag.push(item);m.listings=m.listings.filter(x=>x.id!==id);
 m.history.unshift({id:l.id,seller:l.seller,buyer:owner,price:l.price,proceeds,item:itemName(item),level:item.level,rarity:item.rarity});
 m.history=m.history.slice(0,100);
 return {ok:true,message:'購買成功：'+itemName(item)+'，消耗 '+l.price+' 星幣',item};
}
function marketView(m,owner){return {listings:m.listings.map(l=>({id:l.id,seller:l.seller,own:l.seller===owner,price:l.price,item:clone(l.item)})),history:m.history.filter(h=>h.seller===owner||h.buyer===owner).slice(0,20)}}
function demoMarket(p,owner){
 if(p.demoMarket&&Array.isArray(p.demoMarket.listings)&&Array.isArray(p.demoMarket.history)&&Number.isSafeInteger(p.demoMarket.next))return p.demoMarket;
 const m=newMarket(),npc=newProfile(),r=rng(owner==='developer'?9801:9042);
 for(let i=0;i<15;i++){const tier=i<7?0:i<11?1:i<14?2:3,it=makeItem(npc,r,i%6,i===0?0:i%3,null,tier);m.listings.push({id:'m'+m.next++,seller:'行商（NPC）',price:i===0?95:marketSuggested(it),item:it})}
 p.demoMarket=m;return m;
}
function demoTrade(p,owner,cmd){const m=demoMarket(p,owner);
 if(cmd.type==='list')return marketList(m,p,owner,cmd.id,cmd.price);
 if(cmd.type==='cancel')return marketCancel(m,p,owner,cmd.id);
 if(cmd.type==='buy'){const l=m.listings.find(x=>x.id===cmd.id);if(!l||l.seller!=='行商（NPC）')return marketFail('試玩僅能向 NPC 購買');return marketBuy(m,p,owner,{gold:0},cmd.id,cmd.price)}
 if(cmd.type==='simulate'){const l=m.listings.find(x=>x.id===cmd.id&&x.seller===owner);if(!l)return marketFail('找不到自己的待售裝備');if(l.price>marketSuggested(l.item))return marketFail('模擬買家僅接受建議售價以下');const r=marketBuy(m,{gold:l.price,bag:[],nextId:1},'模擬買家（NPC）',p,l.id,l.price);if(r.ok)r.message='模擬成交：'+itemName(l.item)+'，收到 '+marketValue(l.price)+' 星幣（手續費 '+Math.ceil(l.price*MARKET_FEE)+'）';return r}
 return marketFail('未知交易操作');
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
// Star Awakening: six original active arts, each evolves at rank III with its linked passive.
const arts=[
 {id:'fire',name:'焰星墜',evo:'赤曜天墜',icon:'🔥',color:'#ff9866',passive:'星力增幅',desc:'鎖定敵群，火焰爆炸',evoDesc:'三重爆破與更大範圍',period:2.8},
 {id:'frost',name:'霜花陣',evo:'蒼雪永界',icon:'❄',color:'#99e8ff',passive:'月下祝福',desc:'近身冰霜範圍傷害，敵人減速',evoDesc:'冰晶領域，強力減速',period:3.2},
 {id:'storm',name:'雷羽連鎖',evo:'千穹雷網',icon:'⚡',color:'#ffe38d',passive:'流光',desc:'雷光跳轉多個敵人',evoDesc:'更多跳轉與閃電傷害',period:2.2},
 {id:'blade',name:'巡月飛刃',evo:'月輪千斬',icon:'✦',color:'#ffd0f1',passive:'星雨',desc:'旋行月刃，斬擊周圍敵人',evoDesc:'擴大旋斬並提高攻速',period:2.4},
 {id:'void',name:'影潮',evo:'冥星漩渦',icon:'◉',color:'#c0a1ff',passive:'破界',desc:'在敵群中聚攏怪物並傷害',evoDesc:'大範圍吸引與虛空傷害',period:3.0},
 {id:'light',name:'晨曦聖印',evo:'天光聖域',icon:'☀',color:'#fff1ae',passive:'星月屏障',desc:'聖光治療自己及傷害近敵',evoDesc:'強化治療與大範圍聖光',period:3.5}
];
// A mid-run choice: safe recovery or optional risk for settlement rewards.
const contracts=[
 {id:'watch',name:'守望星契',icon:'♥',desc:'立即回復 25% 最大生命，維持原難度。',bonus:0,spawn:1,hp:1,speed:1},
 {id:'swarm',name:'百獸星契',icon:'✦',desc:'敵人出現間隔縮短 23%，浪潮增加 3 隻；成功通關星幣 +35%，額外稀有以上裝備。',bonus:.35,spawn:1.3,hp:1,speed:1},
 {id:'eclipse',name:'蝕月星契',icon:'◈',desc:'所有敵人生命 +25%、移動速度 +12%；成功通關星幣 +55%，額外稀有以上裝備。',bonus:.55,spawn:1,hp:1.25,speed:1.12}
];
const activeContract=s=>contracts.find(c=>c.id===s.contract)||contracts[0];
const masteryGoals=[
 {id:'awaken',name:'星術覺醒',desc:'進化至少 1 種超武並通關',reward:90,met:s=>s.evolutions>=1},
 {id:'explore',name:'尋寶達人',desc:'開啟至少 2 個寶箱並通關',reward:90,met:s=>s.chests>=2},
 {id:'risk',name:'星契征服',desc:'選擇百獸或蝕月星契並通關',reward:140,met:s=>activeContract(s).bonus>0}
];
const masteryFor=(p,stage)=>masteryGoals.filter(g=>Array.isArray(p.mastery?.[stage])&&p.mastery[stage].includes(g.id));
function unlockMastery(p,s){
 if(s.mode!=='normal'||!s.win)return [];
 const existing=masteryFor(p,s.stage).map(g=>g.id),earned=masteryGoals.filter(g=>!existing.includes(g.id)&&g.met(s));
 if(earned.length){p.mastery=p.mastery||{};p.mastery[s.stage]=[...existing,...earned.map(g=>g.id)]}
 return earned.map(g=>({id:g.id,name:g.name,reward:g.reward+25*s.stage}));
}
const talents=[
 {id:'power',name:'破曉星辰',icon:'✦',desc:'每級增加 5% 基礎傷害',max:5},
 {id:'life',name:'月之守護',icon:'♥',desc:'每級增加 8 最大生命',max:5},
 {id:'fortune',name:'尋星之眼',icon:'◇',desc:'每級增加 6 拾取範圍',max:5}
];
const talentCost=(p,id)=>120+100*(p.talents?.[id]||0);
const mapEvents=[
 {name:'花雨祝福',type:'bless',color:'#ffafd9',desc:'站入櫻花光圈恢復生命'},
 {name:'星霧水域',type:'slow',color:'#69ddeb',desc:'水域使移動減速，繞開或穿越'},
 {name:'風暴漩渦',type:'gust',color:'#bde887',desc:'風暴預警後將角色擊退'},
 {name:'晶石爆裂',type:'blast',color:'#79bcff',desc:'發亮的晶石即將爆裂'},
 {name:'霜寒領域',type:'slow',color:'#d2efff',desc:'冰霜危險區減速並造成傷害'},
 {name:'月蝕詛咒',type:'curse',color:'#ddabff',desc:'紫色法陣會暫時降低傷害'}
];
const affixInfo={fury:{name:'狂暴',color:'#ff9f77'},ward:{name:'護盾',color:'#83c8ff'},split:{name:'分裂',color:'#d9b2ff'},volatile:{name:'爆裂',color:'#ffce79'}};
const eventInfo={chest:{name:'星輝寶箱',icon:'◆',color:'#ffd480'},shrine:{name:'星界神壇',icon:'✦',color:'#bfa6ff'},merchant:{name:'流浪商人',icon:'¤',color:'#9eeec9'}};
function rank(p,id){return p.arts[id]?.rank||0}
function artName(p,id){let a=arts.find(a=>a.id===id);return p.arts[id]?.evolved?a.evo:a.name}
function evolve(s){for(const a of arts){const k=s.p.arts[a.id];if(k&&k.rank===3&&!k.evolved&&s.p.upgrades[a.passive]){k.evolved=true;s.evolutions++;notice(s,'超武覺醒！'+a.evo);effect(s,s.p,95,a.color,.9);}}}
function effect(s,at,ring,color,life=.55){if(s.fx.length<230)s.fx.push({x:at.x,y:at.y,ring,color,life,duration:life})}
function aliveNearest(s,at,max=360,used=[]){let best=null,d=max;for(const e of s.m){let n=dist(e,at);if(e.hp>0&&!used.includes(e.id)&&n<d){d=n;best=e}}return best}
function area(s,at,r,dmg,id){for(const e of s.m){if(e.hp<=0||dist(e,at)>r)continue;if(id==='frost')e.frost=Math.max(e.frost||0,s.p.arts.frost?.evolved?3:1.6);if(id==='void'&&e.kind!=='boss'){e.x+=(at.x-e.x)*.30;e.y+=(at.y-e.y)*.30}hit(s,e,dmg,id)}}
function castArts(s,dt){
 const p=s.p;for(const a of arts){let k=p.arts[a.id];if(!k)continue;k.cd-=dt;if(k.cd>0)continue;
 let target=aliveNearest(s,p,280);if(!target&&a.id!=='light')continue;
 let power=p.damage*(.82+k.rank*.38)*(k.evolved?1.65:1),at={x:p.x,y:p.y};
 const period=a.period*(k.evolved?.72:1)*Math.max(.68,p.rate/heroes[s.hero].rate);
 k.cd=period;
 if(a.id==='fire'){at={x:target.x,y:target.y};let rr=k.evolved?76:36+k.rank*7;area(s,at,rr,power*1.4,a.id);effect(s,at,rr,a.color,.62);if(k.evolved){const used=[target.id];for(let j=0;j<2;j++){const other=aliveNearest(s,p,260,used);if(other){used.push(other.id);area(s,other,48,power*.6,a.id);effect(s,other,48,a.color)}}}}
 else if(a.id==='frost'){let rr=k.evolved?100:48+k.rank*9;area(s,at,rr,power*.88,a.id);effect(s,at,rr,a.color,.85)}
 else if(a.id==='storm'){let used=[],prev=p;for(let i=0;i<(k.evolved?9:2+k.rank);i++){const e=aliveNearest(s,prev,i===0?260:125,used);if(!e)break;used.push(e.id);if(s.fx.length<230)s.fx.push({x:prev.x,y:prev.y,x2:e.x,y2:e.y,life:.25,duration:.25,color:a.color,beam:true});hit(s,e,power,a.id);prev=e}}
 else if(a.id==='blade'){let rr=k.evolved?100:43+k.rank*10;area(s,at,rr,power*1.2,a.id);effect(s,at,rr,a.color,.68)}
 else if(a.id==='void'){at={x:target.x,y:target.y};let rr=k.evolved?96:42+k.rank*9;area(s,at,rr,power*1.1,a.id);effect(s,at,rr,a.color,.72)}
 else{let rr=k.evolved?94:45+k.rank*9;area(s,at,rr,power*.95,a.id);p.hp=Math.min(p.max,p.hp+(k.evolved?15:2+k.rank*2));effect(s,at,rr,a.color,.65)}
 }
}
function reaction(s,e,id,d){if(!arts.some(a=>a.id===id))return d;const old=e.element;let extra=0,name='';
 if(old&&old!==id&&e.elementUntil>s.t&&(!e.reactedAt||s.t-e.reactedAt>.6)){
  const pair=[old,id].sort().join('+');if(pair==='fire+frost'){extra=d*.65;name='蒸爆'}else if(pair==='frost+storm'){extra=d*.6;name='霜雷'}else if(pair==='light+void'){extra=d*.8;name='星蝕'}else if(pair==='fire+storm'){extra=d*.45;name='燃雷'}
  if(extra){if(s.hero===1)extra*=1.30;e.reactedAt=s.t;s.reactions++;effect(s,e,23,'#fff6bb',.33);floating(s,e,name,'#ffeab0');s.damage['元素共鳴']=(s.damage['元素共鳴']||0)+Math.min(extra,Math.max(0,e.hp-d))}
 }
 e.element=id;e.elementUntil=s.t+3.2;return d+extra
}
function floating(s,at,label,color){if(s.fx.length<220)s.fx.push({x:at.x,y:at.y,text:String(label),dy:-19,dx:0,color,life:.65,duration:.65})}
function newEvent(s,type,at=null){
 if(s.events.length>=4)return;
 let a=s.r()*TAU,d=type==='merchant'?85:65+s.r()*32;
 let e={type,x:at?at.x:s.p.x+Math.cos(a)*d,y:at?at.y:s.p.y+Math.sin(a)*d,expires:s.t+38,progress:0,started:false};
 s.events.push(e);notice(s,eventInfo[type].name+'出現！靠近地圖標記。');
}
function rewardChest(s,quality=1){s.chests++;if(s.lootQuality.length<8)s.lootQuality.push(quality);s.p.shards+=9;s.p.xp+=Math.max(3,s.p.lv*2);notice(s,s.chests<=8?'寶箱開啟！結算可領裝備、星晶與旅途晶幣':'寶箱開啟！裝備欄位已滿，獲得星晶與晶幣');effect(s,s.p,58,'#ffdb85',.8)}
const merchantCards=[
 {name:'月露藥水 · 8 晶幣',icon:'♥',desc:'回復 55% 最大生命',cost:8,apply:p=>p.hp=Math.min(p.max,p.hp+p.max*.55)},
 {name:'星力藥劑 · 12 晶幣',icon:'✦',desc:'本局傷害提升 22%',cost:12,apply:p=>p.damage*=1.22},
 {name:'星晶袋 · 10 晶幣',icon:'◇',desc:'獲得當前一級所需星晶',cost:10,apply:p=>p.xp+=p.lv*3},
 {name:'疾風護符 · 9 晶幣',icon:'↯',desc:'本局移動速度 +12%',cost:9,apply:p=>p.speed=Math.min(210,p.speed*1.12)},
 {name:'月盾精華 · 11 晶幣',icon:'◈',desc:'本局減傷 +7%',cost:11,apply:p=>p.armor=Math.min(.72,p.armor+.07)},
 {name:'流光沙漏 · 12 晶幣',icon:'✧',desc:'本局主武器攻擊間隔縮短 12%',cost:12,apply:p=>p.rate=Math.max(.1,p.rate*.88)},
 {name:'刷新商品 · 4 晶幣',icon:'↻',desc:'重新抽出三項補給',cost:4,refresh:true,apply:()=>{}},
 {name:'離開商人',icon:'→',desc:'保留旅途晶幣',cost:0,apply:()=>{}}
];
function shopOptions(s){let a=[0,1,2,3,4,5];for(let i=a.length-1;i>0;i--){let j=randInt(s.r,0,i);[a[i],a[j]]=[a[j],a[i]]}return [...a.slice(0,3),6,7]}
function eventStep(s,dt){
 const p=s.p,st=stages[s.stage];
 if(s.t>=s.nextEvent&&s.t<s.duration-12){let types=['chest','shrine','merchant'];newEvent(s,types[s.eventCount<3?s.eventCount:randInt(s.r,0,2)]);s.eventCount++;s.nextEvent+=21+randInt(s.r,-2,3)}
 if(s.t>=s.nextZone&&s.t<s.duration-6){const m=mapEvents[s.stage],a=s.r()*TAU,d=m.type==='bless'?40:6+s.r()*28;s.zones.push({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d,r:m.type==='bless'?36:42+s.stage*2,life:['blast','gust'].includes(m.type)?2.25:6,warn:['blast','gust'].includes(m.type)?1.7:.9,type:m.type,color:m.color,hit:false});s.nextZone+=16;notice(s,m.name+'：'+m.desc)}
 for(const z of s.zones){z.life-=dt;z.warn-=dt;if(z.warn>0||dist(z,p)>z.r)continue;
  if(z.type==='bless'){p.hp=Math.min(p.max,p.hp+dt*7)}
  else if(z.type==='blast'&&!z.hit){z.hit=true;hurt(s,13+s.stage*3)}
  else if(z.type==='gust'&&!z.hit){z.hit=true;const a=Math.atan2(p.y-z.y,p.x-z.x);p.x+=Math.cos(a)*46;p.y+=Math.sin(a)*46;hurt(s,9);notice(s,'風暴擊退！')}
  else if(z.type==='curse'){p.curseUntil=s.t+2.5;hurt(s,8)}
  else if(z.type==='slow'&&s.stage===4){hurt(s,6+s.stage)}
 }
 s.zones=s.zones.filter(z=>z.life>0);
 for(const e of s.events){if(e.expires<s.t)continue;const d=dist(e,p);
  if(e.type==='chest'&&d<23){e.expires=-1;rewardChest(s,e.quality||1)}
  else if(e.type==='merchant'&&d<23&&s.phase==='play'){e.expires=-1;s.phase='upgrade';s.choiceKind='merchant';s.choices=shopOptions(s)}
  else if(e.type==='shrine'){
   if(d<35){if(!e.started){e.started=true;for(let j=0;j<4;j++)spawnEnemy(s,st.types[j%st.types.length]==='elite'?'slime':st.types[j%st.types.length]);notice(s,'守住神壇 5 秒！')}
     e.progress+=dt;if(e.progress>=5){e.expires=-1;s.shrines++;p.hp=Math.min(p.max,p.hp+p.max*.25);rewardChest(s,2);notice(s,'神壇守護成功！獲得稀有裝備與祝福')}}
   else if(e.started)e.progress=Math.max(0,e.progress-dt*.6)
  }
 }
 s.events=s.events.filter(e=>e.expires>=s.t);
}

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const directions=Array.from({length:17},(_,i)=>i===0?{x:0,y:0}:{x:Math.cos((i-1)*TAU/16),y:Math.sin((i-1)*TAU/16)});
function dirFor(x,y){if(Math.hypot(x,y)<.1)return 0;return 1+((Math.round(Math.atan2(y,x)*16/TAU)+16)%16)}
const runLimit=(stage,mode='normal')=>mode==='endless'?ENDLESS_LIMIT:stages[stage].duration+75;
function newRun(profile,stage,hero,seed,mode='normal',tier=0){if(!tierUnlocked(profile,stage,tier)||!heroes[hero]||!['normal','endless'].includes(mode)||(mode==='endless'&&(stage!==5||tier!==0)))throw Error('Stage/class unavailable');
 const h=statsFor(profile,hero);return {stage,hero,mode,tier,duration:mode==='endless'?ENDLESS_LIMIT:stages[stage].duration,bosses:0,nextBossAt:65,seed:seed>>>0,r:rng(seed),ticks:0,t:0,phase:'play',win:false,p:{...h,x:0,y:0,hp:h.hp,max:h.hp,lv:1,xp:0,kills:0,nova:0,novaCD:0,upgrades:{},arts:{},shards:0,inv:0,face:1,moving:false,dashCD:0,dashT:0,dashX:1,dashY:0,lastDir:1},m:[],b:[],xp:[],hazards:[],fx:[],boss:null,bossSpawned:false,bossKilled:false,spawn:0,cd:0,eliteAt:25,nextId:1,choices:[],choiceKind:'level',events:[],zones:[],contract:null,dashes:0,openingAt:null,firstArtAt:null,nextEvent:7,nextZone:14,eventCount:0,waveAt:18,chests:0,shrines:0,evolutions:0,reactions:0,lootQuality:[],gearDrops:[],farmLoot:[],damage:{},notice:'',noticeAt:0};}
function notice(s,msg){s.notice=msg;s.noticeAt=s.t+2.1}
function spawnEnemy(s,kind){let r=s.r, a=r()*TAU,rad=kind==='boss'?127:kind==='elite'?125:112+r()*40,st=stages[s.stage],base=kind==='boss'?385+st.duration*.9:kind==='elite'?96:kind==='wisp'?20:kind==='bat'?19:28;
 const contract=activeContract(s),tier=tiers[s.tier||0];let hp=Math.round((kind==='boss'?tier.boss:tier.hp)*contract.hp*(base+(kind==='boss'?0:Math.floor(s.t/30)*6))*st.scale*(s.mode==='endless'?1+Math.floor(s.t/60)*.22:1));
 let e={id:s.nextId++,kind,x:s.p.x+Math.cos(a)*rad,y:s.p.y+Math.sin(a)*rad,hp,max:hp,r:kind==='boss'?22:kind==='elite'?10:kind==='bat'?7:8,speed:(kind==='boss'?30:kind==='elite'?25:kind==='bat'?39:kind==='wisp'?27:21)*(1+s.stage*.045)*contract.speed*tier.speed,shot:2.3,flash:0};if(kind==='elite'){e.affix=Object.keys(affixInfo)[randInt(r,0,3)];if(e.affix==='fury')e.speed*=1.42;if(e.affix==='ward'){e.hp*=1.45;e.max=e.hp}}s.m.push(e);if(kind==='boss'){s.boss=e;s.bossSpawned=true;notice(s,'警告：'+st.boss+' 降臨！')}return e}
function burst(s,x,y,color,count=4){for(let i=0;i<count&&s.fx.length<190;i++){const a=(i/count)*TAU;s.fx.push({x,y,dx:Math.cos(a)*31,dy:Math.sin(a)*31,life:.3,color})}}
function hurt(s,v){const p=s.p;if(p.inv>0||p.hp<=0)return;p.hp=Math.max(0,p.hp-v*tiers[s.tier||0].damage*(1-p.armor));p.inv=s.hero===4?1.05:.68;burst(s,p.x,p.y,'#ff98ad',8)}
function traitDamage(hero,p,e,source){
 const distance=dist(p,e);
 if(hero===0&&arts.some(a=>a.id===source))return 1.15;
 if(hero===2&&distance<=75)return 1.16;
 if(hero===3&&distance>=85)return 1.22;
 if(hero===6&&e.hp<=e.max*.4)return 1.30;
 return 1;
}
function hit(s,e,d,source='主武器'){if(e.hp<=0||d<=0)return;d*=traitDamage(s.hero,s.p,e,source);if(s.p.curseUntil>s.t)d*=.70;let base=d;if(e.affix==='ward'&&e.hp>e.max*.48)d*=.82;let raw=d;d=reaction(s,e,source,d);const label=arts.some(a=>a.id===source)?artName(s.p,source):source;s.damage[label]=(s.damage[label]||0)+Math.min(e.hp,raw);if(d>=s.p.damage*1.4||e.kind==='boss')floating(s,e,Math.round(d),base>=s.p.damage*1.8?'#ffdb83':'#ffffff');e.hp-=d;e.flash=.09;if(e.hp<=0){s.p.kills++;if(s.hero===5&&s.p.kills%12===0){s.p.hp=Math.min(s.p.max,s.p.hp+s.p.max*.08);floating(s,s.p,'晨光 +'+Math.round(s.p.max*.08),'#b0f9d1')}s.p.shards+=e.kind==='elite'?5:e.kind==='boss'?15:1;s.xp.push({x:e.x,y:e.y,v:e.kind==='boss'?24:e.kind==='elite'?7:1});burst(s,e.x,e.y,e.kind==='boss'?'#ffb6e0':'#c8b0ff',e.kind==='boss'?18:5);
 if((e.kind==='boss'&&s.farmLoot.length<16)||(e.kind!=='boss'&&s.farmLoot.length+s.gearDrops.length<15&&(e.kind==='elite'||s.p.kills%45===0))){const quality=e.kind==='boss'?Math.min(3,2+(s.tier===3?1:0)):e.kind==='elite'?Math.min(2,1+Math.floor((s.tier||0)/2)):Math.max(0,(s.tier||0)-1);
  if(e.kind==='boss'){s.farmLoot.push({quality,source:'boss'});notice(s,'首領戰利品已入袋！')}
  else s.gearDrops.push({x:e.x,y:e.y,quality,source:e.kind==='elite'?'elite':'mob'});
 }
 if(e.affix==='volatile'&&s.zones.length<16)s.zones.push({x:e.x,y:e.y,r:29,life:1.55,warn:1.1,type:'blast',color:'#ffd180',hit:false});
 if(e.affix==='split'&&s.m.length<125){for(let j=0;j<2;j++){const a=j*Math.PI;let q=spawnEnemy(s,'slime');q.x=e.x+Math.cos(a)*14;q.y=e.y+Math.sin(a)*14;q.hp=q.max=Math.max(7,e.max*.12)}}
 if(e.kind==='elite'&&s.events.length<4){newEvent(s,'chest',e);s.events.at(-1).quality=2}
 if(e.kind==='boss'){s.bossKilled=true;s.bosses++;notice(s,stages[s.stage].boss+' 已擊破！')}}}
function shoot(s){const p=s.p;let target=null,range=Infinity;for(let e of s.m){if(e.hp<=0)continue;let d=dist(p,e);if(d<range){target=e;range=d}}if(!target||range>360)return;const st=stages[s.stage];if(s.t>=s.duration&&s.boss&&s.boss.hp>0&&dist(p,s.boss)<290){target=s.boss;range=dist(p,s.boss)}let a=Math.atan2(target.y-p.y,target.x-p.x);
 if(p.mode==='shield'){const rr=66+p.shots*12;p.hp=Math.min(p.max,p.hp+.6);if(range>rr)return;for(let e of s.m)if(dist(p,e)<rr)hit(s,e,p.damage*(1+p.pierce*.1)*(s.r()<p.crit?1.8:1));s.fx.push({x:p.x,y:p.y,life:.35,ring:rr,color:p.color});s.cd=p.rate;return}
 const sp=p.mode==='arrow'?330:p.mode==='dagger'?280:242,life=p.mode==='dagger'?.56:p.mode==='blade'?1.1:p.mode==='arrow'?1.6:1.4; if(p.mode==='dagger'&&range>155)return;
 for(let i=0;i<p.shots;i++){let ang=a+(i-(p.shots-1)/2)*(p.mode==='fan'?.24:.12);s.b.push({x:p.x,y:p.y,dx:Math.cos(ang)*sp,dy:Math.sin(ang)*sp,life,damage:p.damage*(s.r()<p.crit?1.8:1),pierce:p.pierce,hit:[],color:p.color,homing:p.mode==='homing'&&i===0,mode:p.mode});}
 s.cd=p.rate;
}
function enemyShot(s,e){if(s.hazards.length>220)return;let aim=Math.atan2(s.p.y-e.y,s.p.x-e.x),pat=e.kind==='boss'?(e.hp<e.max*.5?'chaos':stages[s.stage].pattern):'aim',angles=[];
 if(pat==='ring')angles=Array.from({length:10},(_,i)=>aim+i*TAU/10);
 if(pat==='aim')angles=Array.from({length:e.kind==='boss'?7:3},(_,i)=>aim+(i-(e.kind==='boss'?3:1))*.17);
 if(pat==='spiral')angles=Array.from({length:12},(_,i)=>s.t*.85+i*TAU/12);
 if(pat==='cross')angles=Array.from({length:8},(_,i)=>Math.PI/4*i+s.t*.25);
 if(pat==='double')angles=Array.from({length:16},(_,i)=>aim+i*TAU/16);
 if(pat==='chaos')angles=[...Array.from({length:12},(_,i)=>s.t*.62+i*TAU/12),aim-.18,aim,aim+.18];
 for(let i=0;i<angles.length;i++){let speed=(pat==='double'&&i%2===0?49:68)+s.stage*5;s.hazards.push({x:e.x,y:e.y,dx:Math.cos(angles[i])*speed,dy:Math.sin(angles[i])*speed,life:4.1,r:e.kind==='boss'?4:3})}
}
function choiceCard(s,id){if(s.choiceKind==='contract')return contracts[id];if(s.choiceKind==='merchant'){const u=merchantCards[id];return {...u,disabled:s.p.shards<u.cost}}if(id<upgrades.length)return upgrades[id];const a=arts[id-upgrades.length],k=s.p.arts[a.id];return {name:a.name+' · '+(k?'升至 '+(k.rank+1)+' 級':'新技能'),desc:a.desc+'｜III 級 + '+a.passive+' → '+a.evo,icon:a.icon}}
function checkLevel(s){const p=s.p;if(p.xp<p.lv*3||s.phase!=='play')return;p.xp-=p.lv*3;p.lv++;p.hp=Math.min(p.max,p.hp+10);s.phase='upgrade';s.choiceKind='level';let a=upgrades.map((_,i)=>i).filter(i=>!upgrades[i].ok||upgrades[i].ok(p));const available=arts.map((v,i)=>i+upgrades.length).filter(i=>{let k=p.arts[arts[i-upgrades.length].id];return k?k.rank<3:Object.keys(p.arts).length<3});const shuffle=list=>{for(let i=list.length-1;i>0;i--){let j=randInt(s.r,0,i);[list[i],list[j]]=[list[j],list[i]]}return list};shuffle(a);shuffle(available);
 if(p.lv===2){s.openingAt=s.t;s.choices=[...available,...a].slice(0,3);return}
 const owned=available.filter(id=>p.arts[arts[id-upgrades.length].id]);
 const picks=[];if(owned.length)picks.push(owned[0]);else if(available.length)picks.push(available[0]);
 const linked=arts.find(v=>p.arts[v.id]?.rank===3&&!p.arts[v.id].evolved&&!p.upgrades[v.passive]);
 if(linked){const id=upgrades.findIndex(v=>v.name===linked.passive);if(a.includes(id)){picks.push(id);a=a.filter(v=>v!==id)}}
 else if(p.lv<=4){const other=available.find(id=>!picks.includes(id));if(other!==undefined)picks.push(other)}
 s.choices=[...picks,...a].slice(0,3)}
function checkContract(s){
 if(s.contract===null&&s.t>=25&&s.t<s.duration-10&&s.phase==='play'){s.phase='upgrade';s.choiceKind='contract';s.choices=[0,1,2]}
}
function applyContract(s,index){
 const c=contracts[index];if(!c)return false;s.contract=c.id;
 if(c.id==='watch')s.p.hp=Math.min(s.p.max,s.p.hp+s.p.max*.25);
 else if(c.id==='eclipse'){for(const e of s.m){e.max=Math.round(e.max*c.hp);e.hp=Math.min(e.max,e.hp*c.hp);e.speed*=c.speed}}
 notice(s,'簽訂 '+c.name+'！');effect(s,s.p,95,'#d8b8ff',.9);return true;
}

function choose(s,index){if(s.phase!=='upgrade'||!Number.isInteger(index)||index<0||index>=s.choices.length)return false;const id=s.choices[index],p=s.p;
 if(s.choiceKind==='contract'){if(!applyContract(s,id))return false}
 else if(s.choiceKind==='merchant'){const u=merchantCards[id];if(!u||p.shards<u.cost)return false;p.shards-=u.cost;if(u.refresh){s.choices=shopOptions(s);return true}u.apply(p);if(u.cost)notice(s,'交易完成：'+u.name)}
 else if(id<upgrades.length){let u=upgrades[id];u.apply(p);p.upgrades[u.name]=(p.upgrades[u.name]||0)+1}
 else{const a=arts[id-upgrades.length];let k=p.arts[a.id];if(k)k.rank++;else{p.arts[a.id]={rank:1,evolved:false,cd:.1};if(s.firstArtAt===null)s.firstArtAt=s.t}}
 s.phase='play';s.choiceKind='level';s.choices=[];evolve(s);checkLevel(s);return true}
function finish(s,win){s.phase='end';s.win=win}
// 每幀固定 1/30 秒，輸入僅允許 17 種方向及對應星閃旗標（0–33）。伺服器重演同一時序。
function step(s,dir){if(s.phase!=='play'||!Number.isInteger(dir)||dir<0||dir>MAX_INPUT)return false;
 const dash=dir>=DASH_FLAG;dir%=DASH_FLAG;const dt=DT,p=s.p,st=stages[s.stage],v=directions[dir];if(p.hp<=0){finish(s,false);return true}s.t=++s.ticks*dt;const slow=s.zones.some(z=>z.type==='slow'&&z.warn<=0&&dist(z,p)<z.r)?.65:1;p.dashCD=Math.max(0,p.dashCD-dt);p.inv=Math.max(0,p.inv-dt);
 if(dir)p.lastDir=dir;
 if(dash&&p.dashCD<=.000001){const d=directions[p.lastDir||1];p.dashT=.20;p.dashCD=DASH_COOLDOWN;p.dashX=d.x;p.dashY=d.y;p.inv=Math.max(p.inv,.34);s.dashes++;effect(s,p,24,'#c0efff',.34);notice(s,'星閃！')}
 const isDash=p.dashT>0;
 const movement=isDash?{x:p.dashX,y:p.dashY}:v,moveSpeed=isDash?Math.max(240,p.speed*3.4):p.speed*slow;
 p.x+=movement.x*moveSpeed*dt;p.y+=movement.y*moveSpeed*dt;p.moving=dir!==0||isDash;if(Math.abs(movement.x)>.05)p.face=Math.sign(movement.x);if(isDash)p.dashT=Math.max(0,p.dashT-dt);p.hp=Math.min(p.max,p.hp+p.regen*dt);
 if(s.ticks===1)for(let j=0;j<4;j++)spawnEnemy(s,j%2?'wisp':'slime');
 if(s.ticks===75&&p.lv===1)p.xp=Math.max(p.xp,p.lv*3);
 const contract=activeContract(s),tier=tiers[s.tier||0];s.spawn-=dt;if(s.t<s.duration&&s.spawn<=0&&s.m.length<135){
  const batch=1+(s.t>=22&&s.t< s.duration-10?1:0);
  for(let j=0;j<batch&&s.m.length<135;j++){let k=st.types[randInt(s.r,0,st.types.length-1)];if(k==='elite'&&(s.t<35||s.r()<.68))k='slime';spawnEnemy(s,k)}
  s.spawn=Math.max(.24,(st.spawn*.76-s.t*.0022)/(contract.spawn*tier.spawn));
 }
 if(s.t>=s.waveAt&&s.t<s.duration-15){for(let j=0;j<Math.min(7+s.stage+(s.contract==='swarm'?3:0),14)&&s.m.length<135;j++)spawnEnemy(s,st.types[j%st.types.length]==='elite'?'slime':st.types[j%st.types.length]);s.waveAt+=23;notice(s,'怪物浪潮來襲！')}
 if(s.t>=s.eliteAt&&s.eliteAt<s.duration-20){spawnEnemy(s,'elite');s.eliteAt+=30}if(s.mode==='endless'){if(s.t>=s.nextBossAt&&(!s.boss||s.boss.hp<=0)){spawnEnemy(s,'boss');s.bossKilled=false;s.nextBossAt=s.t+65;notice(s,'無盡試煉 · 第 '+(s.bosses+1)+' 位首領降臨！')}}else if(s.t>=s.duration-25&&!s.bossSpawned)spawnEnemy(s,'boss');
 s.cd-=dt;if(s.cd<=0)shoot(s);castArts(s,dt);
 for(const e of s.m){if(e.hp<=0)continue;let a=Math.atan2(p.y-e.y,p.x-e.x),d=dist(e,p),speed=(e.speed+Math.min(12,s.t*.065))*((e.frost||0)>0?.58:1)+(e.kind==='boss'&&d>95?Math.min(125,(d-95)*1.1):0);e.frost=Math.max(0,(e.frost||0)-dt);e.x+=Math.cos(a)*speed*dt;e.y+=Math.sin(a)*speed*dt;e.flash=Math.max(0,e.flash-dt);if(d<e.r+7)hurt(s,(e.kind==='boss'?17:e.kind==='elite'?12:7)*(1+s.stage*.12));if(e.kind==='boss'&&e.hp<e.max*.5&&!e.enraged){e.enraged=true;notice(s,'首領進入第二階段！');e.speed*=1.20;effect(s,e,68,'#ff83bc',.9)}
 if(e.kind==='boss'||e.kind==='elite'){e.shot-=dt;if(e.shot<=0&&d<290){enemyShot(s,e);e.shot=(e.kind==='boss'?Math.max(.95,2.2-s.stage*.11-(e.enraged?.55:0)):4)/tier.speed}}}
 for(const b of s.b){if(b.homing){let en=null,d=125;for(let e of s.m){let l=dist(e,b);if(e.hp>0&&!b.hit.includes(e.id)&&l<d){d=l;en=e}}if(en){let a=Math.atan2(en.y-b.y,en.x-b.x);b.dx=b.dx*(1-dt*6)+Math.cos(a)*242*dt*6;b.dy=b.dy*(1-dt*6)+Math.sin(a)*242*dt*6}}
 b.x+=b.dx*dt;b.y+=b.dy*dt;b.life-=dt;for(let e of s.m){if(b.life>0&&e.hp>0&&!b.hit.includes(e.id)&&dist(b,e)<e.r+5){hit(s,e,b.damage);b.hit.push(e.id);if(b.pierce--<=0){b.life=0;break}}}}
 for(const b of s.hazards){b.x+=b.dx*dt;b.y+=b.dy*dt;b.life-=dt;if(b.life>0&&dist(b,p)<b.r+6){hurt(s,10+s.stage*2);b.life=0}}
 if(p.nova){p.novaCD-=dt;if(p.novaCD<=0){p.novaCD=3;let rr=42+p.nova*8;for(let e of s.m)if(dist(p,e)<rr)hit(s,e,24+p.nova*23,'星環護體');s.fx.push({x:p.x,y:p.y,life:.35,ring:rr,color:p.color})}}
 for(const x of s.xp){let d=dist(x,p);if(d<p.magnet&&d>0){const z=Math.min(170,d/dt);x.x+=(p.x-x.x)/d*z*dt;x.y+=(p.y-x.y)/d*z*dt}if(dist(x,p)<10){p.xp+=x.v;x.v=0}}
 for(const item of s.gearDrops){const d=dist(item,p);if(d<Math.max(28,p.magnet*.68)&&d>0){const speed=Math.min(170,d/dt);item.x+=(p.x-item.x)/d*speed*dt;item.y+=(p.y-item.y)/d*speed*dt}if(dist(item,p)<12){s.farmLoot.push({quality:item.quality,source:item.source});item.taken=true;notice(s,'拾取 '+rarity[item.quality].name+'以上裝備！')}}
 s.gearDrops=s.gearDrops.filter(item=>!item.taken&&dist(item,p)<430);
 eventStep(s,dt);
 for(let f of s.fx){f.life-=dt;if(!f.ring&&!f.beam){f.x+=f.dx*dt;f.y+=f.dy*dt}}
 s.m=s.m.filter(e=>e.hp>0&&(e.kind==='boss'||dist(e,p)<410));s.b=s.b.filter(b=>b.life>0).slice(-250);s.hazards=s.hazards.filter(b=>b.life>0);s.xp=s.xp.filter(e=>e.v).slice(-280);s.fx=s.fx.filter(f=>f.life>0);
 if(p.hp<=0){finish(s,false);return true}if(s.mode==='endless'){if(s.t>=s.duration){finish(s,true);return true}}else{if(s.t>=s.duration+75){finish(s,false);return true}if(s.t>=s.duration&&s.bossKilled){finish(s,true);return true}}checkLevel(s);checkContract(s);return true
}
function settle(profile,s,r=Math.random){if(s.phase!=='end')throw Error('Run incomplete');
 const tier=s.tier||0,rule=tiers[tier],first=s.mode==='normal'&&s.win&&!tierClear(profile,s.stage,tier);
 const baseReward=Math.floor((Math.floor(s.p.kills*.65)+Math.floor(s.t*.24)+(s.win?80+35*s.stage:0)+(first?50+50*tier:0)+s.chests*9+s.shrines*12+(s.mode==='endless'?s.bosses*38:0))*rule.gold),loot=[];
 const contract=activeContract(s),contractReward=s.win?Math.floor(baseReward*contract.bonus):0,mastery=tier===0?unlockMastery(profile,s):[],masteryReward=mastery.reduce((v,g)=>v+g.reward,0),reward=baseReward+contractReward+masteryReward;profile.gold+=reward;profile.best=Math.max(profile.best,s.p.kills);
 const drop=(quality,source)=>{const it=makeItem(profile,r,s.stage,quality,null,tier);loot.push(it);return it};
 if(s.win){if(first){if(tier===0){profile.cleared.push(s.stage);profile.unlocked=Math.min(stages.length-1,Math.max(profile.unlocked,s.stage+1))}else{profile.tierClears=profile.tierClears||{};profile.tierClears[s.stage]=Math.max(profile.tierClears[s.stage]||0,tier)}}const n=first?3:2;for(let i=0;i<n;i++)drop(i===0?(first||tier>0?2:1):Math.max(0,tier-1),'clear')}
 else if(s.p.kills>=15)drop(0,'loss');
 if(s.mode==='endless'){profile.endlessBest=Math.max(profile.endlessBest||0,Math.floor(s.t));for(let i=0;i<Math.min(s.bosses,6);i++)drop(2,'endless')}
 if(s.win&&contract.bonus>0)drop(2,'contract');
 for(const quality of s.lootQuality.slice(0,8))drop(Math.max(quality,tier-1),'event');
 const collected=s.farmLoot.slice(0,16);for(const item of collected)drop(item.quality,item.source);
 let overflow=0;for(const it of loot)if(!addItem(profile,it))overflow+=sellValue(it);
 return {win:s.win,first,reward,loot,overflow,kills:s.p.kills,seconds:Math.floor(s.t),level:s.p.lv,stage:s.stage,hero:s.hero,mode:s.mode,tier,bosses:s.bosses,chests:s.chests,shrines:s.shrines,evolutions:s.evolutions,reactions:s.reactions,damage:s.damage,contract:s.contract,contractReward,mastery,masteryReward,dashes:s.dashes,firstArtAt:s.firstArtAt,farmCount:collected.length,itemLevel:itemLevel(s.stage,tier)};
}
// 重演必須逐筆驗證方向、步數與升級選項，拒絕未完成或超額遊戲。
function replay(profile,stage,hero,seed,log,mode='normal',tier=0){if(!Array.isArray(log)||log.length>20000)throw Error('invalid log');let s=newRun(profile,stage,hero,seed,mode,tier),max=Math.ceil((runLimit(stage,mode)+1)*30);for(const entry of log){if(!Array.isArray(entry)||entry.length!==2||!entry.every(Number.isInteger))throw Error('invalid input');let [d,n]=entry;if(n===0){if(!choose(s,d))throw Error('invalid upgrade');continue}if(n<1||n>900||d<0||d>MAX_INPUT||s.ticks+n>max)throw Error('invalid input range');for(let i=0;i<n;i++)if(!step(s,d))throw Error('input outside battle')}if(s.phase!=='end')throw Error('run not finished');return s}
return {VERSION,tiers,tierClear,tierUnlocked,itemLevel,gearScore,equipmentScore,recommendedScore,MARKET_FEE,MARKET_LIMIT,MARKET_PRICE_MAX,marketSuggested,marketValue,newMarket,marketList,marketCancel,marketBuy,marketView,demoMarket,demoTrade,ENDLESS_LIMIT,DASH_FLAG,MAX_INPUT,DASH_COOLDOWN,contracts,masteryGoals,masteryFor,traitDamage,runLimit,TAU,DT,BAG_MAX,heroes,stages,slots,rarity,affixes,upgrades,arts,talents,talentCost,mapEvents,affixInfo,eventInfo,artName,choiceCard,clone,rng,newProfile,validProfile,statsFor,itemName,intrinsic,equippedItems,sellValue,bulkSale,REFINE_RATES,REFINE_MAX,forgeCost,forgeChance,rerollCost,command,newRun,step,choose,settle,replay,dirFor,makeItem,developerCommand};
});
