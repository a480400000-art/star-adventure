const assert=require('node:assert/strict'),E=require('../shared/engine'),{simulate}=require('./simulation');
for(let hero=0;hero<7;hero++){
 let p=E.newProfile(),{s,log}=simulate(p,0,hero,1234+hero),verified=E.replay(p,0,hero,1234+hero,log);
 assert(s.win,E.heroes[hero].name);assert.equal(verified.p.kills,s.p.kills);assert.equal(verified.t,s.t);assert.equal(verified.p.hp,s.p.hp);console.log('PASS 職業',E.heroes[hero].job,Math.floor(s.t),s.p.kills)
}
let p=E.newProfile();assert.throws(()=>E.newRun(p,1,0,1));for(let i=0;i<E.stages.length;i++){
 const {s,log}=simulate(p,i,2,1134+i);assert(s.win,'stage '+i);assert(E.replay(p,i,2,1134+i,log).win);const result=E.settle(p,s,E.rng(51+i));assert(result.first);assert(result.loot[0].rarity>=2);assert.equal(p.unlocked,Math.min(5,i+1));assert(p.cleared.includes(i));for(let slot=0;slot<5;slot++){let it=p.bag.filter(x=>x.slot===slot).sort((a,b)=>b.rarity-a.rarity||b.level-a.level)[0];if(it)assert(E.command(p,{type:'equip',id:it.id}).ok)}
 console.log('PASS 關卡',E.stages[i].name,'首通、解鎖、裝備獎勵',s.p.kills)
}
let a=E.newProfile(),gear=a.bag[0];assert(!E.command(a,{type:'sell',id:gear.id}).ok);assert(E.command(a,{type:'forge',id:gear.id}).ok);assert.equal(gear.enhance,1);assert(E.command(a,{type:'reroll',id:gear.id},E.rng(1)).ok);let g=a.gold;assert(!E.command(a,{type:'buy',quality:1}).ok);assert.equal(a.gold,g);assert(E.command(a,{type:'unequip',id:gear.id}).ok);assert(E.command(a,{type:'sell',id:gear.id}).ok);assert.throws(()=>E.replay(a,0,0,1,[[99,1]]));assert.throws(()=>E.replay(a,0,0,1,[[0,1]]));assert.throws(()=>E.replay(a,0,0,1,[[0,0]]));assert.throws(()=>E.replay(a,0,0,1,[[0,999999]]));console.log('PASS 裝備強化、重鑄、出售、星幣限制、不合法重演拒絕');
