'use strict';
const assert=require('node:assert/strict'),E=require('../shared/engine');
const base=E.newProfile(),fresh=(stage=0,mode='normal')=>{let s=E.newRun({...E.clone(base),unlocked:5},stage,0,813,mode);s.contract='watch';return s};
function pick(s,id){s.phase='upgrade';s.choiceKind='level';s.choices=[id];assert(E.choose(s,0))}
const monster=(x=20,y=0)=>({id:9999,x,y,kind:'slime',hp:5000,max:5000,r:8,speed:0,shot:999,flash:0});
for(let i=0;i<E.arts.length;i++){
 const s=fresh(),a=E.arts[i],id=E.upgrades.length+i;
 for(let j=0;j<3;j++)pick(s,id);
 assert.equal(s.p.arts[a.id].rank,3);assert(!s.p.arts[a.id].evolved);
 pick(s,E.upgrades.findIndex(u=>u.name===a.passive));
 assert(s.p.arts[a.id].evolved);assert.equal(s.evolutions,1);
 s.p.hp-=30;s.m.push(monster());s.p.arts[a.id].cd=0;s.cd=99;E.step(s,0);
 assert(s.damage[a.evo]>0,a.name+' damages targets');
 if(a.id==='light')assert(s.p.hp> s.p.max-30);
 if(a.id==='frost')assert(s.m.find(e=>e.id===9999).frost>0);
 console.log('PASS 星術與超武',a.name,'→',a.evo);
}
const combo=fresh();for(let a of ['fire','frost'])pick(combo,E.upgrades.length+E.arts.findIndex(x=>x.id===a));
combo.m.push(monster());combo.cd=99;combo.p.arts.fire.cd=combo.p.arts.frost.cd=0;E.step(combo,0);assert(combo.reactions>0);assert(combo.damage['元素共鳴']>0);
const s=fresh();s.events.push({type:'chest',x:0,y:0,expires:99,quality:2,progress:0});E.step(s,0);assert.equal(s.chests,1);assert.equal(s.lootQuality[0],2);
while(s.phase==='upgrade')assert(E.choose(s,0));s.events.push({type:'shrine',x:0,y:0,expires:99,progress:0,started:false});
for(let i=0;i<155;i++){if(s.phase==='upgrade')E.choose(s,0);s.p.hp=s.p.max;E.step(s,0)}
assert.equal(s.shrines,1);assert.equal(s.chests,2);
while(s.phase==='upgrade')assert(E.choose(s,0));s.events.push({type:'merchant',x:0,y:0,expires:99,progress:0});E.step(s,0);assert.equal(s.choiceKind,'merchant');s.p.shards=1;assert(E.choiceCard(s,s.choices[0]).disabled);assert.equal(E.choose(s,0),false);s.p.shards=20;assert(E.choose(s,3));assert.equal(s.p.shards,16);assert.equal(s.choiceKind,'merchant');const cost=E.choiceCard(s,s.choices[0]).cost;assert(E.choose(s,0));assert.equal(s.p.shards,16-cost);
while(s.phase==='upgrade')assert(E.choose(s,0));s.p.hp=0;E.step(s,0);let p=E.newProfile(),r=E.settle(p,s,E.rng(1));assert(r.loot.filter(i=>i.rarity>=2).length>=2);assert.equal(r.chests,2);
console.log('PASS 元素共鳴、寶箱、神壇、商人交易/餘額檢查、裝備結算');
for(let stage=0;stage<6;stage++){let s=fresh(stage);s.ticks=14*30-1;E.step(s,0);assert(s.zones.some(z=>z.type===E.mapEvents[stage].type));}
const boss=fresh();boss.ticks=65*30-1;E.step(boss,0);assert(boss.boss);boss.boss.hp=boss.boss.max*.4;E.step(boss,0);assert(boss.boss.enraged);
const old=E.newProfile();delete old.talents;assert(E.validProfile(old));const before=E.statsFor(old).damage;assert(E.command(old,{type:'talent',id:'power'}).ok);assert(E.statsFor(old).damage>before);assert.equal(old.gold,30);assert(!E.command(old,{type:'talent',id:'power'}).ok);assert(!E.command(old,{type:'talent',id:'unknown'}).ok);
assert.throws(()=>E.newRun(base,0,0,1,'endless'));assert.throws(()=>E.newRun(base,0,0,1,'hack'));let trial=fresh(5,'endless');trial.ticks=65*30-1;E.step(trial,0);assert(trial.boss);trial.boss.hp=0;trial.bosses=1;trial.ticks=Math.ceil(trial.nextBossAt*30)-1;E.step(trial,0);assert(trial.boss.hp>0);trial.ticks=E.ENDLESS_LIMIT*30-1;E.step(trial,0);assert(trial.win);assert(!E.settle(p,trial,E.rng(1)).first);assert.equal(p.endlessBest,600);
console.log('PASS 六種地形、首領第二階段、舊存檔天賦、無盡試煉解鎖、連續首領與結算');
// Drive a complete normal run through actual events with only recorded legal inputs/choices.
function guided(profile,stage,seed,mode='normal'){
 const s=E.newRun(profile,stage,0,seed,mode),log=[];let merchants=0;for(let n=0;s.phase!=='end'&&n<30000;n++){
  if(s.phase==='upgrade'){
   let i;
   if(s.choiceKind==='contract'){i=0}
   else if(s.choiceKind==='merchant'){merchants++;i=s.choices.findIndex(id=>!E.choiceCard(s,id).disabled&&!E.choiceCard(s,id).refresh);if(i<0)i=s.choices.length-1}
   else {let scores=s.choices.map(id=>{if(id>=E.upgrades.length){let a=E.arts[id-E.upgrades.length];return (s.p.arts[a.id]?.rank||0)*6+8}let u=E.upgrades[id];if(E.arts.some(a=>s.p.arts[a.id]?.rank===3&&!s.p.arts[a.id].evolved&&u.name===a.passive))return 100;return id===0?5:1});i=scores.indexOf(Math.max(...scores))}
   assert(E.choose(s,i));log.push([i,0]);continue;
  }
  const p=s.p,events=s.events.slice().sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)),closest=events[0];
  let tx=p.x,ty=p.y;if(closest){tx=closest.x;ty=closest.y}
  else if(s.boss&&s.boss.hp>0&&Math.hypot(s.boss.x-p.x,s.boss.y-p.y)>95){tx=s.boss.x;ty=s.boss.y}
  else{const x=s.xp.slice().sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];if(x){tx=x.x;ty=x.y}}
  let d=Math.hypot(tx-p.x,ty-p.y)<(closest?.type==='shrine'?8:5)?0:E.dirFor(tx-p.x,ty-p.y);
  E.step(s,d);const prev=log.at(-1);if(prev&&prev[0]===d&&prev[1]>0&&prev[1]<900)prev[1]++;else log.push([d,1]);
 }
 assert.equal(s.phase,'end');const other=E.replay(profile,stage,0,seed,log,mode);for(const key of ['chests','shrines','evolutions','reactions','bosses','win','ticks'])assert.equal(other[key],s[key]);assert.deepEqual(other.damage,s.damage);assert.equal(other.p.shards,s.p.shards);return {s,merchants,log};
}
const a=guided(E.newProfile(),0,1729);assert(a.s.chests>=1);assert(a.s.shrines>=1);assert(a.merchants>=1);assert(a.s.evolutions>=1);console.log('PASS 實際完整局內事件與超武的確定性重演',a.s.chests,a.s.shrines,a.merchants,a.s.evolutions,a.s.p.kills);
let strong=E.newProfile();E.developerCommand(strong,'unlock');E.developerCommand(strong,'gear',E.rng(37));for(let i=0;i<5;i++){let item=strong.bag.filter(x=>x.slot===i).sort((a,b)=>b.rarity-a.rarity)[0];E.command(strong,{type:'equip',id:item.id})}
const b=guided(strong,5,883,'endless');assert(b.s.bosses>0);assert.throws(()=>E.replay(strong,5,0,883,b.log,'invalid'));console.log('PASS 無盡試煉合法輸入重演',b.s.t,b.s.bosses,b.s.p.kills);
