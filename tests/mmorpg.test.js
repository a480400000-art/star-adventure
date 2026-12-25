const assert=require('node:assert/strict'),E=require('../shared/engine'),{simulate}=require('./simulation');
let p=E.newProfile();
assert.equal(E.tierUnlocked(p,0,0),true);assert.equal(E.tierUnlocked(p,0,1),false);assert.equal(E.tierUnlocked(p,1,0),false);
assert.throws(()=>E.newRun(p,0,0,1,'normal',3));assert.throws(()=>E.newRun(p,0,0,1,'normal',-1));assert.throws(()=>E.newRun(p,0,0,1,'normal','0'));
for(let t=0;t<4;t++){
 const {s,log}=simulate(p,0,2,1234,{tier:t,dash:true});
 assert(s.win,'tier '+t);assert(s.farmLoot.some(l=>l.source==='boss'),'boss loot guaranteed');
 const check=E.replay(p,0,2,1234,log,'normal',t);assert.deepEqual(check.farmLoot,s.farmLoot);assert.equal(check.p.kills,s.p.kills);
 const r=E.settle(p,s,E.rng(811+t));assert(r.first);assert(r.farmCount>0);assert(r.loot.every(it=>it.level===E.itemLevel(0,t)));assert(E.tierClear(p,0,t));
 if(t<3)assert(E.tierUnlocked(p,0,t+1));if(t===0)assert.equal(p.unlocked,1);
 for(let slot=0;slot<5;slot++){let best=p.bag.filter(it=>it.slot===slot).sort((a,b)=>E.gearScore(b)-E.gearScore(a))[0];if(best)E.command(p,{type:'equip',id:best.id})}
 console.log('PASS '+E.tiers[t].name+' 逐級解鎖，掉落 Lv.'+r.itemLevel+'，拾取 '+r.farmCount+' 件，星幣 '+r.reward+'，裝評 '+E.equipmentScore(p));
}
let starter=E.newProfile();starter.cleared=[0];starter.tierClears={0:2};
let normal=E.newRun(starter,0,0,1,'normal',0),abyss=E.newRun(starter,0,0,1,'normal',3);E.step(normal,0);E.step(abyss,0);assert(abyss.m[0].max>=normal.m[0].max*8);assert(abyss.m[0].speed>normal.m[0].speed);
const under=simulate(starter,0,0,1234,{tier:3,dash:true}).s;assert(!under.win,'starter equipment should struggle in abyss');
p=E.newProfile();E.developerCommand(p,'tiers');E.developerCommand(p,'endgameGear',E.rng(2));assert(p.bag.filter(x=>x.level===24).length===5);assert(E.tierUnlocked(p,5,3));assert.equal(p.cleared.length,0);
console.log('PASS 深淵數值、入門裝備敗北、獨立開發者權限');
const m=E.newMarket(),seller=E.newProfile(),buyer=E.newProfile();
const item=E.makeItem(seller,E.rng(13),5,3,1,3);item.enhance=8;seller.bag.push(item);const saved=E.clone(item);
assert(!E.marketList(m,seller,'alice',seller.equipped[0],100).ok);assert(!E.marketList(m,seller,'alice',item.id,-1).ok);
let list=E.marketList(m,seller,'alice',item.id,101);assert(list.ok);assert(!seller.bag.some(x=>x.id===item.id));assert(!E.marketList(m,seller,'alice',item.id,101).ok);assert(!E.marketCancel(m,buyer,'bob',list.listing.id).ok);
assert(!E.marketBuy(m,buyer,'bob',seller,list.listing.id,1).ok);assert(!E.marketBuy(m,seller,'alice',seller,list.listing.id,101).ok);
const purchase=E.marketBuy(m,buyer,'bob',seller,list.listing.id,101);assert(purchase.ok);assert.equal(buyer.gold,49);assert.equal(seller.gold,245);assert.deepEqual({...purchase.item,id:saved.id},saved);assert(!E.marketBuy(m,buyer,'bob',seller,list.listing.id,101).ok);
assert.equal(E.marketView(m,'alice').history.length,1);assert.equal(E.marketView(m,'charlie').history.length,0);
let listing=E.marketList(m,buyer,'bob',purchase.item.id,76);assert(listing.ok);assert(E.marketCancel(m,buyer,'bob',listing.listing.id).ok);assert(!E.marketCancel(m,buyer,'bob',listing.listing.id).ok);assert(buyer.bag.includes(buyer.bag.find(x=>x.id===purchase.item.id)));
console.log('PASS 真實裝備託管、固定售價、5% 費用、物品 ID 重派、權限、防偽價與重複購買、取回');
let demo=E.newProfile(),nm=E.demoMarket(demo,'player'),first=nm.listings[0];assert(E.demoTrade(demo,'player',{type:'buy',id:first.id,price:first.price}).ok);let d=demo.bag.at(-1);
assert(E.demoTrade(demo,'player',{type:'list',id:d.id,price:10}).ok);let owned=E.marketView(nm,'player').listings.find(l=>l.own);const bal=demo.gold;const simulated=E.demoTrade(demo,'player',{type:'simulate',id:owned.id});assert(simulated.ok);assert(simulated.message.includes('收到 9 星幣'));assert.equal(demo.gold,bal+9);assert(E.demoMarket(demo,'player')===nm);assert.equal(E.demoMarket(E.newProfile(),'developer').listings.length,15);
console.log('PASS NPC 試玩市場持久化與模擬成交');
