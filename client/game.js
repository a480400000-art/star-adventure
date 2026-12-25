/* 星野冒險 V0.9.0｜© 2026 風風，保留所有權利。
 * 客戶端只負責介面、輸入與畫面；線上模式的金幣、裝備及通關由伺服器重演結算。
 * GitHub Pages 沒有 Node.js 後端，因此預設為本機單人版；不能拿本機存檔參加伺服器驗證。 */
'use strict';
const E=StarEngine,$=id=>document.getElementById(id),c=$('c'),g=c.getContext('2d');
const PLAYER_KEY='star_v06_profile',DEV_KEY='star_v061_developer_profile';
let profile=E.newProfile(),tab='guild',online=false,role='',username='',loggedIn=false,demoAvailable=false,busy=false,run=null,runToken='',log=[],townMessage='',settlement=null,paused=false,settling=false,selectedStage=0,selectedMode='normal',saveOK=true,recoverRun='';
let saleMax=0,forgeFeedback=null,tierFilter=0,selectedTier=0,marketPane='browse',marketData=null,marketSlot=-1,marketRarity=-1,marketSort='price',marketMinLevel=1,marketMaxPrice=E.MARKET_PRICE_MAX;
const marketSandbox=()=>!online||role==='developer';
const marketOwner=()=>marketSandbox()?role:username;

let quality='auto';try{const q=localStorage.getItem('star_graphics_quality');if(['low','medium','high'].includes(q))quality=q}catch{}
let dashQueued=false,drawAt=0;
let W=320,H=240,keys={},pointer=null,joy={x:0,y:0,dx:0,dy:0},last=performance.now(),acc=0,clock=0,hudAt=0;
const escapeHTML=s=>String(s).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
function save(){if(online||!loggedIn)return;try{localStorage.setItem(role==='developer'?DEV_KEY:PLAYER_KEY,JSON.stringify(profile))}catch{saveOK=false}}
async function api(path,data){const opt={method:data===undefined?'GET':'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'}};if(data!==undefined)opt.body=JSON.stringify(data);const res=await fetch('/api/'+path,opt);const out=await res.json();if(!res.ok)throw Error(out.error||'伺服器無法完成操作');return out}
function enter(session){saleMax=0;forgeFeedback=null;tierFilter=0;selectedTier=0;marketPane='browse';marketData=null;marketSlot=marketRarity=-1;marketMinLevel=1;marketMaxPrice=E.MARKET_PRICE_MAX;marketSort='price';profile=session.profile;role=session.role;username=session.username;recoverRun=session.activeRun||'';loggedIn=true;tab='guild';show('menu');renderTown('歡迎回來，'+username+'。')}
function demoLogin(which){if(!demoAvailable||online||loggedIn||!['player','developer'].includes(which))return;let p=E.newProfile();saveOK=true;try{const old=JSON.parse(localStorage.getItem(which==='developer'?DEV_KEY:PLAYER_KEY));if(E.validProfile(old))p=old;if(which==='player')p.best=Math.max(p.best,Number(localStorage.getItem('star_best_v03'))||0)}catch{}enter({profile:p,role:which,username:which==='developer'?'開發者 Demo':'一般玩家 Demo'});save()}
function loginScreen(message=''){loggedIn=false;role='';username='';run=null;recoverRun='';release();$('hud').style.display='none';$('tip').style.display='none';$('toast').textContent='';show('login');$('loginNote').textContent=message}
async function connect(){if(busy)return;loginScreen();$('demoAccounts').hidden=true;$('loginForm').hidden=true;$('retryConnection').hidden=true;
 if(location.hostname.endsWith('.github.io')||location.protocol==='file:'){demoAvailable=true;online=false;$('loginTitle').textContent='選擇測試帳號';$('loginDescription').textContent='無需密碼的本機試玩，隨時切換兩種權限。';$('demoAccounts').hidden=false;return}
 busy=true;try{const flag=await api('status');if(!flag.authoritative||!flag.accounts||flag.version!==E.VERSION)throw Error('伺服器版本不相容');online=true;demoAvailable=false;$('loginTitle').textContent='登入冒險者帳號';$('loginDescription').textContent='伺服器帳號與雲端存檔。開發者需由管理者建立。';$('loginForm').hidden=false;try{const r=await api('session',{});enter(r)}catch{}}catch{online=false;demoAvailable=false;$('loginDescription').textContent='無法連線到帳號伺服器。';$('retryConnection').hidden=false}finally{busy=false}
}
$('demoPlayer').addEventListener('click',()=>demoLogin('player'));$('demoDeveloper').addEventListener('click',()=>demoLogin('developer'));$('retryConnection').addEventListener('click',connect);
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();if(!online||busy)return;busy=true;$('loginNote').textContent='驗證中…';try{const mode=e.submitter?.dataset.mode==='register'?'register':'login',r=await api(mode,{username:$('username').value,password:$('password').value});$('password').value='';enter(r)}catch(e){$('loginNote').textContent=e.message}finally{busy=false}});
$('logoutBtn').addEventListener('click',async()=>{if(busy||run)return;busy=true;try{if(online)await api('logout',{});else save();loginScreen('已登出。')}catch(e){renderTown(e.message)}finally{busy=false}});
async function devCommand(op){if(!loggedIn||role!=='developer'||busy||run)return;busy=true;try{let r;if(online){r=await api('dev',{op});profile=r.profile}else{r=E.developerCommand(profile,op);if(r.ok)save()}renderTown(r.message)}catch(e){renderTown(e.message)}finally{busy=false}}
const oldAtlas=new Image(),newAtlas=new Image(),groundAtlas=new Image(),propAtlas=new Image(),eventAtlas=new Image();oldAtlas.src='../assets/battle-atlas.webp?v=051';newAtlas.src='../assets/hero-expansion.webp?v=060';groundAtlas.src='../assets/stage-ground.webp?v=062';propAtlas.src='../assets/stage-props.webp?v=062';eventAtlas.src='../assets/event-atlas.webp?v=070';const ready=(a,n)=>a.complete&&a.naturalWidth===n;
function sprite(i){let isNew=i>=3,j=isNew?i-3:i,n=isNew?2:3;return '<span aria-hidden="true" class="sprite '+(isNew?'new':'')+'" style="--sprite-pos:'+((j%n)*100/(n-1))+'% '+(Math.floor(j/n)*100/(n-1))+'%"></span>'}
function head(title,desc,extra=''){return '<div class="page-heading"><div><h2>'+title+'</h2><p>'+desc+'</p></div>'+extra+'</div>'}
function action(type,id,label,disabled=false,primary=false){return '<button class="'+(primary?'primary':'secondary')+'" data-act="'+type+'" data-id="'+escapeHTML(id)+'" '+(disabled?'disabled':'')+'>'+label+'</button>'}
function fmtAff(a){let f=E.affixes[a.key];return f.name+' +'+a.value+f.unit}
function itemCard(it,mode='bag'){let r=E.rarity[it.rarity],equipped=(mode==='bag'||mode==='forge')&&profile.equipped.includes(it.id),buttons='';
 if(mode==='bag')buttons=action(equipped?'unequip':'equip',it.id,equipped?'卸下':'裝備',false,!equipped)+action('sell',it.id,'出售 '+E.sellValue(it),equipped);
 let refineInfo='';const worn=E.equippedItems(profile)[it.slot],delta=E.gearScore(it)-E.gearScore(worn),comparison=mode==='bag'&&!equipped?'<div class="gear-compare '+(delta>0?'better':delta<0?'worse':'')+'">裝評 '+(delta>0?'+':'')+delta+'（比目前穿戴）</div>':'';
 if(mode==='forge'){
  const max=it.enhance>=E.REFINE_MAX,chance=E.forgeChance(it),cost=E.forgeCost(it);
  buttons=action('forge',it.id,max?'已達 +'+E.REFINE_MAX:'精煉 +'+(it.enhance+1)+' · ◆ '+cost,max||profile.gold<cost,true)+action('reroll',it.id,'重鑄 '+E.rerollCost(it),profile.gold<E.rerollCost(it));
  refineInfo='<div class="refine-status '+(max?'safe':chance===100?'safe':'risk')+'">'+(max?'★ 精煉已滿級 +'+E.REFINE_MAX:'<span>下一級 +'+(it.enhance+1)+'</span><strong>'+chance+'% 成功率</strong>'+(chance===100?'<small>安全精煉</small>':'<small>失敗 → +'+Math.max(0,it.enhance-1)+'</small>'))+'</div>';
  if(forgeFeedback?.id===it.id)refineInfo+='<p class="refine-feedback '+(forgeFeedback.success?'safe':'risk')+'" role="status">'+escapeHTML(forgeFeedback.message)+'</p>';
 }
 return '<article class="item" style="--rarity:'+r.color+'"><div class="item-head"><div><strong>'+E.itemName(it)+'</strong><small>'+E.slots[it.slot]+' · Lv.'+it.level+' · 裝評 '+E.gearScore(it)+(equipped?' · 已裝備':'')+'</small></div><span class="rarity">'+r.name+'</span></div><ul><li>'+fmtAff(E.intrinsic(it))+'（基礎）</li>'+it.affixes.map(a=>'<li>✦ '+fmtAff(a)+'</li>').join('')+'</ul>'+comparison+refineInfo+(buttons?'<div class="actions">'+buttons+'</div>':'')+'</article>'
}
function saleToolbar(message){
 const sale=E.bulkSale(profile,saleMax);
 const choices=E.rarity.map((r,i)=>'<button class="sale-quality '+(saleMax===i?'selected':'')+'" style="--quality:'+r.color+'" data-act="saleFilter" data-id="'+i+'" aria-pressed="'+(saleMax===i)+'">'+(i===0?'普通':r.name+'以下')+'</button>').join('');
 return '<section class="sale-panel"><div class="sale-top"><div><h3>一鍵出售</h3><p>僅出售未裝備、未精煉的裝備。</p></div><small>已精煉與穿戴中自動保護</small></div><div class="sale-filters" aria-label="出售品質上限">'+choices+'</div><div class="sale-bottom"><div class="sale-preview"><strong>'+sale.count+' 件</strong><span>預計獲得 ◆ '+sale.value.toLocaleString()+' 星幣</span></div>'+action('sellBulk',saleMax,'一鍵出售 '+sale.count+' 件',!sale.count,true)+'</div>'+(saleMax>=2?'<p class="sale-warning">包含'+E.rarity[saleMax].name+'裝備，出售前需要確認。</p>':'')+(message?'<p class="sale-message" role="status">'+escapeHTML(message)+'</p>':'')+'</section>';
}
function refineGuide(){
 return '<section class="refine-guide"><div class="refine-guide-head"><div><h3>精煉成功率</h3><p>+1～+4 安全精煉；+5 起失敗扣除星幣，裝備降一級、不破壞（+4 衝 +5 失敗降至 +3）。</p></div><span class="safe-label">上限 +'+E.REFINE_MAX+'</span></div><div class="rate-grid">'+E.REFINE_RATES.slice(1).map((rate,i)=>'<div class="'+(rate===100?'rate-safe':'rate-risk')+'"><small>+'+(i+1)+'</small><strong>'+rate+'%</strong></div>').join('')+'</div></section>';
}
function masteryBadge(stage){
 const earned=E.masteryFor(profile,stage);return '<div class="mastery-row"><span>星章 '+earned.length+'/3</span><div>'+E.masteryGoals.map(g=>'<span class="mastery-pip '+(earned.some(v=>v.id===g.id)?'earned':'')+'" title="'+g.name+'：'+g.desc+'">'+(earned.some(v=>v.id===g.id)?'✦':'◇')+'</span>').join('')+'</div></div>';
}
function masteryGuide(){return '<div class="guild-guide"><div><strong>星契挑戰</strong><p>開局選星術，25 秒後選擇守望、百獸或蝕月星契；高風險通關有額外裝備與星幣。</p><p>使用空白鍵或手機「星閃」按鈕，短暫無敵閃避。</p></div><div><strong>關卡星章</strong><p>通關時達成各項目標，首次獲得額外星幣。</p><div class="mastery-goals">'+E.masteryGoals.map(g=>'<span title="'+g.desc+'">◇ '+g.name+'：'+g.desc+'</span>').join('')+'</div></div></div>'}
function tierControls(){const selected=E.tiers[tierFilter];return '<section class="tier-panel"><div class="tier-head"><div><h3>副本難度</h3><p>各地圖通關後依序解鎖更高難度；裝評為參考值，不限制入場。</p></div><div class="score-chip"><small>裝備評分</small><strong>'+E.equipmentScore(profile)+'</strong></div></div><div class="tier-tabs" role="group" aria-label="副本難度">'+E.tiers.map(t=>'<button data-act="tier" data-id="'+t.id+'" class="'+(t.id===tierFilter?'active':'')+'" style="--tier:'+t.color+'" aria-pressed="'+(t.id===tierFilter)+'">'+t.name+'<small>'+E.itemLevel(0,t.id)+'–'+E.itemLevel(5,t.id)+' 級裝備</small></button>').join('')+'</div><div class="tier-mods" style="--tier:'+selected.color+'"><b>'+selected.name+'</b><span>怪物生命 ×'+selected.hp+'</span><span>首領生命 ×'+selected.boss+'</span><span>怪物傷害 ×'+selected.damage+'</span><span>星幣 ×'+selected.gold+'</span></div></section>'}
function stageProgress(i,tier){if(tier===0)return masteryBadge(i);let clear=E.tierClear(profile,i,tier),req=E.tiers[tier-1].name;return '<div class="mastery-row"><span>'+(clear?'✓ '+E.tiers[tier].name+'已通關':'解鎖條件：'+req+'通關')+'</span></div>'}
function marketOption(value,label,current){return '<option value="'+value+'" '+(String(value)===String(current)?'selected':'')+'>'+label+'</option>'}
function marketLocalView(){return E.marketView(E.demoMarket(profile,role),role)}
async function refreshMarket(){if(!loggedIn||busy||run)return;busy=true;try{if(online){const r=await api('market',{type:'view'});profile=r.profile;marketData=r.market}else{marketData=marketLocalView();save()}if(tab==='market')renderTown()}catch(e){if(tab==='market')renderTown(e.message)}finally{busy=false}}
async function trade(cmd){if(!loggedIn||busy||run||recoverRun)return;busy=true;try{let r;if(online){r=await api('market',cmd);profile=r.profile;marketData=r.market}else{r=E.demoTrade(profile,role,cmd);marketData=marketLocalView();if(r.ok)save()}renderTown(r.message)}catch(e){renderTown(e.message)}finally{busy=false}}
function marketCard(l){const disabled=!!recoverRun;return '<div class="market-listing">'+itemCard(l.item,'market')+'<div class="market-order"><div><small>'+escapeHTML(l.own?'我的上架':l.seller)+'</small><strong>◆ '+l.price.toLocaleString()+'</strong></div><div class="market-order-actions">'+(l.own?action('cancelListing',l.id,'取回',disabled)+(marketSandbox()?action('simulateListing',l.id,'模擬成交',disabled):''):action('buyListing',l.id,'購買',disabled||profile.gold<l.price||profile.bag.length>=E.BAG_MAX,true))+'</div></div></div>'}
function marketPage(message){const m=marketData||(!online?marketLocalView():{listings:[],history:[]}),mine=m.listings.filter(l=>l.own);
 let out=head('星野拍賣場',marketSandbox()?'NPC 模擬交易｜本機／開發者測試，不會與真實玩家交易。':'玩家自由定價交易；成交扣除 5% 星幣手續費，收益直接入帳。','<span class="tag">'+(marketSandbox()?'模擬市場':'玩家市場')+'</span>');
 out+='<div class="market-tabs">'+[['browse','市場瀏覽'],['list','我要上架'],['mine','我的商品 ('+mine.length+')']].map(([id,label])=>'<button data-act="marketPane" data-id="'+id+'" class="'+(marketPane===id?'active':'')+'">'+label+'</button>').join('')+action('marketRefresh','','重新整理')+'</div>';
 if(recoverRun)out+='<p class="sale-warning">尚有未結算冒險，請回公會放棄舊冒險後再交易。</p>';
 if(message)out+='<p class="sale-message" role="status">'+escapeHTML(message)+'</p>';
 if(marketPane==='browse'){
  let entries=m.listings.filter(l=>(marketSlot<0||l.item.slot===marketSlot)&&(marketRarity<0||l.item.rarity>=marketRarity)&&l.item.level>=marketMinLevel&&l.price<=marketMaxPrice);
  entries.sort((a,b)=>marketSort==='level'?b.item.level-a.item.level||a.price-b.price:marketSort==='score'?E.gearScore(b.item)-E.gearScore(a.item)||a.price-b.price:a.price-b.price);
  out+='<div class="market-filters"><label>部位<select id="marketSlot">'+marketOption(-1,'所有部位',marketSlot)+E.slots.map((v,i)=>marketOption(i,v,marketSlot)).join('')+'</select></label><label>品質<select id="marketRarity">'+marketOption(-1,'所有品質',marketRarity)+E.rarity.map((v,i)=>marketOption(i,v.name+'以上',marketRarity)).join('')+'</select></label><label>最低等級<select id="marketMinLevel">'+[1,7,13,19,24].map(v=>marketOption(v,'Lv.'+v,marketMinLevel)).join('')+'</select></label><label>最高售價<select id="marketMaxPrice">'+[100,500,1000,5000,10000,E.MARKET_PRICE_MAX].map(v=>marketOption(v,v===E.MARKET_PRICE_MAX?'不限':v.toLocaleString(),marketMaxPrice)).join('')+'</select></label><label>排序<select id="marketSort">'+marketOption('price','價格：低到高',marketSort)+marketOption('level','裝等：高到低',marketSort)+marketOption('score','裝評：高到低',marketSort)+'</select></label>'+action('marketFilter','','篩選')+'</div><p class="desc">符合條件 '+entries.length+' 件商品'+(entries.length>80?' · 顯示前 80 件':'')+'</p><div class="item-list">'+(entries.length?entries.slice(0,80).map(marketCard).join(''):'<p class="empty">目前沒有符合條件的商品。</p>')+'</div>';
 }
 if(marketPane==='list'){
  let items=profile.bag.filter(it=>!profile.equipped.includes(it.id));
  out+='<section class="market-explain"><h3>上架裝備</h3><p>上架後裝備暫存於拍賣場；買家付款後裝備轉移、賣家收到 95%（手續費無條件進位）。未售出可取消。最多 '+E.MARKET_LIMIT+' 件。</p></section><div class="item-list">'+(items.length?items.map(it=>'<div class="market-listing">'+itemCard(it,'market')+'<div class="market-price"><label for="price-'+escapeHTML(it.id)+'">售價（星幣）</label><div><input type="number" inputmode="numeric" min="10" max="'+E.MARKET_PRICE_MAX+'" step="1" id="price-'+escapeHTML(it.id)+'" value="'+E.marketSuggested(it)+'">'+action('listItem',it.id,'上架',!!recoverRun||mine.length>=E.MARKET_LIMIT,true)+'</div><small>參考售價 '+E.marketSuggested(it)+' · 成交扣 5%</small></div></div>').join(''):'<p class="empty">沒有未裝備的道具，請先刷裝或卸下裝備。</p>')+'</div>';
 }
 if(marketPane==='mine'){out+='<div class="item-list">'+(mine.length?mine.map(marketCard).join(''):'<p class="empty">沒有待售商品。</p>')+'</div><h3 class="section-heading">最近交易紀錄</h3><div class="trade-history">'+(m.history.length?m.history.map(h=>'<div><span><b>'+escapeHTML(h.item)+'</b><small>Lv.'+h.level+' · '+(h.seller===marketOwner()?'售出':'購買')+'</small></span><strong>'+(h.seller===marketOwner()?'+ '+h.proceeds:'− '+h.price)+' ◆</strong></div>').join(''):'<p class="empty">尚無交易紀錄。</p>')+'</div>'}
 return out;
}
function renderTown(message=''){if(!loggedIn)return;townMessage=message;$('devNav').hidden=role!=='developer';$('accountIdentity').textContent=(role==='developer'?'開發者':'一般玩家')+' · '+username;$('accountIdentity').classList.toggle('developer-role',role==='developer');$('gold').textContent=profile.gold.toLocaleString();$('chapterCount').textContent='關卡 '+profile.cleared.length+'/'+E.stages.length;$('best').textContent='最佳擊殺 '+profile.best;$('saveMode').textContent=online?'伺服器驗證模式 · 自動存檔':saveOK?'單人測試版 · 本機自動存檔':'本機儲存失敗，重新整理可能遺失進度';const h=E.heroes[profile.selected],s=E.statsFor(profile);$('activeHero').innerHTML=sprite(profile.selected)+'<div><strong>'+h.name+' · '+h.job+'</strong><small>生命 '+s.hp+' · 傷害 '+Math.round(s.damage)+'</small></div>';
 if(tab==='developer'&&role!=='developer')tab='guild';
 for(const b of document.querySelectorAll('#townNav button')){b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false')}
 let content='';
 if(tab==='guild'){content=head('冒險公會','刷怪拾取裝備、擊敗首領，逐步挑戰更高裝等的副本。','<span class="tag">'+(online?'伺服器驗證':'單人冒險')+'</span>')+tierControls()+masteryGuide()+(recoverRun?'<p class="desc">有一場尚未結算的冒險。 '+action('recover','','放棄舊冒險')+'</p>':'')+'<div class="stage-grid">'+E.stages.map((st,i)=>{let locked=!E.tierUnlocked(profile,i,tierFilter),clear=E.tierClear(profile,i,tierFilter);return '<article class="stage '+(locked?'locked':'')+'"><div class="stage-art" style="--sc:'+st.palette[0]+';--tint:'+st.tint+';--stageTile:'+(i%3*50)+'% '+(Math.floor(i/3)*100)+'%"><strong>'+String(i+1).padStart(2,'0')+' · '+st.name+'</strong></div><div class="stage-body"><div class="stage-meta"><span>'+Math.floor(st.duration/60)+':'+String(st.duration%60).padStart(2,'0')+'</span><span>首領：'+st.boss+'</span></div><p>'+st.desc+'</p><p class="stage-feature">'+E.mapEvents[i].name+'</p><p class="'+(clear?'cleared':'')+'">'+(clear?'✓ 已通關':locked?(tierFilter?'需完成前一難度':'需完成上一關'):'首通獎勵：稀有以上裝備')+'</p><div class="stage-loot"><strong>掉落 Lv.'+E.itemLevel(i,tierFilter)+'</strong><span>參考裝評 '+E.recommendedScore(i,tierFilter)+'</span></div>'+stageProgress(i,tierFilter)+action('start',i,locked?'尚未解鎖':clear?'再次挑戰':'前往冒險',locked||!!recoverRun,true)+'</div></article>'}).join('')+'</div>'}
 if(tab==='guild'){content+='<article class="endless-card"><div><h3>✦ 無盡試煉</h3><p>解鎖月蝕神殿後開放，難度隨時間提升，每 65 秒迎接首領。測試上限 10 分鐘。</p><small>最佳生存 '+(profile.endlessBest||0)+' 秒</small></div>'+action('endless',5,profile.unlocked>=5?'進入試煉':'尚未解鎖',profile.unlocked<5||!!recoverRun,true)+'</article>'}
 if(tab==='heroes'){content=head('職業殿堂','七個職業免費開放，所有職業共用裝備背包。')+'<div class="hero-grid">'+E.heroes.map((h,i)=>'<button class="hero-card '+(i===profile.selected?'selected':'')+'" data-act="hero" data-id="'+i+'" aria-pressed="'+(i===profile.selected)+'">'+sprite(i)+'<div class="hero-copy"><strong>'+h.name+'</strong><small>'+h.job+(i===profile.selected?' · 使用中':'')+'</small><p>'+h.desc+'</p><div class="hero-trait"><b>'+h.trait+'</b><small>'+h.traitDesc+'</small></div><div class="hero-stats">生命 '+h.hp+'　攻擊 '+h.damage+'　速度 '+h.speed+'</div></div></button>').join('')+'</div>'}
 if(tab==='bag'){let equipped=E.equippedItems(profile);content=head('裝備背包','裝備的基礎屬性與隨機詞條會直接影響下一次戰鬥。目前裝評 '+E.equipmentScore(profile)+'。','<span class="tag">'+profile.bag.length+'/'+E.BAG_MAX+'</span>')+'<div class="summary"><div><small>最大生命</small><strong>'+s.hp+'</strong></div><div><small>攻擊傷害</small><strong>'+Math.round(s.damage)+'</strong></div><div><small>每秒攻擊</small><strong>'+ (1/s.rate).toFixed(2)+'</strong></div><div><small>暴擊率 / 減傷</small><strong>'+Math.round(s.crit*100)+'% / '+Math.round(s.armor*100)+'%</strong></div></div><div class="slots">'+E.slots.map((name,i)=>'<div class="slot"><small>'+name+'</small><strong style="color:'+(equipped[i]?E.rarity[equipped[i].rarity].color:'#a9b4d1')+'">'+(equipped[i]?E.itemName(equipped[i]):'未裝備')+'</strong></div>').join('')+'</div>'+saleToolbar(message)+'<h3 class="section-heading">持有裝備</h3><div class="item-list">'+(profile.bag.length?profile.bag.slice().sort((a,b)=>Number(profile.equipped.includes(b.id))-Number(profile.equipped.includes(a.id))||E.gearScore(b)-E.gearScore(a)).map(i=>itemCard(i)).join(''):'<p class="empty">背包沒有裝備，去冒險或商店獲取。</p>')+'</div>'}
 if(tab==='market'){content=marketPage(message)}
 if(tab==='forge'){content=head('鐵匠鋪','精煉提升裝備基礎屬性；重鑄隨機更換全部詞條，品質不變。')+refineGuide()+'<div class="item-list">'+(profile.bag.length?profile.bag.map(i=>itemCard(i,'forge')).join(''):'<p class="empty">目前沒有可強化的裝備。</p>')+'</div>'}
 if(tab==='shop'){content=head('星幣商店','使用遊戲內星幣購買隨機裝備，沒有真實金錢交易。')+'<div class="shop-grid"><article class="shop-box"><h3>冒險補給箱</h3><p>隨機一件裝備，可能獲得普通至傳說品質。</p>'+action('buy',0,'◆ 70 星幣',profile.gold<70||profile.bag.length>=E.BAG_MAX,true)+'</article><article class="shop-box"><h3>星輝寶箱</h3><p>隨機一件精良以上裝備，裝備等級依解鎖關卡決定。</p>'+action('buy',1,'◆ 180 星幣',profile.gold<180||profile.bag.length>=E.BAG_MAX,true)+'</article></div>'}
 if(tab==='talents'){content=head('星圖天賦','使用遊戲內星幣永久強化七個職業；每項最高五級。')+'<div class="talent-grid">'+E.talents.map(t=>{let lv=profile.talents?.[t.id]||0;return '<article class="talent-card"><span class="talent-symbol">'+t.icon+'</span><h3>'+t.name+'</h3><p>'+t.desc+'</p><div class="rank-pips">'+Array.from({length:t.max},(_,i)=>'<i class="'+(i<lv?'filled':'')+'"></i>').join('')+'</div><p>Lv. '+lv+' / '+t.max+'</p>'+action('talent',t.id,lv>=t.max?'已滿級':'強化 ◆ '+E.talentCost(profile,t.id),lv>=t.max||profile.gold<E.talentCost(profile,t.id),true)+'</article>'}).join('')+'</div>'}
 if(tab==='arts'){content=head('星術圖鑑','每局最多裝備三種星術。技能達 III 級並取得指定被動，立即覺醒超武。')+'<div class="art-grid">'+E.arts.map(a=>'<article class="art-card" style="--art:'+a.color+'"><span class="art-icon">'+a.icon+'</span><div><h3>'+a.name+'</h3><p>'+a.desc+'</p><small>III 級 + '+a.passive+'</small><strong class="art-evo">✦ '+a.evo+'</strong><p>'+a.evoDesc+'</p></div></article>').join('')+'</div><div class="reaction-guide"><h3>元素共鳴</h3><p>焰星 + 霜花 → 蒸爆　｜　霜花 + 雷羽 → 霜雷</p><p>影潮 + 聖印 → 星蝕　｜　焰星 + 雷羽 → 燃雷</p><p>同一敵人在短時間內受到兩種相容星術攻擊時，追加傷害。</p></div>'}
 if(tab==='developer'&&role==='developer'){content=head('開發者測試工具','僅影響這個開發者的獨立測試存檔，不會更改一般玩家。','<span class="tag">TEST ONLY</span>')+'<div class="shop-grid"><article class="shop-box"><h3>測試星幣</h3><p>增加 10,000 星幣，用於測試購買、強化與重鑄。</p>'+action('dev','gold','發放測試星幣',false,true)+'</article><article class="shop-box"><h3>關卡權限</h3><p>解鎖六個關卡，不會標記為已通關。</p>'+action('dev','unlock','解鎖所有關卡',false,true)+'</article><article class="shop-box"><h3>傳說裝備組</h3><p>發放滿級五部位傳說裝備，測試隨機詞條與裝備搭配。</p>'+action('dev','gear','發放傳說裝備',profile.bag.length+5>E.BAG_MAX,true)+'</article><article class="shop-box"><h3>高難度測試</h3><p>開啟所有難度，僅供開發者測試。</p>'+action('dev','tiers','解鎖所有難度',false,true)+'</article><article class="shop-box"><h3>深淵裝備組</h3><p>五部位 Lv.24 傳說裝備。</p>'+action('dev','endgameGear','發放深淵裝備',profile.bag.length+5>E.BAG_MAX,true)+'</article></div><p class="desc">戰鬥驗證仍然有效。開發者測試獎勵不應用於正式排行或商城。</p>'}
 $('townContent').innerHTML=content;$('townNote').textContent=message;
}
function show(id){for(let e of document.querySelectorAll('.overlay'))e.classList.toggle('show',e.id===id)}
function release(){dashQueued=false;keys={};pointer=null;joy.dx=joy.dy=0;$('joy').style.display='none'}
function menu(message=''){run=null;paused=false;settling=false;release();show('menu');$('hud').style.display='none';$('tip').style.display='none';$('toast').textContent='';tab='guild';renderTown(message)}
async function townCommand(cmd){if(!loggedIn||busy||run)return;busy=true;try{let r;if(online){r=await api('command',cmd);profile=r.profile}else{r=E.command(profile,cmd);if(r.ok)save()}if(cmd.type==='forge')forgeFeedback={id:cmd.id,success:!!r.refine?.success,message:r.message};else if(tab==='forge')forgeFeedback=null;renderTown(r.message)}catch(e){if(cmd.type==='forge')forgeFeedback={id:cmd.id,success:false,message:e.message};renderTown(e.message)}finally{busy=false}}
$('townNav').addEventListener('click',e=>{let b=e.target.closest('button[data-tab]');if(!b||!loggedIn||(b.dataset.tab==='developer'&&role!=='developer'))return;tab=b.dataset.tab;forgeFeedback=null;renderTown();$('menu').scrollTop=0;if(tab==='market')refreshMarket()});
$('townContent').addEventListener('click',e=>{let b=e.target.closest('button[data-act]');if(!b||b.disabled||busy)return;const type=b.dataset.act,id=b.dataset.id;if(type==='start'||type==='endless'){start(Number(id),type==='endless'?'endless':'normal',type==='endless'?0:tierFilter);return}if(type==='tier'){tierFilter=Number(id);renderTown();return}if(type==='marketPane'){marketPane=id;renderTown();return}if(type==='marketRefresh'){refreshMarket();return}if(type==='marketFilter'){marketSlot=Number($('marketSlot').value);marketRarity=Number($('marketRarity').value);marketMinLevel=Number($('marketMinLevel').value);marketMaxPrice=Number($('marketMaxPrice').value);marketSort=$('marketSort').value;renderTown();return}if(type==='listItem'){const price=Number($('price-'+id).value);if(!Number.isSafeInteger(price)||price<10||price>E.MARKET_PRICE_MAX){renderTown('請輸入 10～1,000,000 的整數售價');return}if(window.confirm('確認上架裝備，售價 '+price+' 星幣？'))trade({type:'list',id,price});return}if(type==='buyListing'){const l=(marketData||(!online?marketLocalView():{listings:[]})).listings.find(x=>x.id===id);if(l&&window.confirm('購買 '+E.itemName(l.item)+'，消耗 '+l.price+' 星幣？'))trade({type:'buy',id,price:l.price});return}if(type==='cancelListing'){trade({type:'cancel',id});return}if(type==='simulateListing'){trade({type:'simulate',id});return}if(type==='recover'){recover();return}if(type==='dev'){devCommand(id);return}if(type==='saleFilter'){saleMax=Number(id);renderTown();return}if(type==='sellBulk'){const maxRarity=Number(id),sale=E.bulkSale(profile,maxRarity);if(!sale.count)return;if(maxRarity>=2&&!window.confirm('確定出售 '+sale.count+' 件裝備（含'+E.rarity[maxRarity].name+'以下）？可獲得 '+sale.value+' 星幣。已裝備及精煉的裝備不會出售。'))return;townCommand({type:'sellBulk',maxRarity,ids:sale.ids});return}const cmd={type,id};if(type==='hero')cmd.index=Number(id);if(type==='buy')cmd.quality=Number(id);townCommand(cmd)});
async function recover(){if(!online||!recoverRun||busy)return;busy=true;try{await api('abandon',{run:recoverRun});recoverRun='';renderTown('舊冒險已放棄。')}catch{try{const r=await api('session',{});profile=r.profile;recoverRun=r.activeRun||'';renderTown(recoverRun?'無法放棄舊冒險，稍後再試。':'舊冒險已不存在。')}catch{renderTown('連線失敗，請稍後再試。')}}finally{busy=false}}
function randomSeed(){return crypto.getRandomValues(new Uint32Array(1))[0]}
async function start(i,mode='normal',tier=0){if(!loggedIn||busy||recoverRun||!E.tierUnlocked(profile,i,tier))return;busy=true;try{let seed=randomSeed();selectedStage=i;selectedMode=mode;selectedTier=tier;runToken='';if(online){const res=await api('start',{stage:i,hero:profile.selected,mode,tier});seed=res.seed;runToken=res.run;profile=res.profile}run=E.newRun(profile,i,profile.selected,seed,mode,tier);log=[];settlement=null;paused=false;settling=false;release();show('');$('hud').style.display='block';$('tip').style.display='block';$('tip').textContent='移動：WASD / 拖曳 · 空白鍵 / 星閃閃避 · 自動攻擊';$('toast').textContent='';acc=0;last=performance.now();updateHUD()}catch(e){renderTown(e.message)}finally{busy=false}}
function pushInput(dir){if(!online)return;let prev=log[log.length-1];if(prev&&prev[0]===dir&&prev[1]>0&&prev[1]<900)prev[1]++;else log.push([dir,1])}
function upgradeMenu(){if(!run||run.phase!=='upgrade')return;release();const shop=run.choiceKind==='merchant',contract=run.choiceKind==='contract';$('levelTitle').textContent=contract?'選擇本局星契':shop?'流浪商人｜'+run.p.shards+' 晶幣':'Lv.'+run.p.lv+'｜選擇強化';$('upgradeEyebrow').textContent=contract?'風險與回報':shop?'旅途補給':run.p.lv===2?'選擇起始星術':'星力覺醒';$('upgradeDesc').textContent=contract?'星契影響餘下的戰鬥；高風險星契必須通關才有額外獎勵。':shop?'擊殺怪物取得旅途晶幣，僅供本局使用。':'星術 III 級 + 指定被動 → 超武；最多三個星術。';const host=$('upgradeChoices');host.replaceChildren();run.choices.forEach((id,i)=>{const u=E.choiceCard(run,id),el=document.createElement('button');el.className='upgrade'+(contract?' contract-upgrade':!shop&&id>=E.upgrades.length?' art-upgrade':'');el.type='button';el.disabled=!!u.disabled;el.innerHTML='<span class="icon">'+u.icon+'</span><span><b>'+u.name+'</b><small>'+u.desc+(u.disabled?' · 晶幣不足':'')+'</small></span>';el.addEventListener('click',()=>{if(!run||!E.choose(run,i))return;if(online)log.push([i,0]);if(run.phase==='upgrade')upgradeMenu();else{show('');acc=0;last=performance.now()}updateHUD()},{once:true});host.append(el)});show('upgradeMenu');updateHUD()}
function paintQuality(){for(const b of document.querySelectorAll('[data-quality]')){let active=b.dataset.quality===qualityMode();b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))}}
$('qualityControls').addEventListener('click',e=>{const b=e.target.closest('[data-quality]');if(!b||!['low','medium','high'].includes(b.dataset.quality))return;quality=b.dataset.quality;try{localStorage.setItem('star_graphics_quality',quality)}catch{}resize();paintQuality()});
function pause(){if(!run||run.phase!=='play'||paused)return;paused=true;release();paintQuality();show('pauseMenu');updateHUD()}
function resume(){if(!run||!paused)return;paused=false;release();show('');last=performance.now();acc=0;updateHUD()}
async function abandon(){if(settling)return;if(online&&runToken){try{await api('abandon',{run:runToken});recoverRun=''}catch{recoverRun=runToken}}menu('已放棄本次冒險。')}
function damageReport(totals={}){const rows=Object.entries(totals).sort((a,b)=>b[1]-a[1]);if(!rows.length)return '';const max=rows[0][1]||1;return '<details class="damage-report" open><summary>技能傷害統計</summary>'+rows.map(([k,v])=>'<div class="damage-row"><span>'+escapeHTML(k)+'</span><div class="damage-track"><i style="width:'+Math.min(100,100*v/max)+'%"></i></div><b>'+Math.round(v).toLocaleString()+'</b></div>').join('')+'</details>'}
async function finish(){if(settling||settlement||!run||run.phase!=='end')return;settling=true;release();$('dashBtn').style.display='none';$('tip').style.display='none';$('toast').textContent='';$('resultTitle').textContent='結算中…';$('resultStats').textContent='';$('resultLoot').innerHTML='';$('home').disabled=$('retry').disabled=true;show('endMenu');try{
 if(online){let res=await api('finish',{run:runToken,log});profile=res.profile;recoverRun='';settlement=res.result}else{settlement=E.settle(profile,run);save()}
 const a=settlement;$('resultTitle').textContent=a.mode==='endless'?(a.win?'無盡試煉・完成！':'試煉結束'):a.win?E.stages[a.stage].name+'・'+E.tiers[a.tier||0].name+'通關！':'冒險結束';$('resultStats').textContent=E.heroes[a.hero].name+' · Lv.'+a.level+' · 擊殺 '+a.kills+' 隻 · 生存 '+a.seconds+' 秒 · 裝備 Lv.'+a.itemLevel;
 $('resultLoot').innerHTML='<div class="reward">獲得 ◆ '+a.reward+' 星幣'+(a.first?' · 首通獎勵':'')+'</div><div class="run-summary"><span>刷裝 <b>'+ (a.farmCount||0)+'</b></span><span>寶箱 <b>'+ (a.chests||0)+'</b></span><span>神壇 <b>'+(a.shrines||0)+'</b></span><span>超武 <b>'+(a.evolutions||0)+'</b></span><span>共鳴 <b>'+(a.reactions||0)+'</b></span></div>'+(a.contract?'<div class="contract-summary"><strong>'+escapeHTML(E.contracts.find(c=>c.id===a.contract)?.name||'星契')+'</strong><span>額外星幣 +'+(a.contractReward||0)+'</span></div>':'')+(a.mastery?.length?'<div class="earned-mastery"><strong>新獲得星章 · 額外星幣 +'+a.masteryReward+'</strong>'+a.mastery.map(m=>'<span>✦ '+escapeHTML(m.name)+' · +'+m.reward+'</span>').join('')+'</div>':'')+damageReport(a.damage)+(a.first&&a.tier===0&&a.stage<E.stages.length-1?'<p class="cleared">解鎖下一關：'+E.stages[a.stage+1].name+'</p>':'')+(a.first&&a.tier<3?'<p class="cleared">已解鎖本圖 '+E.tiers[a.tier+1].name+' 難度</p>':'')+(a.overflow?'<p class="desc">背包已滿，額外裝備已自動出售。</p>':'')+'<div class="item-list">'+a.loot.map(i=>itemCard(i,'loot')).join('')+'</div>';
 }catch(e){if(online)recoverRun=runToken;$('resultTitle').textContent='戰鬥未結算';$('resultStats').textContent='伺服器未接受此次紀錄：'+e.message;$('resultLoot').innerHTML='<p class="desc">本次沒有發放伺服器獎勵。請返回主城重新挑戰。</p>'}
 finally{settling=false;$('home').disabled=$('retry').disabled=false}}
$('pauseBtn').addEventListener('click',pause);$('resume').addEventListener('click',resume);$('quit').addEventListener('click',abandon);$('home').addEventListener('click',()=>menu());$('retry').addEventListener('click',()=>{const i=selectedStage;run=null;start(i,selectedMode,selectedTier)});
function qualityMode(){return quality==='auto'?(W<270?'medium':'high'):quality}
function resize(){const r=c.getBoundingClientRect();W=Math.max(176,Math.floor(r.width/2));H=Math.max(150,Math.floor(r.height/2));const scale={low:1.5,medium:2,high:3}[qualityMode()];c.width=Math.round(W*scale);c.height=Math.round(H*scale);g.setTransform(scale,0,0,scale,0,0);g.imageSmoothingEnabled=true}addEventListener('resize',resize);resize();
addEventListener('keydown',e=>{if(!run)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)&&!paused)e.preventDefault();if(e.key===' '&&run.phase==='play'&&!paused&&!e.repeat){dashQueued=true;return}if(e.key==='Escape'){if(paused)resume();else pause();return}keys[e.key.toLowerCase()]=true});addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden){release();pause()}});
c.addEventListener('pointerdown',e=>{if(!run||run.phase!=='play'||paused||pointer!==null)return;pointer=e.pointerId;joy.x=e.clientX;joy.y=e.clientY;joy.dx=joy.dy=0;let j=$('joy');j.style.left=joy.x+'px';j.style.top=joy.y+'px';j.style.display='block';$('knob').style.transform='translate(-50%,-50%)';try{c.setPointerCapture(e.pointerId)}catch{}});
c.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;let x=e.clientX-joy.x,y=e.clientY-joy.y,d=Math.max(34,Math.hypot(x,y));joy.dx=x/d;joy.dy=y/d;$('knob').style.transform='translate(-50%,-50%) translate('+joy.dx*25+'px,'+joy.dy*25+'px)'});
for(let event of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(event,e=>{if(e.pointerId===pointer){pointer=null;joy.dx=joy.dy=0;$('joy').style.display='none'}});
function requestDash(){if(run&&run.phase==='play'&&!paused&&run.p.dashCD<=.000001)dashQueued=true}
$('dashBtn').addEventListener('pointerdown',e=>{e.preventDefault();requestDash()});
$('dashBtn').addEventListener('click',requestDash);
function battleInput(){const d=direction(),command=d+(dashQueued?E.DASH_FLAG:0);dashQueued=false;return command}
function direction(){let x=+(!!(keys.d||keys.arrowright))-+(!!(keys.a||keys.arrowleft)),y=+(!!(keys.s||keys.arrowdown))-+(!!(keys.w||keys.arrowup));return pointer!==null?E.dirFor(joy.dx,joy.dy):E.dirFor(x,y)}
function updateHUD(){if(!run)return;const p=run.p,st=E.stages[run.stage];$('heroName').textContent=p.name+' · '+p.job;$('lv').textContent='Lv.'+p.lv;$('hpBar').style.width=Math.max(0,p.hp/p.max*100)+'%';$('hpText').textContent=Math.ceil(p.hp)+' / '+p.max+' HP';$('xpBar').style.width=Math.min(100,p.xp/(p.lv*3)*100)+'%';$('xpText').textContent=p.xp+' / '+p.lv*3+' 星晶';const remaining=Math.max(0,Math.ceil(run.duration-run.t));$('stageLabel').textContent=run.mode==='endless'?'無盡試煉 · 首領 '+run.bosses:st.name+' · '+E.tiers[run.tier||0].name;$('time').textContent=remaining?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'首領戰';$('kills').textContent='擊殺 '+p.kills;const skillHTML='<span class="skill-pill main-skill">'+p.weapon+'</span>'+E.arts.filter(a=>p.arts[a.id]).map(a=>{let k=p.arts[a.id];return '<span class="skill-pill '+(k.evolved?'evolved':'')+'" style="--art:'+a.color+'">'+a.icon+' '+E.artName(p,a.id)+' '+(k.evolved?'✦':k.rank+'/3')+'</span>'}).join('');if($('skills').innerHTML!==skillHTML)$('skills').innerHTML=skillHTML;$('journey').textContent='◇ 旅途晶幣 '+p.shards+'　◆ 寶箱 '+run.chests+'　✦ 超武 '+run.evolutions;$('farmStatus').textContent='◇ 掉裝 Lv.'+E.itemLevel(run.stage,run.tier||0)+' · 已拾取 '+run.farmLoot.length+' 件';const active=E.contracts.find(c=>c.id===run.contract);$('contractStatus').textContent=active?'星契 · '+active.name:'星契將於 '+Math.max(0,Math.ceil(25-run.t))+' 秒後開放';const dashBtn=$('dashBtn'),dashReady=p.dashCD<=.000001;dashBtn.style.display=run.phase==='play'&&!paused?'grid':'none';dashBtn.disabled=!dashReady;dashBtn.classList.toggle('ready',dashReady);dashBtn.textContent=dashReady?'星閃 ⚡':'星閃 '+p.dashCD.toFixed(1)+'s';dashBtn.setAttribute('aria-label',dashReady?'星閃閃避，空白鍵':'星閃冷卻 '+p.dashCD.toFixed(1)+' 秒');let e=run.events.slice().sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];$('eventStatus').textContent=e?E.eventInfo[e.type].name+' · '+Math.ceil(Math.hypot(e.x-p.x,e.y-p.y))+'m'+(e.type==='shrine'&&e.started?' · '+e.progress.toFixed(1)+'/5秒':''):run.t>=run.duration-12?'最後挑戰':'下一事件 '+Math.max(0,Math.ceil(run.nextEvent-run.t))+' 秒';$('bossBar').style.display=run.boss&&run.boss.hp>0?'block':'none';$('bossName').textContent=st.boss+(run.boss?.enraged?' · II 覺醒':'');if(run.boss)$('bossHealth').style.width=Math.max(0,run.boss.hp/run.boss.max*100)+'%';if(run.t>9)$('tip').style.display='none';$('toast').textContent=run.t<run.noticeAt?run.notice:''}
function rnd(x,y){let k=Math.sin(x*12.9898+y*78.233)*43758.5453;return k-Math.floor(k)}
const cells={slime:3,bat:4,elite:5,wisp:6,boss:7,tree:8};
const VIEW_Y=.74,GROUND_CELL=384,PROP_CELL=320;
const propSizes=[100,95,93,93,87,100];
function draw(){
 if(!run)return;
 const p=run.p,stage=run.stage,st=E.stages[stage],pal=st.palette,t=clock,mode=qualityMode(),low=mode==='low',rich=mode==='high';
 // Render-only oblique projection. Simulation, hitboxes, replay ticks and saved data stay in world coordinates.
 const sx=x=>W/2+x-p.x,sy=y=>H/2+(y-p.y)*VIEW_Y;
 const visible=(x,y,margin=40)=>sx(x)>=-margin&&sx(x)<=W+margin&&sy(y)>=-margin&&sy(y)<=H+margin;
 const scaleAt=y=>Math.max(.86,Math.min(1.12,1+(sy(y)-H/2)/Math.max(H,160)*.20));
 const col=stage%3,row=Math.floor(stage/3);
 const oval=(x,y,rx,ry,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(sx(x),sy(y),rx,ry,0,0,E.TAU);g.fill()};
 const shadow=(x,y,r)=>{oval(x+2,y+2,r*1.15,r*.40,'#060a1850');oval(x,y,r*.83,r*.23,'#060a1880')};
 function glow(x,y,r,color){if(low)return;const a=g.createRadialGradient(sx(x),sy(y),0,sx(x),sy(y),r);if(!a)return;a.addColorStop(0,color);a.addColorStop(1,'#00000000');g.fillStyle=a;g.fillRect(sx(x)-r,sy(y)-r,r*2,r*2)}
 function img(k,x,y,w,h,flip=false,bob=0){
  const hero=typeof k==='number',isNew=hero&&k>=3,atlas=isNew?newAtlas:oldAtlas,n=isNew?2:3,i=hero?(isNew?k-3:k):cells[k];
  g.save();g.translate(sx(x),sy(y)+bob);if(flip)g.scale(-1,1);
  // The sprites' bases are anchored to the projected ground, not their midpoints.
  if(ready(atlas,n*256)){g.drawImage(atlas,(i%n)*256,Math.floor(i/n)*256,256,256,-w/2,-h*.77,w,h)}
  else{g.fillStyle=hero?p.color:'#c3a6e5';g.beginPath();g.ellipse(0,-h*.18,w*.28,h*.36,0,0,E.TAU);g.fill()}g.restore();
 }
 function eventSprite(id,x,y,size){if(!ready(eventAtlas,768))return false;g.drawImage(eventAtlas,id%3*256,Math.floor(id/3)*256,256,256,sx(x)-size/2,sy(y)-size*.94,size,size);return true}
 g.fillStyle=pal[0];g.fillRect(0,0,W,H);g.imageSmoothingEnabled=true;
 // Repeat mirrored painted terrain chunks. Adjacent edges match as the world scrolls.
 const tile=244,firstX=Math.floor((p.x-W/2)/tile)-1,lastX=Math.ceil((p.x+W/2)/tile)+1,
 firstY=Math.floor((p.y-H/2/VIEW_Y)/tile)-1,lastY=Math.ceil((p.y+H/2/VIEW_Y)/tile)+1;
 if(ready(groundAtlas,GROUND_CELL*3)){
  for(let ix=firstX;ix<=lastX;ix++)for(let iy=firstY;iy<=lastY;iy++){
   const x=sx(ix*tile),y=sy(iy*tile),fx=Math.abs(ix%2),fy=Math.abs(iy%2),h=tile*VIEW_Y;
   if(x+tile<0||y+h<0||x>W||y>H)continue;g.save();g.translate(x+(fx?tile:0),y+(fy?h:0));g.scale(fx?-1:1,fy?-1:1);
   g.drawImage(groundAtlas,col*GROUND_CELL,row*GROUND_CELL,GROUND_CELL,GROUND_CELL,0,0,tile+1,h+1);g.restore();
  }
 } else {
  // Readable fallback while images load, including on a weak network.
  for(let ix=firstX;ix<=lastX;ix++)for(let iy=firstY;iy<=lastY;iy++){
   g.fillStyle=(ix+iy)%2?pal[1]:pal[0];g.fillRect(sx(ix*tile),sy(iy*tile),tile+.5,tile*VIEW_Y+.5);
  }
 }
 g.fillStyle=stage===4?'#152a471f':'#0a142823';g.fillRect(0,0,W,H);
 // Deterministic multi-layer scene objects. No collision or hidden game state.
 const decor=[],spacing=[163,174,205,164,172,205][stage],minX=Math.floor((p.x-W/2-100)/spacing),maxX=Math.ceil((p.x+W/2+100)/spacing),
 minY=Math.floor((p.y-H/2/VIEW_Y-80)/spacing),maxY=Math.ceil((p.y+H/2/VIEW_Y+170)/spacing);
 for(let ix=minX;ix<=maxX;ix++)for(let iy=minY;iy<=maxY;iy++){
  const x=ix*spacing+spacing*(.12+rnd(ix+stage*19,iy+7)*.76),y=iy*spacing+spacing*(.12+rnd(ix+9,iy+stage*13)*.76);
  const n=rnd(ix+stage*5,iy+117);if(n<.17||Math.hypot(x,y)<62)continue;
  const size=propSizes[stage]*(.76+n*.33)*scaleAt(y);
  if(sx(x)<-size||sx(x)>W+size||sy(y)<-size*.3||sy(y)>H+size)continue;
  decor.push({x,y,size,flip:rnd(ix,iy+51)>.5});
  shadow(x,y,size*.36);
  if(rich&&(stage===0||stage===3||stage===5))glow(x,y-12,size*.64,pal[4]+'24');
 }
 // Subtle world ambient wash: broad light pools, independent of gameplay.
 glow(p.x-W*.31,p.y-H*.42/VIEW_Y,Math.max(W,H)*.67,pal[4]+'1a');
 // Timed danger / blessing indicators on the projected ground.
 for(const z of run.zones){
  if(!visible(z.x,z.y,z.r))continue;
  const danger=z.type!=='bless',alpha=z.warn>0?'29':'63',color=z.warn>0&&danger?'#ff9b9c':z.color;
  oval(z.x,z.y,z.r,z.r*VIEW_Y,color+alpha);g.strokeStyle=color;g.lineWidth=z.warn>0?1.6:2.3;g.setLineDash(z.warn>0?[4,4]:[]);g.beginPath();g.ellipse(sx(z.x),sy(z.y),z.r,z.r*VIEW_Y,0,0,E.TAU);g.stroke();g.setLineDash([]);
  g.font='bold 10px system-ui';g.textAlign='center';g.fillStyle='#fff';if((stage===3||stage===4||stage===5)&&z.type!=='bless'){g.save();g.globalAlpha=z.warn>0?.62:.85;eventSprite(stage===5?5:4,z.x,z.y,32);g.restore()}g.fillText(z.warn>0?'⚠ '+Math.max(1,Math.ceil(z.warn)):z.type==='bless'?'治癒':z.type==='slow'?'減速':z.type==='curse'?'詛咒':'危險',sx(z.x),sy(z.y)+3)
 }
 for(const e of run.events){
  if(!visible(e.x,e.y,25))continue;
  const v=E.eventInfo[e.type],r=e.type==='shrine'?35:17;oval(e.x,e.y,r,r*VIEW_Y,v.color+'33');g.strokeStyle=v.color;g.lineWidth=1.4;g.beginPath();g.ellipse(sx(e.x),sy(e.y),r,r*VIEW_Y,0,0,E.TAU);g.stroke();
  if(e.type==='shrine'&&e.started){g.lineWidth=3;g.beginPath();g.ellipse(sx(e.x),sy(e.y),r+3,(r+3)*VIEW_Y,0,0,E.TAU*Math.min(1,e.progress/5));g.stroke()}
 }
 // Experience crystals always visible above the terrain.
 for(const x of run.xp){
  if(!visible(x.x,x.y,15))continue;
  if(rich&&run.xp.length<50)glow(x.x,x.y,11,'#99ffce60');
  g.fillStyle='#d0ffe9';g.beginPath();g.moveTo(sx(x.x),sy(x.y)-5);g.lineTo(sx(x.x)+3,sy(x.y));g.lineTo(sx(x.x),sy(x.y)+4);g.lineTo(sx(x.x)-3,sy(x.y));g.fill();
 }
 // Draw world actors and tall scenery by y. Fade foreground objects when they would hide a combatant.
 const list=[...decor.map(d=>({...d,kind:'decor'})),...run.m.filter(e=>visible(e.x,e.y,80)).map(e=>({x:e.x,y:e.y,kind:'enemy',e})),...run.events.filter(e=>visible(e.x,e.y,25)).map(e=>({x:e.x,y:e.y,kind:'event',e})),{x:p.x,y:p.y,kind:'player'}].sort((a,b)=>a.y-b.y);
 for(const item of list){
  const {x,y}=item;
  if(item.kind==='decor'){
   if(!ready(propAtlas,PROP_CELL*3))continue;
   const s=item.size,occludes=q=>q.y<=y+12&&Math.abs(sx(q.x)-sx(x))<s*.48+12&&sy(q.y)>sy(y)-s-12;
   const fade=occludes(p)||run.m.some(occludes)||run.events.some(occludes);
   g.save();g.globalAlpha=fade?.30:1;g.translate(sx(x),sy(y));if(item.flip&&stage!==2)g.scale(-1,1);
   g.drawImage(propAtlas,col*PROP_CELL,row*PROP_CELL,PROP_CELL,PROP_CELL,-s/2,-s*.95,s,s);g.restore();
  } else if(item.kind==='event'){
   const e=item.e,info=E.eventInfo[e.type],cx=sx(x),cy=sy(y),id=e.type==='chest'?(e.quality>=2?3:0):e.type==='shrine'?1:2,size=e.type==='chest'?45:60;shadow(x,y,14);glow(x,y-15,42,info.color+'50');
   if(e.type==='chest'&&!low){const beam=g.createLinearGradient?.(cx,cy-50,cx,cy);if(beam){beam.addColorStop(0,info.color+'00');beam.addColorStop(1,info.color+'55');g.fillStyle=beam;g.fillRect(cx-4,cy-50,8,48)}}
   if(!eventSprite(id,x,y,size)){g.fillStyle='#152139';g.strokeStyle=info.color;g.lineWidth=1.8;g.fillRect(cx-11,cy-24,22,20);g.strokeRect(cx-11,cy-24,22,20);g.fillStyle=info.color;g.font='bold 16px system-ui';g.textAlign='center';g.fillText(info.icon,cx,cy-9)}
   g.fillStyle='#fff';g.font='bold 10px system-ui';g.textAlign='center';g.strokeStyle='#152139';g.lineWidth=2.5;g.strokeText(info.name,cx,cy-size*.90-5);g.fillText(info.name,cx,cy-size*.90-5);
  } else if(item.kind==='enemy'){
   const e=item.e,z=e.r*(e.kind==='boss'?3.4:3.15)*scaleAt(y);
   shadow(x,y,e.r);img(e.kind,x,y,z,z,false,Math.sin(t*8+e.id)*1.4);
   if(e.affix){const a=E.affixInfo[e.affix];oval(x,y,e.r*1.2,4,a.color+'a0');g.fillStyle=a.color;g.font='bold 9px system-ui';g.textAlign='center';g.strokeStyle='#111b32';g.lineWidth=2;g.strokeText(a.name,sx(x),sy(y)-z*.9-7);g.fillText(a.name,sx(x),sy(y)-z*.9-7)}if(e.frost>0)oval(x,y,e.r+2,5,'#89dbff90');
   if(e.flash>0)oval(x,y,e.r,e.r*VIEW_Y,'#ffffff56');
   if(e.kind==='boss'||e.kind==='elite'){
    const bx=sx(x)-e.r,by=sy(y)-z*.82-4;g.fillStyle='#21182e';g.fillRect(bx,by,e.r*2,3);g.fillStyle='#ffaaca';g.fillRect(bx,by,e.r*2*Math.max(0,e.hp/e.max),3);
   }
  } else {
   shadow(x,y,14);oval(x,y,12,6,'#acdbff45');g.strokeStyle='#eae6ffe0';g.lineWidth=1;g.beginPath();g.ellipse(sx(x),sy(y),11,5,0,0,E.TAU);g.stroke();
   if(p.dashT>0){g.save();g.globalAlpha=.28;img(run.hero,x-p.dashX*16,y-p.dashY*16,49,49,p.face<0);g.restore();oval(x,y,16,7,'#bceaff88')}
   if(p.dashT>0||!(p.inv>0&&Math.floor(t*20)%2===0))img(run.hero,x,y,49,49,p.face<0,p.moving?Math.sin(t*15)*1.8:0);
  }
 }
 // Dropped equipment marker uses the quality colour and an original geometric chest/sword icon.
 for(const d of run.gearDrops){if(!visible(d.x,d.y,30))continue;const x=sx(d.x),y=sy(d.y),color=E.rarity[d.quality].color;oval(d.x,d.y,9,5,color+'66');if(!low)glow(d.x,d.y-8,18,color+'55');g.strokeStyle=color;g.lineWidth=2;g.beginPath();g.moveTo(x,y-24);g.lineTo(x,y-4);g.stroke();g.fillStyle='#1a2034';g.fillRect(x-8,y-15,16,12);g.strokeRect(x-8,y-15,16,12);g.fillStyle=color;g.font='bold 10px system-ui';g.textAlign='center';g.fillText('裝',x,y-5)}
 // Project damage effects to the same ground plane, with a clear top layer for enemy bullets.
 for(const b of run.b){
  if(!visible(b.x,b.y))continue;
  oval(b.x,b.y,6,4,b.color+'55');g.strokeStyle=b.color;g.lineWidth=b.mode==='blade'?4:2;
  g.beginPath();g.moveTo(sx(b.x-b.dx*.038),sy(b.y-b.dy*.038));g.lineTo(sx(b.x),sy(b.y));g.stroke();oval(b.x,b.y,b.mode==='blade'?4:2.6,2.5,'#fff6ec');
 }
 for(const b of run.hazards){oval(b.x,b.y,7,5,'#ff79b455');oval(b.x,b.y,b.r,b.r,'#ff91ba');oval(b.x,b.y,1.4,1.4,'#fff')}
 for(const f of run.fx){
  if(!visible(f.x,f.y,f.ring||80))continue;
  if(f.text){g.save();g.globalAlpha=Math.min(1,f.life*2);g.font='bold '+(f.color==='#ffdb83'?12:9)+'px system-ui';g.textAlign='center';g.strokeStyle='#142139';g.lineWidth=2.2;g.strokeText(f.text,sx(f.x),sy(f.y)-18);g.fillStyle=f.color;g.fillText(f.text,sx(f.x),sy(f.y)-18);g.restore()}
  else if(f.beam){g.strokeStyle=f.color;g.lineWidth=2.4;g.beginPath();g.moveTo(sx(f.x),sy(f.y)-5);g.lineTo(sx(f.x2),sy(f.y2)-5);g.stroke();g.strokeStyle='#ffffff';g.lineWidth=.75;g.stroke()}
  else if(f.ring){let radius=f.ring*(.5+.5*(1-f.life/(f.duration||.35)));g.save();g.globalAlpha=Math.min(.95,f.life*2.5);oval(f.x,f.y,radius,radius*VIEW_Y,f.color+'29');g.strokeStyle=f.color;g.lineWidth=2.1;g.beginPath();g.ellipse(sx(f.x),sy(f.y),radius,radius*VIEW_Y,0,0,E.TAU);g.stroke();g.strokeStyle='#ffffffaa';g.lineWidth=.7;g.beginPath();g.ellipse(sx(f.x),sy(f.y),Math.max(1,radius-3),Math.max(1,(radius-3)*VIEW_Y),0,0,E.TAU);g.stroke();g.restore()}
  else oval(f.x,f.y,1.7,1.7,f.color);
 }
 // Parallax drifting petals, snow or luminous motes; toned down so bullets remain readable.
 const mod=(x,n)=>((x%n)+n)%n;
 for(let i=0;i<(low?8:24);i++){
  const x=mod(i*73+t*(stage===4?5:9)-p.x*.14,W),y=mod(i*49+t*(stage===4?10:4)-p.y*.12,H),a=.38+.24*Math.sin(t+i);
  g.globalAlpha=a;g.fillStyle=pal[4];g.beginPath();g.ellipse(x,y,stage===0?2.1:1.5,stage===4?1.4:.9,t+i,0,E.TAU);g.fill();
 }
 g.globalAlpha=1;
 const vignette=low?null:g.createRadialGradient(W/2,H*.48,Math.min(W,H)*.25,W/2,H*.48,Math.hypot(W,H)*.56);
 if(vignette){vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#070d205e');g.fillStyle=vignette;g.fillRect(0,0,W,H)}
 // World event pointers keep objectives reachable even on a narrow phone.
 for(const e of run.events){if(visible(e.x,e.y,-13))continue;const info=E.eventInfo[e.type],x=Math.max(17,Math.min(W-17,sx(e.x))),y=Math.max(Math.min(H*.30,75),Math.min(H-36,sy(e.y)));g.fillStyle='#101b33dd';g.strokeStyle=info.color;g.lineWidth=1.2;g.fillRect(x-13,y-11,26,22);g.strokeRect(x-13,y-11,26,22);g.font='bold 12px system-ui';g.textAlign='center';g.fillStyle=info.color;g.fillText(info.icon,x,y+4);g.font='8px system-ui';g.fillText(Math.ceil(Math.hypot(e.x-p.x,e.y-p.y))+'m',x,y+20)}
 // Tactical radar depicts current nearby enemies and event markers, not decorative objects.
 if(W>=185&&H>=160){const r=W<250?23:32,x=W-r-9,y=H-r-12;g.save();g.fillStyle='#0d172dcc';g.strokeStyle='#b6afdf88';g.lineWidth=.8;g.beginPath();g.arc(x,y,r,0,E.TAU);g.fill();g.stroke();g.clip();g.strokeStyle='#a7b4e02c';g.beginPath();g.moveTo(x-r,y);g.lineTo(x+r,y);g.moveTo(x,y-r);g.lineTo(x,y+r);g.stroke();for(const e of run.m){if(Math.hypot(e.x-p.x,e.y-p.y)>240)continue;g.fillStyle=e.kind==='boss'?'#ffbb82':'#f18c9f';g.beginPath();g.arc(x+(e.x-p.x)*r/240,y+(e.y-p.y)*r/240,e.kind==='boss'?2.6:1.1,0,E.TAU);g.fill()}for(const e of run.events){g.fillStyle=E.eventInfo[e.type].color;const d=Math.max(240,Math.hypot(e.x-p.x,e.y-p.y));g.beginPath();g.arc(x+(e.x-p.x)*r/d,y+(e.y-p.y)*r/d,2.8,0,E.TAU);g.fill()}g.fillStyle='#e8f7ff';g.beginPath();g.arc(x,y,2.4,0,E.TAU);g.fill();g.restore()}

}
function loop(now){let dt=Math.min(.20,Math.max(0,(now-last)/1000));last=now;clock=now/1000;if(run&&run.phase==='play'&&!paused){acc+=dt;while(acc>=E.DT&&run.phase==='play'){let d=battleInput();pushInput(d);E.step(run,d);acc-=E.DT}if(run.phase==='upgrade')upgradeMenu();if(run.phase==='end')finish();if(now>=hudAt){updateHUD();hudAt=now+100}}if(run&&now>=drawAt){draw();drawAt=now+(qualityMode()==='high'?15:32)}requestAnimationFrame(loop)}
connect();requestAnimationFrame(loop);
