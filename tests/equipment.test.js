/* V0.7.2: exact boundary odds, atomic bulk selling, safe equipment preservation. */
const assert=require('node:assert/strict'),E=require('../shared/engine');
assert.deepEqual([...E.REFINE_RATES],[100,100,100,100,100,80,60,40,30,20,10,5,3]);
assert.equal(E.REFINE_MAX,12);
let p=E.newProfile();p.gold=1000000;let it=p.bag[0],id=it.id;
const refine=(r,extra={})=>E.command(p,{type:'forge',id,...extra},r);
for(let target=1;target<=12;target++){
 const chance=E.REFINE_RATES[target],from=target-1,cost=E.forgeCost(it),before=p.gold;
 assert.equal(E.forgeChance(it),chance);
 if(chance<100){
  const result=refine(()=>chance/100,{success:true,target:12,cost:0,chance:100,gold:99999999});
  assert(result.ok);assert.equal(result.refine.success,false);assert.equal(it.enhance,from-1);
  assert.equal(p.gold,before-cost);assert.equal(result.refine.level,from-1);
  assert.equal(p.bag[0].id,id);assert(result.message.includes('精煉失敗'));assert(result.message.includes('降一級'));
  // Rebuild the lost level; now test the original target's exact success threshold.
  const recovery=refine(()=>0);assert(recovery.refine.success);assert.equal(it.enhance,from);
 }
 const balance=p.gold,result=refine(()=>chance===100?.999999999:chance/100-0.000000001);
 assert(result.ok);assert.equal(result.refine.success,true);assert.equal(it.enhance,target);
 assert.equal(p.gold,balance-cost);assert.equal(result.refine.target,target);
 assert(result.message.includes('精煉成功'));
}
let before=E.clone(p);assert(!refine(()=>0).ok);assert.deepEqual(p,before);assert.equal(E.forgeChance(it),0);assert(E.itemName(it).endsWith('+12'));assert(E.intrinsic(it).value>E.intrinsic({...it,enhance:5}).value);
const old=E.newProfile();old.bag[0].enhance=5;old.gold=0;assert(E.validProfile(old));before=E.clone(old);assert(!E.command(old,{type:'forge',id:old.bag[0].id},()=>0).ok);assert.deepEqual(old,before);
console.log('PASS +1～+12 全成功率邊界、失敗扣款降一級、不破壞、滿級/不足金額不扣款、舊裝備');
p=E.newProfile();p.gold=1000;
const make=(rarity,enhance=0)=>{const it=E.makeItem(p,E.rng(p.nextId),0,rarity,2);it.rarity=rarity;it.enhance=enhance;p.bag.push(it);return it};
const n=make(0),u=make(1),r=make(2),l=make(3),protectedItem=make(0,1);
let sale=E.bulkSale(p,0);assert.deepEqual(sale.ids,[n.id]);assert.equal(sale.value,E.sellValue(n));
assert.deepEqual(E.bulkSale(p,1).ids,[n.id,u.id]);
assert.deepEqual(E.bulkSale(p,3).ids,[n.id,u.id,r.id,l.id]);
const run=(maxRarity,ids,extra={})=>E.command(p,{type:'sellBulk',maxRarity,ids,...extra});
for(const bad of [[0,[p.bag[0].id]],[0,[protectedItem.id]],[0,[n.id,n.id]],[0,[n.id,u.id]],[1,[n.id]],[4,[n.id]],['0',[n.id]],[-1,[n.id]],[0,null]]){
 before=E.clone(p);assert(!run(...bad).ok);assert.deepEqual(p,before);
}
sale=E.bulkSale(p,1);let gold=p.gold;
const result=run(1,sale.ids,{value:999999,gold:99999999});assert(result.ok);assert.equal(result.sale.count,2);assert.equal(result.sale.value,sale.value);assert.equal(p.gold,gold+sale.value);assert.deepEqual(p.bag.map(x=>x.id),[p.equipped[0],p.equipped[1],r.id,l.id,protectedItem.id]);assert(!run(1,sale.ids).ok);assert.equal(p.gold,gold+sale.value);
sale=E.bulkSale(p,3);assert(run(3,sale.ids).ok);assert(p.bag.includes(protectedItem));assert.equal(p.bag.length,3);assert.equal(E.bulkSale(p,3).count,0);
console.log('PASS 一鍵出售品質上限、件數與回收價、保護已裝備及精煉、拒絕偽造/重複/過時清單');
