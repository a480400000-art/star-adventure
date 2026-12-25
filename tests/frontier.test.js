const assert=require('node:assert/strict'),E=require('../shared/engine'),{simulate}=require('./simulation');
let p=E.newProfile(),s=E.newRun(p,0,0,720);
assert(E.step(s,E.DASH_FLAG+1));assert.equal(s.dashes,1);assert(s.p.inv>=.33);assert(s.p.x>p.equipped.length);assert(s.m.length>=5);
assert(E.step(s,E.DASH_FLAG+1));assert.equal(s.dashes,1);assert(!E.step(s,E.MAX_INPUT+1));
while(s.phase==='play')E.step(s,0);assert.equal(s.phase,'upgrade');assert(s.t<=2.5);assert(s.choices.every(id=>id>=E.upgrades.length));assert(E.choose(s,0));assert(s.firstArtAt<=2.5);
for(let i=0;i<7;i++){assert(E.heroes[i].trait&&E.heroes[i].traitDesc)}
assert.equal(E.traitDamage(0,{x:0,y:0},{x:0,y:0},E.arts[0].id),1.15);
assert.equal(E.traitDamage(2,{x:0,y:0},{x:50,y:0},'主武器'),1.16);
assert.equal(E.traitDamage(3,{x:0,y:0},{x:100,y:0},'主武器'),1.22);
assert.equal(E.traitDamage(6,{x:0,y:0},{x:0,y:0,hp:4,max:10},'主武器'),1.3);
console.log('PASS 開局星術、閃避移動與無敵、冷卻、輸入範圍、職業特性');
for(let i=0;i<3;i++){
 const prof=E.newProfile(),{s,log}=simulate(prof,0,0,1234,{contract:i,dash:true});
 assert(s.win);assert(s.firstArtAt<=2.5);assert(s.dashes>0);assert.equal(s.contract,E.contracts[i].id);
 const played=E.replay(prof,0,0,1234,log);assert.equal(played.p.kills,s.p.kills);assert.equal(played.dashes,s.dashes);assert.equal(played.contract,s.contract);assert.equal(played.p.hp,s.p.hp);
 assert.throws(()=>E.replay(prof,0,0,1234,[[E.MAX_INPUT+1,1],...log]));
 const result=E.settle(prof,s,E.rng(42));assert.equal(result.contractReward,Math.floor((result.reward-result.masteryReward-result.contractReward)*E.contracts[i].bonus));
 assert.equal(result.mastery.length,E.masteryFor(prof,0).length);if(i>0){assert(result.mastery.some(x=>x.id==='risk'));assert(result.loot.some(x=>x.rarity>=2));}
 const again=E.settle(prof,s,E.rng(42));assert.equal(again.masteryReward,0);
 const failed=E.newProfile();s.win=false;const loss=E.settle(failed,s,E.rng(42));assert.equal(loss.contractReward,0);assert.equal(loss.masteryReward,0);
 console.log('PASS '+E.contracts[i].name+'：'+s.p.kills+' 擊殺，閃避 '+s.dashes+' 次，星章 '+result.mastery.length+' 枚，契約獎勵 '+result.contractReward+'，重演結果一致');
}
