const E=require('../shared/engine');
function simulate(p,stage,hero,seed,{contract=0,dash=false,tier=0}={}){let s=E.newRun(p,stage,hero,seed,'normal',tier),log=[],pref=[0,1,2,7,3,9,8,5,4,6];while(s.phase!=='end'){
 if(s.phase==='upgrade'){let k=s.choices.map(x=>pref.indexOf(x));let i=s.choiceKind==='contract'?contract:s.choiceKind==='merchant'?s.choices.findIndex(id=>{let c=E.choiceCard(s,id);return !c.disabled&&!c.refresh}):k.indexOf(Math.min(...k));if(i<0)i=s.choices.length-1;E.choose(s,i);log.push([i,0]);continue}
 let q=s.p,a=s.t*.72, x=Math.cos(a),y=Math.sin(a),near=Infinity,closest=null,loot=null,ld=Infinity;for(let e of s.m){let d=Math.hypot(e.x-q.x,e.y-q.y);if(d<near){near=d;closest=e}}
 for(let e of s.xp){let d=Math.hypot(e.x-q.x,e.y-q.y);if(d<ld&&d>8){ld=d;loot=e}}
 if(hero===4){if(near<25&&closest){x=q.x-closest.x;y=q.y-closest.y}else if(loot&&ld<150){x=loot.x-q.x;y=loot.y-q.y}else{x=0;y=0}}
 else if(near<40&&closest){x=q.x-closest.x;y=q.y-closest.y}else if(loot&&ld<170){x=loot.x-q.x;y=loot.y-q.y}else if(s.boss&&!s.bossKilled){let dx=s.boss.x-q.x,dy=s.boss.y-q.y,d=Math.hypot(dx,dy);if(d>100){x=dx/d;y=dy/d}else{x=-dy/d;y=dx/d}}else{x=0;y=0}
 let d=E.dirFor(x,y);if(dash&&s.p.dashCD<=E.DT&&(near<55||s.ticks%150===0))d+=E.DASH_FLAG;E.step(s,d);let last=log.at(-1);if(last&&last[0]===d&&last[1]>0&&last[1]<900)last[1]++;else log.push([d,1]);
 }return {s,log}}
module.exports={simulate}
