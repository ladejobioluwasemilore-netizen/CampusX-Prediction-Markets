const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fmt=n=>'₦'+Number(n).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colleges=['COLENG','COLPHYS','COLCOMPS','COLBIOS','COLERM','COLANIM','COLPLANT'];
const literaryMarkets=colleges.map((college,i)=>({id:`literary-${college.toLowerCase()}`,category:'Competitions',question:`Will ${college} win the Literary Night?`,desc:`Pick YES if ${college} is announced as the overall winner of the Literary Night; otherwise pick NO.`,yes:[.52,.46,.58,.49,.43,.55,.47][i],close:'2026-12-12T18:00:00',criteria:`YES if ${college} is officially announced as the overall winner of the Literary Night by the organisers. Otherwise NO.`,source:'Official Literary Night organising committee final result.',status:'OPEN',featuredRow:true}));
const mrFunaabNames=['Tobi Adeyemi','Femi Oladipo','Daniel Eze','Ibrahim Bello','Chinedu Okafor','Samuel Akinyemi','David Ojo','Emmanuel Balogun'];
const mrFunaabMarkets=mrFunaabNames.map((name,i)=>({id:`mrfunaab-${i+1}`,category:'Competitions',question:`Will ${name} win Mr FUNAAB 2026/2027?`,desc:'Contestant information is subject to confirmation by the event organizers.',yes:[.18,.14,.12,.11,.15,.13,.10,.17][i],close:'2027-03-01T18:00:00',criteria:`YES if ${name} is officially announced as Mr FUNAAB 2026/2027 by the event organisers. Otherwise NO.`,source:'Official Mr FUNAAB 2026/2027 organising committee announcement (to be connected).',status:'OPEN',sampleName:true}));
const seedMarkets=[
{id:'m2',category:'Fashion',question:'Will the campus fashion showcase feature 10 or more designers?',desc:'Count the designers who complete an official runway presentation.',yes:.72,close:'2026-12-04T19:00:00',criteria:'YES if at least 10 distinct designers complete a runway presentation during the showcase.',source:'Official event programme and verified organiser recap.',status:'OPEN'},
{id:'m3',category:'Entertainment',question:'Will the headline artist perform before 10:00 PM?',desc:'A timing market for the main act at the campus concert.',yes:.48,close:'2026-12-08T21:00:00',criteria:'YES if the headline artist begins the first live performance before 22:00 local time.',source:'Event organiser schedule and time-stamped event recording.',status:'OPEN'},
{id:'m4',category:'Campus life',question:'Will the inter-hall sports final end in a draw?',desc:'Predict the result at the end of regulation time.',yes:.31,close:'2026-12-15T16:00:00',criteria:'YES if scores are level at the end of regulation time. Extra time and penalties do not count.',source:'Official score sheet signed by the event referee.',status:'OPEN'},
{id:'m5',category:'Competitions',question:'Will the debate competition have more than 6 participating teams?',desc:'Only teams that appear for their first round are counted.',yes:.58,close:'2026-12-02T12:00:00',criteria:'YES if seven or more teams participate in at least one first-round debate.',source:'Published debate draw and attendance record.',status:'OPEN'},
{id:'m6',category:'Entertainment',question:'Will the campus comedy night sell out?',desc:'A sell-out means all publicly available tickets are marked sold.',yes:.39,close:'2026-12-06T17:00:00',criteria:'YES if organisers publish a sold-out notice or confirm all ticket inventory is sold before doors open.',source:'Ticketing provider sales report or official organiser announcement.',status:'OPEN'},
{id:'m7',category:'Fashion',question:'Will the best-dressed award go to a first-year student?',desc:'A campus style award decided by the event judges.',yes:.22,close:'2026-12-09T20:00:00',criteria:'YES if the announced winner is officially registered as a 100-level student.',source:'Official award announcement and verified student category confirmation.',status:'OPEN'},
{id:'m8',category:'Campus life',question:'Will the charity drive reach its published target?',desc:'A community fundraising milestone for the campus outreach.',yes:.61,close:'2026-12-18T18:00:00',criteria:'YES if the organising committee publishes verified collections equal to or above its stated target by the deadline.',source:'Signed organiser financial summary or public audited update.',status:'OPEN'},
...literaryMarkets,...mrFunaabMarkets
];
const electionPositions=['President','Vice President','General Secretary','Assistant General Secretary','Financial Secretary','Treasurer','Public Relations Officer','Social Director','Assistant Social Director','Sports Secretary','Assistant Sports Secretary','Welfare Director','Assistant Welfare Director','Auditor'];
const electionScopes=[{type:'SUG',name:'SUG',college:'',department:''},...colleges.map(name=>({type:'College',name, college:name,department:''})),{type:'Department',name:'Statistics Department',college:'COLPHYS',department:'Statistics Department'}];
const sampleCandidates=['Tobi Adeyemi','Femi Oladipo','Daniel Eze','Ibrahim Bello','Chinedu Okafor','Samuel Akinyemi','David Ojo','Emmanuel Balogun','Kemi Adebayo','Zainab Yusuf','Michael Okon'];
const electionSeed=electionScopes.flatMap((scope,si)=>electionPositions.map((position,pi)=>{const candidate=sampleCandidates[(si*3+pi)%sampleCandidates.length];return {id:`election-${scope.type.toLowerCase()}-${scope.name.toLowerCase()}-${pi}`,category:'Campus Elections',section:scope.type,scope:scope.name,college:scope.college,department:scope.department,position,candidate,question:`Will ${candidate} win ${scope.name} ${position}?`,desc:`${scope.name} election · ${position}. Candidate YES/NO market. Candidate details are subject to confirmation by the election organizers.`,yes:[.51,.43,.58,.47,.54,.49,.62,.45,.52,.41,.56][(si+pi)%11],close:'2027-02-15T18:00:00',criteria:`YES if ${candidate} is officially declared winner of the ${scope.name} ${position} election. Otherwise NO.`,source:'Official FUNAAB election committee result / certified announcement.',status:'OPEN',sampleElection:true}}));
let markets=(()=>{try{const saved=JSON.parse(localStorage.getItem('campusXMarkets')||'null');return Array.isArray(saved)&&saved.length?[...saved,...electionSeed.filter(e=>!saved.some(m=>String(m.id)===String(e.id)))]:[...structuredClone(seedMarkets),...electionSeed]}catch{return [...structuredClone(seedMarkets),...electionSeed]}})(), user=(()=>{try{return JSON.parse(sessionStorage.getItem('campusXSession')||localStorage.getItem('campusXRememberedSession')||'null')}catch{return null}})(), wallet=(()=>{if(!localStorage.getItem('campusXWalletRealMode')){localStorage.setItem('campusXWalletBalance','0');localStorage.setItem('campusXWalletRealMode','1');return 0;}return Number(localStorage.getItem('campusXWalletBalance')||0);})(), pending=0, positions=(()=>{try{return JSON.parse(localStorage.getItem('campusXPositions')||'[]')}catch{return []}})(), tx=(()=>{try{return JSON.parse(localStorage.getItem('campusXTransactions')||'null')||[]}catch{return []}})(), filter='All', posFilter='Open', activeMarket=null, outcome='YES', pendingOrder=null;
let marketSlip=[];

const APPROVED_ADMIN_IDS=['Jossy08','Farid10','Digimide00','Yusuph24','Awwa_1','Honey13'];
const isAdminSession=()=>user?.role==='ADMIN'&&user?.adminVerified===true&&APPROVED_ADMIN_IDS.includes(user?.adminUserId);
function persistMarkets(opts = {}){
  const silent = !!opts.silent;
  const previous=(()=>{try{return JSON.parse(localStorage.getItem('campusXMarkets')||'[]')}catch{return []}})();
  const history=(()=>{try{return JSON.parse(localStorage.getItem('campusXMarketPriceHistory')||'{}')}catch{return {}}})();
  markets.forEach(m=>{
    const old=previous.find(x=>String(x.id)===String(m.id));
    const now=Number(m.yes);
    if(!Number.isFinite(Number(m.no))) m.no=1-now;
    m.yes_price=now;
    m.no_price=Number(m.no);
    if(!silent && window.CampusXNotify && old && Number(old.yes)!==now) window.CampusXNotify('Market price changed', `${m.question}: YES moved from ${Math.round(Number(old.yes)*100)}% to ${Math.round(now*100)}%.`, 'price');
    if(!silent && window.CampusXNotify && !old && previous.length) window.CampusXNotify('New market listed', m.question, 'market');
    if(!history[m.id]) history[m.id]=[];
    if(Number.isFinite(now)){
      if(!history[m.id].length) history[m.id].push({price:now, yes:now, no:Number(m.no??m.no_price??(1-now)), at:new Date().toISOString()});
      if(!old || Number(old.yes)!==now || Number(old.no??(1-Number(old.yes)))!==Number(m.no??m.no_price??(1-now)))
        history[m.id].push({price:now, yes:now, no:Number(m.no??m.no_price??(1-now)), at:new Date().toISOString()});
      history[m.id]=history[m.id].slice(-40);
    }
  });
  localStorage.setItem('campusXMarketPriceHistory', JSON.stringify(history));
  localStorage.setItem('campusXMarkets', JSON.stringify(markets));
  localStorage.setItem('campusXMarketSnapshot', JSON.stringify(markets));
  // clear cached chart series so charts reflect updated prices
  chartSeriesCache = {};
  // refresh chart only when trade modal is actively showing
  if (activeMarket && $('#tradeModal')?.classList.contains('show')) updateMarketChart(false);
}
function toast(t){let el=$('#toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),3000)}
function show(id){$('#'+id).classList.add('show')}function hide(id){$('#'+id).classList.remove('show')}
$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('.modal-backdrop').classList.remove('show'));
$$('.modal-backdrop').forEach(m=>m.onclick=e=>{if(e.target===m)m.classList.remove('show')});
function closeLabel(d){let ms=new Date(d)-new Date();if(ms<=0)return 'Closing time passed';let days=Math.floor(ms/86400000),hrs=Math.floor(ms%86400000/3600000);return days?`${days}d ${hrs}h left`:`${hrs}h ${Math.floor(ms%3600000/60000)}m left`}
let marketRenderToken=0;
function renderMarkets(){
 const host=$('#marketGrid');if(!host)return;
 const q=($('#marketSearch')?.value||'').trim().toLowerCase();
 const list=markets.filter(m=>!m.featuredRow&&(filter==='All'||m.category===filter)&&`${m.question} ${m.category}`.toLowerCase().includes(q));
 const openCount=markets.filter(m=>m.status==='OPEN').length;
 if($('#marketCount'))$('#marketCount').textContent=String(openCount).padStart(2,'0');
 if($('#heroMarketCount'))$('#heroMarketCount').textContent=$('#marketCount')?.textContent||'CX';
 const token=++marketRenderToken;
 host.replaceChildren();
 if(!list.length){host.innerHTML='<div class="empty"><b>No markets found</b><small>Try a different search or category.</small></div>';return;}
 const cards=list.map(m=>`<article class="market-card"><div class="market-card-top"></div><div class="market-card-body"><div class="market-tags"><span class="category">${esc(m.category.toUpperCase())}${m.section?` · ${m.section==='Department'&&m.college?esc(m.college)+' · ':''}${esc(m.scope||m.section)}${m.position?' · '+esc(m.position):''}`:''}</span><span class="status-open">${esc(m.status)}</span></div><h3>${esc(m.question)}</h3><p class="market-desc">${esc(m.desc||'')}</p><div class="market-bottom"><span class="close-time">CLOSES<b>${new Date(m.close).toLocaleString('en-NG',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</b></span><div class="market-probs"><span class="prob-pill y">YES ${Math.round(m.yes*100)}%</span><span class="prob-pill n">NO ${Math.round(Number(m.no??m.no_price??(1-m.yes))*100)}%</span></div></div><div class="card-actions"><button class="btn yes-btn ${marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='YES')?'slip-picked':''}" data-trade="${esc(m.id)}" data-side="YES">${marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='YES')?'✓ SELECTED · ':''}YES · ${Number(m.yes).toFixed(2)}</button><button class="btn no-btn ${marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='NO')?'slip-picked':''}" data-trade="${esc(m.id)}" data-side="NO">${marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='NO')?'✓ SELECTED · ':''}NO · ${Number(m.no??m.no_price??(1-Number(m.yes))).toFixed(2)}</button></div><button class="details-link" data-details="${esc(m.id)}">Market rules &amp; details ↗</button></div></article>`);
 let index=0;
 const appendBatch=()=>{
  if(token!==marketRenderToken)return;
  const fragment=document.createDocumentFragment();
  const stop=Math.min(index+18,cards.length);
  for(;index<stop;index++){
   const template=document.createElement('template');template.innerHTML=cards[index];
   if(template.content.firstElementChild)fragment.append(template.content.firstElementChild);
  }
  host.append(fragment);
  if(index<cards.length)requestAnimationFrame(appendBatch);
 };
 requestAnimationFrame(appendBatch);
 if(!host.dataset.eventsBound){
  host.dataset.eventsBound='true';
  host.addEventListener('click',e=>{
   const trade=e.target.closest('[data-trade]');
   if(trade&&host.contains(trade)){
    const m=markets.find(x=>String(x.id)===String(trade.dataset.trade));
    const side=trade.dataset.side;
    if(!m||m.status!=='OPEN'){toast('This market is not open for selection.');return;}
    const idx=marketSlip.findIndex(x=>String(x.marketId)===String(m.id));
    if(idx>=0){if(marketSlip[idx].side===side)marketSlip.splice(idx,1);else marketSlip[idx]={marketId:m.id,question:m.question,side,price:side==='YES'?Number(m.yes):Number(m.no??m.no_price??(1-Number(m.yes))),category:m.category};}
    else marketSlip.push({marketId:m.id,question:m.question,side,price:side==='YES'?Number(m.yes):Number(m.no??m.no_price??(1-Number(m.yes))),category:m.category});
    updateMarketCards();renderSlip();return;
   }
   const details=e.target.closest('[data-details]');
   if(details&&host.contains(details))openDetails(details.dataset.details);
  });
 }
 if($('#tickerTrack'))$('#tickerTrack').innerHTML=markets.slice(0,6).map(m=>`<span>${esc(m.question.slice(0,48))} <b>YES ${Math.round(m.yes*100)}%</b></span>`).join('');
 const ec=$('#electionMarketCount');if(ec)ec.textContent=`${markets.filter(m=>m.category==='Campus Elections').length} ELECTION MARKETS`;
}
function renderLiteraryNight(){const host=$('#literaryCollegeOptions');if(!host)return;host.innerHTML=literaryMarkets.map(m=>`<div class="literary-option"><div class="literary-actions"><button class="btn literary-yes" data-trade="${m.id}" data-side="YES">YES</button><button class="btn literary-no" data-trade="${m.id}" data-side="NO">NO</button></div><div class="literary-college"><b>${esc(m.question.replace('Will ','').replace(' win the Literary Night?',''))}</b><small>YES ${Math.round(m.yes*100)}% · NO ${Math.round(Number(m.no??m.no_price??(1-m.yes))*100)}%</small></div></div>`).join('');$$('#literaryCollegeOptions [data-trade]').forEach(b=>b.onclick=()=>openTrade(b.dataset.trade,b.dataset.side));}
function updateMarketCards(){
  const host=$('#marketGrid');
  if(host){
    host.querySelectorAll('.market-card').forEach(card=>{
      const yesBtn=card.querySelector('[data-trade][data-side="YES"]');
      const noBtn=card.querySelector('[data-trade][data-side="NO"]');
      const id=yesBtn?.dataset.trade||noBtn?.dataset.trade;
      if(!id)return;
      const m=markets.find(x=>String(x.id)===String(id));
      if(!m)return;
      const yes=Number(m.yes),no=Number(m.no??m.no_price??(1-yes));
      const yPill=card.querySelector('.prob-pill.y'),nPill=card.querySelector('.prob-pill.n');
      if(yPill)yPill.textContent=`YES ${Math.round(yes*100)}%`;
      if(nPill)nPill.textContent=`NO ${Math.round(no*100)}%`;
      if(yesBtn){const picked=marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='YES');yesBtn.classList.toggle('slip-picked',picked);yesBtn.textContent=`${picked?'✓ SELECTED · ':''}YES · ${yes.toFixed(2)}`;}
      if(noBtn){const picked=marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='NO');noBtn.classList.toggle('slip-picked',picked);noBtn.textContent=`${picked?'✓ SELECTED · ':''}NO · ${no.toFixed(2)}`;}
    });
  }
    if(lit){
    lit.querySelectorAll('.literary-option').forEach(opt=>{
      const id=opt.querySelector('[data-trade]')?.dataset.trade;
      const m=id&&markets.find(x=>String(x.id)===String(id));
      const sm=opt.querySelector('.literary-college small');
      if(m&&sm){const no=Number(m.no??m.no_price??(1-m.yes));sm.textContent=`YES ${Math.round(m.yes*100)}% · NO ${Math.round(no*100)}%`;}
    });
  }
  if($('#tickerTrack'))$('#tickerTrack').innerHTML=markets.slice(0,6).map(m=>`<span>${esc(m.question.slice(0,48))} <b>YES ${Math.round(m.yes*100)}%</b></span>`).join('');
  syncLandingSlipPrices();
}
window.updateMarketCards=updateMarketCards;
let chartAnimationFrame=null, chartSeriesCache={};
function chartSeries(m,side){let key=m.id+'-'+side;if(chartSeriesCache[key])return chartSeriesCache[key];let history={};try{history=JSON.parse(localStorage.getItem('campusXMarketPriceHistory')||'{}')}catch{}let arr=(history[m.id]||[]).map(point=>Number(side==='YES'?(point.yes??point.price):(point.no??point.noPrice??(1-Number(point.price))))).filter(Number.isFinite);let base=side==='YES'?Number(m.yes):Number(m.no??m.no_price??(1-Number(m.yes)));if(!arr.length)arr=[base];while(arr.length<6){const prev=arr[0];const step=((arr.length%2===0?1:-1)*(0.008+((arr.length*7)%5)*0.004));arr.unshift(Math.min(0.95,Math.max(0.05,Number((prev+step).toFixed(4)))));}arr=arr.slice(-22);chartSeriesCache[key]=arr;return arr}
function drawMarketChart(m,side,animate=true){let canvas=$('#marketFluctuationChart');if(!canvas)return;let ctx=canvas.getContext('2d'),rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2),w=Math.max(260,rect.width),h=Math.max(130,rect.height);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);let values=chartSeries(m,side),start=performance.now(),duration=animate?850:0,lastPaint=0;const render=now=>{if(!canvas.isConnected||!$('#tradeModal')?.classList.contains('show')){chartAnimationFrame=null;return}if(now-lastPaint<35){chartAnimationFrame=requestAnimationFrame(render);return}lastPaint=now;let t=duration?Math.min(1,(now-start)/duration):1,eased=1-Math.pow(1-t,3),count=Math.max(2,Math.ceil(values.length*eased)),shown=values.slice(0,count);let pad={l:8,r:8,t:12,b:12},min=Math.max(0,Math.min(...values)-.07),max=Math.min(1,Math.max(...values)+.07);if(max-min<.12){min=Math.max(0,min-.05);max=Math.min(1,max+.05)}let x=i=>pad.l+(w-pad.l-pad.r)*(i/(values.length-1)),y=v=>pad.t+(h-pad.t-pad.b)*(1-(v-min)/(max-min));ctx.clearRect(0,0,w,h);ctx.strokeStyle='#edf2ed';ctx.lineWidth=1;for(let j=0;j<4;j++){let yy=pad.t+(h-pad.t-pad.b)*j/3;ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke()}if(shown.length>1){const last=shown.length-1,latestUp=shown[last]>=shown[last-1],trendColor=latestUp?'#24834d':'#dc4545';let grad=ctx.createLinearGradient(0,pad.t,0,h);grad.addColorStop(0,'rgba(36,131,77,.12)');grad.addColorStop(1,'rgba(255,255,255,0)');ctx.beginPath();shown.forEach((v,i)=>i?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v)));ctx.lineTo(x(last),h-pad.b);ctx.lineTo(x(0),h-pad.b);ctx.closePath();ctx.fillStyle=grad;ctx.fill();ctx.lineWidth=2.7;ctx.lineJoin='round';ctx.lineCap='round';for(let i=1;i<shown.length;i++){ctx.beginPath();ctx.moveTo(x(i-1),y(shown[i-1]));ctx.lineTo(x(i),y(shown[i]));ctx.strokeStyle=shown[i]>=shown[i-1]?'#24834d':'#dc4545';ctx.stroke()}ctx.beginPath();ctx.arc(x(last),y(shown[last]),4,0,Math.PI*2);ctx.fillStyle=trendColor;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();$('#chartCurrentPrice').style.color=trendColor;$('#chartCurrentPrice').title=latestUp?'Latest recorded market movement increased':'Latest recorded market movement decreased'}if(t<1)chartAnimationFrame=requestAnimationFrame(render);else chartAnimationFrame=null};if(chartAnimationFrame)cancelAnimationFrame(chartAnimationFrame);if(duration)chartAnimationFrame=requestAnimationFrame(render);else render(start)}
function updateMarketChart(animate=true){if(!activeMarket||!$('#tradeModal')?.classList.contains('show'))return;let side=outcome,yes=Number(activeMarket.yes),no=Number(activeMarket.no??activeMarket.no_price??(1-yes)),price=side==='YES'?yes:no;if($('#yesPrice'))$('#yesPrice').textContent='₦'+yes.toFixed(2);if($('#noPrice'))$('#noPrice').textContent='₦'+no.toFixed(2);if($('#yesProb'))$('#yesProb').textContent=Math.round(yes*100)+'% displayed price';if($('#noProb'))$('#noProb').textContent=Math.round(no*100)+'% displayed price';updateEstimate();$('#chartTitle').textContent=side+' price movement';$('#chartCurrentPrice').textContent='₦'+price.toFixed(2);$('#chartSelectedSide').textContent=side;drawMarketChart(activeMarket,side,animate)}
// Multi-market selection slip and payment review
let landingSlipMode='combined';
function syncLandingSlipPrices(){
 if(!marketSlip.length)return;
 marketSlip.forEach(x=>{
  const m=markets.find(mk=>String(mk.id)===String(x.marketId));
  if(m){x.price=x.side==='YES'?Number(m.yes):Number(m.no??m.no_price??(1-Number(m.yes)));x.question=m.question;}
 });
 if(document.getElementById('cxSlipFloat'))calcLandingSlip();
}
function ensureSlipUI(){
 if(document.getElementById('cxSlipFloat'))return;
 const float=document.createElement('button');
 float.id='cxSlipFloat';float.type='button';float.className='cx-slip-float';
 float.innerHTML='<span class="cx-slip-icon">▤</span><span><b>Payment slip</b><small id="cxSlipCount">0 selections</small></span><strong id="cxSlipFloatTotal">₦0</strong>';
 document.body.appendChild(float);
 float.onclick=openSlip;
 const modal=document.createElement('div');
 modal.id='cxSlipModal';modal.className='cx-slip-backdrop';
 modal.innerHTML=`<section class="cx-slip-panel" role="dialog" aria-modal="true" aria-labelledby="cxSlipTitle"><div class="cx-slip-head"><div><span class="eyebrow">PREDICTION &amp; PAYMENT SLIP</span><h2 id="cxSlipTitle">Market slip</h2><div class="cx-slip-head-meta"><span class="cx-slip-live"><i></i> Live listing odds</span></div></div><div class="cx-slip-head-acts"><button type="button" class="cx-slip-clear" id="cxSlipClearBtn">Clear all</button><button class="cx-slip-close" type="button" aria-label="Close">×</button></div></div><div class="cx-slip-scroll"><div class="cx-slip-modes" id="cxSlipModeGroup" role="group" aria-label="Calculation mode"><button type="button" class="active" data-cx-slip-mode="combined"><span>Combined multi</span><small>All odds multiplied</small></button><button type="button" data-cx-slip-mode="singles"><span>All markets (singles)</span><small>Sum of each market</small></button></div><div id="cxSlipItems" class="cx-slip-items"></div><div class="cx-slip-stake"><label for="cxSlipStake"><span id="cxSlipStakeLabel">Total stake (₦)</span><span id="cxSlipStakeHint">Combined slip</span></label><div class="cx-slip-stake-box"><span>₦</span><input id="cxSlipStake" type="number" min="100" step="50" value="1000"></div><div class="cx-slip-presets" id="cxSlipPresets"><button type="button" data-cx-preset="500">₦500</button><button type="button" data-cx-preset="1000">₦1,000</button><button type="button" data-cx-preset="2500">₦2,500</button><button type="button" data-cx-preset="5000">₦5,000</button><button type="button" data-cx-preset="10000">₦10,000</button></div></div><div class="cx-slip-totals"><div class="cx-slip-grid"><div class="cx-slip-cell"><small id="cxSlipOddsLbl">Combined odds</small><strong id="cxSlipMultiplier">1.00×</strong></div><div class="cx-slip-cell"><small>Total stake outlay</small><strong id="cxSlipOutlay">₦0</strong></div><div class="cx-slip-cell"><small>Selections</small><strong id="cxSlipSelCount">0 markets</strong></div><div class="cx-slip-cell"><small>Potential net profit</small><strong id="cxSlipProfit" style="color:#11834f">₦0.00</strong></div></div><div class="cx-slip-hero-ret"><div><small id="cxSlipRetLbl">CALCULATED TOTAL EARNINGS</small></div><strong id="cxSlipReturn">₦0.00</strong></div><div class="cx-slip-compare" id="cxSlipCompare"></div></div><button class="btn btn-primary full" id="cxProceedPayment" type="button">Proceed to Dashboard Slip</button><p class="cx-slip-note">Odds and potential earnings recalculate live from the current market listing.</p></div></section>`;
 document.body.appendChild(modal);
 modal.querySelector('.cx-slip-close').onclick=()=>modal.classList.remove('show');
 modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('show')});
 $('#cxSlipStake').addEventListener('input',calcLandingSlip);
 $('#cxSlipClearBtn').onclick=()=>{marketSlip=[];updateMarketCards();renderSlip();};
 $('#cxSlipModeGroup').onclick=e=>{const b=e.target.closest('[data-cx-slip-mode]');if(!b)return;landingSlipMode=b.dataset.cxSlipMode==='singles'?'singles':'combined';renderSlip();};
 $('#cxSlipPresets').onclick=e=>{const b=e.target.closest('[data-cx-preset]');if(!b)return;$('#cxSlipStake').value=Number(b.dataset.cxPreset||1000);calcLandingSlip();};
 $('#cxProceedPayment').onclick=proceedSlipPayment;
}
function slipMultiplier(){return marketSlip.reduce((v,x)=>v*(1/Math.max(0.01,Number(x.price||0.5))),1)}
function calcLandingSlip(){
 if(!document.getElementById('cxSlipFloat'))return;
 const count=marketSlip.length,stake=Math.max(0,Number($('#cxSlipStake').value)||0);
 const mult=count?slipMultiplier():1;
 const oddsList=marketSlip.map(x=>1/Math.max(0.01,Number(x.price||0.5)));
 const oddsSum=oddsList.reduce((a,b)=>a+b,0);
 const combinedRet=count?stake*mult:0;
 const singlesRet=oddsList.reduce((sum,o)=>sum+stake*o,0);
 const isSingles=landingSlipMode==='singles';
 const totalOutlay=isSingles?stake*count:(count?stake:0);
 const totalRet=isSingles?singlesRet:combinedRet;
 const netProfit=Math.max(0,totalRet-totalOutlay);
 $('#cxSlipCount').textContent=`${count} selection${count===1?'':'s'}`;
 $('#cxSlipFloatTotal').textContent=fmt(totalRet);
 $('#cxSlipFloat').classList.toggle('visible',count>0);
 marketSlip.forEach((x,i)=>{
  const card=document.querySelector(`[data-cx-slip-card="${i}"]`);
  if(!card)return;
  const o=1/Math.max(0.01,Number(x.price||0.5));
  const oEl=card.querySelector('[data-cx-leg-odds]');if(oEl)oEl.textContent=o.toFixed(2)+'×';
  const pEl=card.querySelector('[data-cx-leg-price]');if(pEl)pEl.textContent=`₦${Number(x.price).toFixed(2)} (${Math.round(Number(x.price)*100)}%)`;
  const eEl=card.querySelector('[data-cx-leg-est]');if(eEl)eEl.innerHTML=`Est. <b>${fmt(stake*o)}</b>`;
 });
 if($('#cxSlipStakeLabel'))$('#cxSlipStakeLabel').textContent=isSingles?'Stake per market (₦)':'Total stake (₦)';
 if($('#cxSlipStakeHint'))$('#cxSlipStakeHint').textContent=isSingles?`${count} market${count===1?'':'s'} separately`:'Combined slip';
 if($('#cxSlipOddsLbl'))$('#cxSlipOddsLbl').textContent=isSingles?'Total odds (sum / avg)':'Combined odds';
 if($('#cxSlipMultiplier'))$('#cxSlipMultiplier').textContent=isSingles?(count?`${oddsSum.toFixed(2)}× sum · ${(oddsSum/count).toFixed(2)}× avg`:'0.00×'):(count?mult.toFixed(2)+'×':'1.00×');
 if($('#cxSlipOutlay'))$('#cxSlipOutlay').textContent=isSingles&&count>1?`${fmt(totalOutlay)} (${count} × ${fmt(stake)})`:fmt(totalOutlay);
 if($('#cxSlipSelCount'))$('#cxSlipSelCount').textContent=`${count} market${count===1?'':'s'}`;
 if($('#cxSlipRetLbl'))$('#cxSlipRetLbl').textContent=isSingles?'ALL MARKETS TOTAL EARNINGS (SINGLES)':'CALCULATED TOTAL EARNINGS (COMBINED)';
 $('#cxSlipReturn').textContent=fmt(totalRet);
 $('#cxSlipProfit').textContent='+'+fmt(netProfit);
 if($('#cxSlipCompare')){
  $('#cxSlipCompare').textContent=count>1?(isSingles?`Combined multi-pick option: ${mult.toFixed(2)}× odds → ${fmt(combinedRet)}`:`All ${count} markets as singles (${fmt(stake)} each = ${fmt(stake*count)} outlay): ${fmt(singlesRet)} total earnings.`):(count===1?`Single market selection · ${oddsSum.toFixed(2)}× live listing odds.`:'');
 }
 const btn=$('#cxProceedPayment');
 if(btn){btn.disabled=!count;btn.textContent=count?(user?`Continue to Dashboard · ${fmt(totalOutlay)}`:`Sign up to place · ${fmt(totalOutlay)}`):'Select markets to continue';}
}
function renderSlip(){
 ensureSlipUI();
 syncLandingSlipPrices();
 if($('#cxSlipModeGroup'))$('#cxSlipModeGroup').querySelectorAll('[data-cx-slip-mode]').forEach(b=>b.classList.toggle('active',b.dataset.cxSlipMode===landingSlipMode));
 const stake=Math.max(0,Number($('#cxSlipStake').value)||0);
 $('#cxSlipItems').innerHTML=marketSlip.length?marketSlip.map((x,i)=>{
  const o=1/Math.max(0.01,Number(x.price||0.5));
  const isYes=String(x.side||'YES').toUpperCase()==='YES';
  return `<article class="cx-slip-item" data-cx-slip-card="${i}"><div class="cx-slip-item-top"><div class="cx-slip-badges"><span class="cx-slip-cat">${esc(x.category||'Market')}</span><span class="cx-slip-side ${isYes?'yes':'no'}">${esc(x.side)}</span></div><div class="cx-slip-acts"><button type="button" class="cx-slip-flip" data-cx-flip="${i}">Switch to ${isYes?'NO':'YES'}</button><button type="button" class="cx-slip-item-del" data-slip-remove="${i}" aria-label="Remove selection">×</button></div></div><b class="cx-slip-q">${esc(x.question)}</b><div class="cx-slip-item-meta"><div><strong data-cx-leg-odds>${o.toFixed(2)}×</strong> · <span data-cx-leg-price>₦${Number(x.price).toFixed(2)} (${Math.round(Number(x.price)*100)}%)</span></div><div class="cx-slip-item-est" data-cx-leg-est>Est. <b>${fmt(stake*o)}</b></div></div></article>`;
 }).join(''):'<p class="cx-slip-empty">No markets selected yet. Choose YES or NO on any market listing to calculate odds and earnings.</p>';
 $$('[data-slip-remove]').forEach(b=>b.onclick=()=>{marketSlip.splice(Number(b.dataset.slipRemove),1);updateMarketCards();renderSlip()});
 $$('[data-cx-flip]').forEach(b=>b.onclick=()=>{const x=marketSlip[Number(b.dataset.cxFlip)];if(!x)return;const m=markets.find(mk=>String(mk.id)===String(x.marketId));x.side=x.side==='YES'?'NO':'YES';if(m)x.price=x.side==='YES'?Number(m.yes):Number(m.no??m.no_price??(1-Number(m.yes)));updateMarketCards();renderSlip();});
 calcLandingSlip();
}
function openSlip(){ensureSlipUI();renderSlip();$('#cxSlipModal').classList.add('show')}
function proceedSlipPayment(){if(!marketSlip.length)return toast('Select at least one market first.');const stake=Number($('#cxSlipStake').value);if(!Number.isFinite(stake)||stake<100)return toast('Enter a stake of at least ₦100.');localStorage.setItem('campusXPendingSlip',JSON.stringify({stake,mode:landingSlipMode,selections:marketSlip,createdAt:new Date().toISOString()}));if(!user){$('#cxSlipModal').classList.remove('show');openAuth('signup');return toast('Sign in or create an account to place your saved slip.');}$('#cxSlipModal').classList.remove('show');window.location.href='dashboard.html';}
ensureSlipUI();renderSlip();
function openTrade(id,side='YES'){let m=markets.find(x=>x.id===id);if(!m||m.status!=='OPEN'){toast('This market is not open for trading.');return}if(new Date(m.close)<=new Date()){toast('This market has passed its closing time.');return}activeMarket=m;outcome=side;$('#tradeQuestion').textContent=m.question;$('#tradeMeta').textContent=`${m.category} · ${closeLabel(m.close)}`;$('#yesPrice').textContent='₦'+Number(m.yes).toFixed(2);$('#noPrice').textContent='₦'+Number(m.no??m.no_price??(1-m.yes)).toFixed(2);$('#yesProb').textContent=Math.round(m.yes*100)+'% displayed price';$('#noProb').textContent=Math.round(Number(m.no??m.no_price??(1-m.yes))*100)+'% displayed price';$$('[data-outcome]').forEach(b=>b.classList.toggle('selected',b.dataset.outcome===side));updateEstimate();show('tradeModal');requestAnimationFrame(()=>updateMarketChart())}
function updateEstimate(){if(!activeMarket)return;let amount=Math.max(0,Number($('#tradeAmount').value)||0),price=outcome==='YES'?Number(activeMarket.yes):Number(activeMarket.no??activeMarket.no_price??(1-Number(activeMarket.yes))),shares=price?amount/price:0,payout=shares;$('#sharesEstimate').textContent=shares.toLocaleString('en-NG',{maximumFractionDigits:2});$('#payoutEstimate').textContent=fmt(payout);$('#profitEstimate').textContent=fmt(Math.max(0,payout-amount))}
$$('[data-outcome]').forEach(b=>b.onclick=()=>{outcome=b.dataset.outcome;$$('[data-outcome]').forEach(x=>x.classList.toggle('selected',x===b));updateEstimate();updateMarketChart()});$('#tradeAmount').oninput=updateEstimate;window.addEventListener('resize',()=>{if(activeMarket&&$('#tradeModal')?.classList.contains('show'))drawMarketChart(activeMarket,outcome,false)});window.addEventListener('storage',e=>{if(e.key==='campusXMarkets'||e.key==='campusXMarketPriceHistory'){try{const latest=JSON.parse(localStorage.getItem('campusXMarkets')||'[]');if(latest.length){const prevIds=markets.map(m=>String(m.id)).join(',');const nextIds=latest.map(m=>String(m.id)).join(',');markets.splice(0,markets.length,...latest);if(prevIds!==nextIds||!$('#marketGrid')?.querySelector('.market-card'))renderMarkets();else updateMarketCards();if(activeMarket){activeMarket=markets.find(m=>String(m.id)===String(activeMarket.id))||activeMarket;chartSeriesCache={};if($('#tradeModal')?.classList.contains('show'))updateMarketChart(false)}}}catch{}}});
function openDetails(id){let m=markets.find(x=>x.id===id);activeMarket=m;$('#detailQuestion').textContent=m.question;$('#detailMeta').innerHTML=`<span>${esc(m.category)}</span><span>${esc(m.status)}</span><span>${closeLabel(m.close)}</span>`;$('#detailCriteria').textContent=m.criteria;$('#detailSource').textContent=m.source;$('#detailStatus').textContent=m.status;$('#detailTrade').disabled=m.status!=='OPEN';$('#detailTrade').onclick=()=>{hide('detailModal');openTrade(id)};show('detailModal')}
function renderWallet(){localStorage.setItem('campusXWalletBalance',String(wallet));localStorage.setItem('campusXPositions',JSON.stringify(positions));localStorage.setItem('campusXTransactions',JSON.stringify(tx));let committed=positions.filter(p=>p.status==='OPEN').reduce((s,p)=>s+p.cost,0);if($('#topBalance'))$('#topBalance').textContent=fmt(wallet);if($('#walletBalance'))$('#walletBalance').textContent=fmt(wallet);if($('#landingModalBal'))$('#landingModalBal').textContent=fmt(wallet);if($('#dashWalletBalance'))$('#dashWalletBalance').textContent=fmt(wallet);if($('#dashBalance'))$('#dashBalance').textContent=fmt(wallet);if($('#dashOpen'))$('#dashOpen').textContent=positions.filter(p=>p.status==='OPEN').length;if($('#dashReturns'))$('#dashReturns').textContent=fmt(positions.filter(p=>p.status==='WON').reduce((s,p)=>s+p.payout-p.cost,0));if($('#pendingBalance'))$('#pendingBalance').textContent=fmt(pending);if($('#committedBalance'))$('#committedBalance').textContent=fmt(committed);if($('#portfolioValue'))$('#portfolioValue').textContent=fmt(wallet+committed+pending);if($('#openPositions'))$('#openPositions').textContent=positions.filter(p=>p.status==='OPEN').length;if($('#realisedReturns'))$('#realisedReturns').textContent=fmt(positions.filter(p=>p.status==='WON').reduce((s,p)=>s+p.payout-p.cost,0));const gw=window.CAMPUSX_PAYMENTS;const gwConnected=Boolean(gw&&gw.enabled&&gw.provider);[$('#landingGatewayPill'),$('#landingModalGwPill')].forEach(p=>{if(!p)return;p.classList.toggle('connected',gwConnected);p.textContent=gwConnected?`Gateway: ${gw.provider}`:'Gateway: Awaiting provider';});if($('#transactionList'))$('#transactionList').innerHTML=tx.slice().reverse().slice(0,6).map(t=>`<div class="transaction"><span class="${t.amount<0?'debit':''}">${t.amount<0?'−':'＋'}</span><div><b>${esc(t.label)}</b><small>${esc(t.detail)}</small></div><strong class="${t.amount<0?'debit':''}">${t.amount<0?'− ':'＋'}${fmt(Math.abs(t.amount))}</strong></div>`).join('')||'<small>No wallet activity yet.</small>';renderPositions();renderDashboardWallet()}
let walletRequests=(()=>{try{return JSON.parse(localStorage.getItem('campusXWalletRequests')||'[]')}catch{return []}})();
function persistWalletRequests(){localStorage.setItem('campusXWalletRequests',JSON.stringify(walletRequests))}
function renderDashboardWallet(){let host=$('#dashWalletTransactions');if(!host)return;let items=[...tx.map(t=>({...t,status:'Completed',kind:t.amount<0?'Debit':'Credit'})),...walletRequests].sort((a,b)=>new Date(b.date)-new Date(a.date));host.innerHTML=items.length?items.map(t=>`<div class="wallet-history-row"><div class="wallet-history-icon ${t.kind==='Withdrawal'?'out':'in'}">${t.kind==='Withdrawal'?'↗':t.kind==='Deposit'?'↓':t.amount<0?'↗':'↓'}</div><div class="wallet-history-desc"><b>${esc(t.label)}</b><small>${esc(t.detail||'Wallet activity')} · ${new Date(t.date).toLocaleString('en-NG',{dateStyle:'medium',timeStyle:'short'})}</small></div><div class="wallet-history-meta"><b>${t.amount?fmt(Math.abs(t.amount)):'—'}</b><small class="request-status ${t.status==='Pending'?'pending':'complete'}">${esc(t.status||'Completed')}</small></div></div>`).join(''):'<div class="empty"><b>No wallet transactions yet</b><small>Your deposit and withdrawal activity will appear here.</small></div>'}
function updateDepositInfo(){let method=$('#depositMethod')?.value,info=$('#depositMethodInfo');if(!info)return;const messages={bank:'A unique bank transfer reference and receiving account will be generated after a payment provider is connected.',card:'Card payments will be securely handled by a payment provider. Do not enter card details until secure payment processing is activated.',ussd:'A USSD payment code will be generated by the payment provider after integration.'};info.textContent=messages[method]||messages.bank}
$('#depositMethod')?.addEventListener('change',updateDepositInfo);
$('#dashDepositForm')?.addEventListener('submit',e=>{e.preventDefault();if(!user){toast('Sign in to manage your wallet.');return}let amount=Number($('#depositAmount').value),method=$('#depositMethod').value;if(!Number.isFinite(amount)||amount<100)return toast('Minimum deposit request is ₦100.');let label='Deposit request';let detail=({bank:'Bank transfer',card:'Debit / credit card',ussd:'USSD'})[method];walletRequests.push({id:crypto.randomUUID(),label,detail,amount,status:'Pending',kind:'Deposit',date:new Date().toISOString()});persistWalletRequests();renderDashboardWallet();e.target.reset();updateDepositInfo();toast('Deposit request saved. Payment processing requires an active verified provider.')});
$('#dashWithdrawForm')?.addEventListener('submit',e=>{e.preventDefault();if(!user){toast('Sign in to manage your wallet.');return}let amount=Number($('#withdrawAmount').value),bank=$('#payoutBank').value,name=$('#payoutName').value.trim(),account=$('#payoutAccount').value.trim();if(!Number.isFinite(amount)||amount<100)return toast('Minimum withdrawal request is ₦100.');if(amount>wallet)return toast('Withdrawal exceeds your available balance.');if(!/^[0-9]{10}$/.test(account))return toast('Enter a valid 10-digit account number.');if($('#savePayoutDetails').checked){localStorage.setItem('campusXPayoutDetails',JSON.stringify({bank,name,account}));}walletRequests.push({id:crypto.randomUUID(),label:'Withdrawal request',detail:`${bank} · ${name} · ****${account.slice(-4)}`,amount,status:'Pending',kind:'Withdrawal',date:new Date().toISOString()});persistWalletRequests();renderDashboardWallet();e.target.reset();toast('Withdrawal request recorded as pending. No payout was sent.')});
function openProfileDashboard(){if(!user){openAuth('login');return}window.location.href='dashboard.html#profile'}
$('#accountChip')?.addEventListener('click',e=>{if(e.target.closest('#logoutBtn'))return;openProfileDashboard()});
$('#accountChip')?.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.target.closest('#logoutBtn')){e.preventDefault();openProfileDashboard()}});
function renderPositions(){let list=positions.filter(p=>posFilter==='All'||(posFilter==='Open'?p.status==='OPEN':p.status!=='OPEN'));$('#positionsList').innerHTML=list.length?list.map(p=>`<div class="position-item"><div class="position-left"><span class="side-badge ${p.side.toLowerCase()}">${p.side}</span><div><b>${esc(p.question)}</b><small>${p.shares.toFixed(2)} shares · Cost ${fmt(p.cost)} · ${p.status}</small></div></div><div class="position-right"><b>${p.status==='OPEN'?'Potential ':''}${fmt(p.status==='OPEN'?p.payout:p.settledPayout||0)}</b><small>${p.status==='OPEN'?'Potential gross payout':'Settled payout'}</small></div></div>`).join(''):'<div class="empty"><span>◈</span><b>No positions here</b><small>Your market positions will appear here.</small></div>'}
function authTab(t){
  const login=t==='login';
  $$('[data-auth]').forEach(b=>b.classList.toggle('selected',b.dataset.auth===t));
  $('#signupFields').classList.toggle('hidden',login);
  const nameInput = $('#signupFields input');
  if(nameInput) {
    nameInput.required = !login;
    nameInput.disabled = login;
  }
  $('#forgotPasswordBtn')?.classList.toggle('hidden',!login);
  $('#authTitle').textContent=login?'Welcome back':'Create your account';
  $('#authText').textContent=login?'Sign in to continue to your CampusX dashboard.':'Join CampusX and explore campus markets.';
  $('#authSubmit').textContent=login?'Sign in':'Create account';
  const pass=$('#authForm [name=password]');
  if(pass){
    pass.autocomplete=login?'current-password':'new-password';
    pass.minLength=login?1:6;
    pass.placeholder=login?'Enter your password':'At least 6 characters';
  }
}
const eyeOpenSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const eyeOffSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a21.77 21.77 0 0 1 5.06-5.94M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 7 10 7a21.8 21.8 0 0 1-3.16 4.19M14.12 14.12a3 3 0 1 1-4.24-4.24M3 3l18 18"/></svg>';
function togglePasswordField(btn,inp){
  if(!btn||!inp)return;
  const showPass=inp.type==='password';
  inp.type=showPass?'text':'password';
  inp.setAttribute('type',showPass?'text':'password');
  btn.setAttribute('aria-pressed',String(showPass));
  btn.setAttribute('aria-label',showPass?'Hide password':'Show password');
  btn.innerHTML=showPass?eyeOffSvg:eyeOpenSvg;
}
function bindPasswordToggle(btnId,inputId){
  const btn=document.getElementById(String(btnId||'').replace(/^#/,''));
  const inp=document.getElementById(String(inputId||'').replace(/^#/,''));
  if(!btn||!inp||btn.dataset.toggleBound)return;
  btn.dataset.toggleBound='1';
  if(!btn.dataset.passwordTarget)btn.dataset.passwordTarget=inp.id;
  btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();togglePasswordField(btn,inp);});
}
document.addEventListener('click',e=>{
  const btn=e.target.closest?.('.password-toggle[data-password-target]');
  if(!btn||btn.dataset.toggleBound)return;
  const inp=document.getElementById(btn.dataset.passwordTarget);
  if(inp){e.preventDefault();e.stopPropagation();togglePasswordField(btn,inp);}
});
bindPasswordToggle('togglePasswordBtn','authPasswordInput');
bindPasswordToggle('toggleNewPasswordBtn','resetNewPassword');
bindPasswordToggle('toggleConfirmPasswordBtn','resetConfirmPassword');
let forgotResetTarget='';
function showForgotStep(step='request'){
  const req=$('#forgotStepRequest'), sent=$('#forgotStepSent'), err=$('#forgotErrorMsg');
  if(req)req.classList.toggle('hidden',step!=='request');
  if(sent)sent.classList.toggle('hidden',step!=='sent');
  if(err){err.textContent='';err.classList.add('hidden');}
}
$('#forgotPasswordBtn')?.addEventListener('click',()=>{
  const email=$('#authForm [name=email]')?.value?.trim()||'';
  if($('#forgotEmailInput')&&email)$('#forgotEmailInput').value=email;
  showForgotStep('request');
  hide('authModal');
  show('forgotPasswordModal');
});
$('#forgotBackToLogin')?.addEventListener('click',()=>{hide('forgotPasswordModal');openAuth('login')});
$('#forgotSentBackToLogin')?.addEventListener('click',()=>{hide('forgotPasswordModal');openAuth('login')});
async function sendPasswordResetEmail(email){
  const api=await window.CampusXBackendReady;
  if(api?.resetPassword) await api.resetPassword(email);
  else if(api?.requestPasswordReset) await api.requestPasswordReset(email);
}
$('#forgotPasswordForm')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const email=String($('#forgotEmailInput')?.value||'').trim().toLowerCase();
  const errEl=$('#forgotErrorMsg');
  if(errEl){errEl.textContent='';errEl.classList.add('hidden');}
  if(!email)return toast('Enter your email address.');
  const btn=$('#forgotSubmit');
  const label=btn?.textContent||'Send reset link';
  if(btn){btn.disabled=true;btn.textContent='Sending…'}
  try{
    await sendPasswordResetEmail(email);
    forgotResetTarget=email;
    if($('#forgotSentAddress'))$('#forgotSentAddress').textContent=email;
    showForgotStep('sent');
    toast('Reset link sent! Open the link in your email to set your new password.');
  }catch(err){
    if(errEl){errEl.textContent=err?.message||'Could not send reset link. Please check your email and try again.';errEl.classList.remove('hidden');}
    toast(err?.message||'Could not send reset link.');
  }finally{
    if(btn){btn.disabled=false;btn.textContent=label}
  }
});
$('#forgotResendBtn')?.addEventListener('click',async e=>{
  const btn=e.currentTarget;
  if(!forgotResetTarget)return;
  btn.disabled=true;
  const orig=btn.textContent;
  btn.textContent='Sending…';
  try{
    await sendPasswordResetEmail(forgotResetTarget);
    toast('Reset email sent again. Open the link to set your new password.');
    setTimeout(()=>{btn.disabled=false;btn.textContent=orig;},30000);
  }catch(err){
    toast(err?.message||'Could not resend reset link.');
    btn.disabled=false;
    btn.textContent=orig;
  }
});
window.CampusXPasswordRecovery=()=>{
  const errEl=$('#resetErrorMsg');
  if(errEl){errEl.textContent='';errEl.classList.add('hidden');}
  hide('authModal');hide('forgotPasswordModal');show('resetPasswordModal');
};
$('#resetRequestNewLink')?.addEventListener('click',()=>{
  hide('resetPasswordModal');
  showForgotStep('request');
  show('forgotPasswordModal');
});
$('#resetPasswordForm')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const pw=String($('#resetNewPassword')?.value||'');
  const confirmPw=String($('#resetConfirmPassword')?.value||'');
  const errEl=$('#resetErrorMsg');
  const showResetErr=msg=>{
    if(errEl){errEl.textContent=msg;errEl.classList.remove('hidden');}
    toast(msg);
  };
  if(errEl){errEl.textContent='';errEl.classList.add('hidden');}
  if(pw.length<6)return showResetErr('Use a password with at least 6 characters.');
  if(pw!==confirmPw)return showResetErr('The passwords do not match.');
  const btn=$('#resetSubmit');
  const label=btn?.textContent||'Update password';
  if(btn){btn.disabled=true;btn.textContent='Updating…'}
  try{
    const api=await window.CampusXBackendReady;
    const hasBackend=!!(window.CAMPUSX_SUPABASE&&api?.client);
    if(hasBackend){
      let { data }=await api.client.auth.getSession();
      if(!data?.session){
        const code=new URLSearchParams(location.search).get('code');
        if(code&&typeof api.client.auth.exchangeCodeForSession==='function'){
          try{({ data }=await api.client.auth.exchangeCodeForSession(code));}catch{}
        }
      }
      if(!data?.session) throw new Error('Your password reset link is invalid or has expired. Request a new one first.');
      if(api.updatePassword) await api.updatePassword(pw);
      else if(api.setNewPassword) await api.setNewPassword(pw);
      await api.signOut?.();
    }else{
      const email=$('#forgotEmailInput')?.value?.trim()?.toLowerCase()||forgotResetTarget||'';
      if(email){
        const accounts=getAccounts();
        const idx=accounts.findIndex(a=>String(a.email||'').toLowerCase()===email);
        if(idx>=0){
          accounts[idx].password=pw;
          accounts[idx].passwordHash=passwordDigest(pw);
          saveAccounts(accounts);
        }
      }
    }
    e.target.reset();
    hide('resetPasswordModal');
    toast('Password updated! Please sign in with your new password.');
    openAuth('login');
  }catch(err){
    showResetErr(err?.message||'Could not update your password. Request a new reset link and try again.');
  }finally{
    if(btn){btn.disabled=false;btn.textContent=label}
  }
});
$$('[data-auth]').forEach(b=>b.onclick=()=>authTab(b.dataset.auth));function openAuth(t='signup'){authTab(t);show('authModal')}
$('#marketsNav')?.addEventListener('click',e=>{e.preventDefault();if(user){window.location.href='dashboard.html'}else openAuth('login')});
$('#authBtn').onclick=()=>openAuth('login');
const ADMIN_EMAILS={'progjossytech@gmail.com':'Jossy08','shinaayomiawwal@gmail.com':'Awwa_1','rachealkumapayi@gmail.com':'Honey13','mohd.yusuph08@gmail.com':'Yusuph24','amusafarid@gmail.com':'Farid10','digimide1@gmail.com':'Digimide00','emailux10@gmail.com':'Digimide00'};
// Frontend-only password handling for this local prototype.
// Supports the current digest and legacy formats from earlier CampusX builds.
function passwordDigest(value){let a=2166136261,b=2246822519;for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,3266489917)}return 'local-v2-'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')}
async function legacyPasswordDigests(value){const out=[];let hash=2166136261;for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619)}const fnv='local-'+(hash>>>0).toString(16);out.push(fnv,fnv.toLowerCase());if(globalThis.crypto?.subtle){try{const bytes=new TextEncoder().encode(value),digest=await crypto.subtle.digest('SHA-256',bytes),hex=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');out.push(hex,'sha256-'+hex,'sha256:'+hex,'SHA256:'+hex)}catch{}}return out}
function getAccounts(){for(const key of ['campusXAccounts','campusxAccounts','campusXUsers']){try{const raw=JSON.parse(localStorage.getItem(key)||'null');if(Array.isArray(raw))return raw;if(raw&&typeof raw==='object')return Object.values(raw)}catch{}}return []}
function saveAccounts(a){localStorage.setItem('campusXAccounts',JSON.stringify(a))}
$('#authForm').onsubmit=async e=>{
  e.preventDefault();
  const f=new FormData(e.target),
        login=$('[data-auth].selected')?.dataset.auth==='login',
        email=String(f.get('email')||'').trim().toLowerCase(),
        password=String(f.get('password')||''),
        name=String(f.get('name')||'').trim(),
        remember=!!$('#rememberMe')?.checked;
  if(!email||!password)return toast('Enter your email and password.');
  if(!login&&password.length<6)return toast('Use a password with at least 6 characters.');
  if(!login&&!name)return toast('Enter your full name.');
  const btn=e.target.querySelector('button[type=submit],button:not([type])');
  const btnLabel=btn?btn.textContent:'';
  if(btn){btn.disabled=true;btn.textContent=login?'Signing in…':'Creating account…'}
  try{
    let authenticatedUser = null;
    let api = null;
    try {
      api = await Promise.race([
        window.CampusXBackendReady,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000))
      ]);
    } catch(e) {
      console.warn('Backend ready wait timeout or unavailable', e);
    }

    const supabaseConfigured = !!(window.CAMPUSX_SUPABASE?.url && window.CAMPUSX_SUPABASE?.key);
    const hasBackend = !!(supabaseConfigured && api && typeof api.signIn === 'function');
    if (supabaseConfigured && !hasBackend) {
      throw new Error('Authentication service is taking too long to respond. Please check your internet connection and try again.');
    }
    if(login){
      if(hasBackend){
        try {
          authenticatedUser = await api.signIn({email,password,remember});
        } catch(err) {
          if (/confirm your email/i.test(err?.message||'')) {
            hide('authModal');
            showEmailCheck(email,'login');
            return;
          }
          throw err;
        }
      } else {
        const accounts = getAccounts();
        const match = accounts.find(a => String(a.email||'').trim().toLowerCase() === email);
        if (match && match.passwordHash === passwordDigest(password)) {
          authenticatedUser = match;
        } else {
          throw new Error('Incorrect email or password.');
        }
      }
    } else {
      if(hasBackend && typeof api.signUp === 'function'){
        const r = await api.signUp({name,email,password,remember});
        if(r.needsConfirmation){
          hide('authModal');
          showEmailCheck(email,'signup');
          return;
        }
        authenticatedUser = r.user;
      } else {
        const accounts = getAccounts();
        const existing = accounts.find(a => String(a.email||'').trim().toLowerCase() === email);
        if (existing) throw new Error('An account with this email already exists. Switch to Sign in.');
        const isAdmin = !!ADMIN_EMAILS[email];
        authenticatedUser = {
          id: 'user-' + Date.now(),
          name,
          email,
          passwordHash: passwordDigest(password),
          role: isAdmin ? 'ADMIN' : 'TRADER',
          adminUserId: isAdmin ? ADMIN_EMAILS[email] : null,
          adminVerified: isAdmin,
          status: 'ACTIVE',
          createdAt: new Date().toISOString()
        };
        accounts.push(authenticatedUser);
        saveAccounts(accounts);
      }
    }

    if (authenticatedUser) {
      if (ADMIN_EMAILS[email]) {
        authenticatedUser.role = 'ADMIN';
        authenticatedUser.adminUserId = ADMIN_EMAILS[email];
        authenticatedUser.adminVerified = true;
      }
      user = authenticatedUser;
      sessionStorage.setItem('campusXSession', JSON.stringify(user));
      if (remember) localStorage.setItem('campusXRememberedSession', JSON.stringify(user));
      localStorage.setItem('campusXUserProfile', JSON.stringify(user));
    }

    persistMarkets();
    hide('authModal');
    toast(login?'Signed in successfully.':'Account created successfully.');
    setTimeout(() => { location.href = 'dashboard.html'; }, 300);
  }catch(err){
    console.error('CampusX authentication error:',err);
    toast(err?.message||'Could not complete your request. Please try again.');
  }finally{
    if(btn){btn.disabled=false;btn.textContent=btnLabel||(login?'Sign in':'Create account')}
  }
};

// "Check your email" pop-up shown after sign-up (and when signing in before confirming).
let emailCheckTarget='';function showEmailCheck(email,mode){emailCheckTarget=email;const lead=$('#emailCheckLead'),title=$('#emailCheckTitle'),addr=$('#emailCheckAddress');if(!lead||!title||!addr){toast('Check your email (and your spam folder) for the confirmation link.');return}title.textContent=mode==='login'?'Confirm your email first':'Check your email';lead.textContent=mode==='login'?'This account is not confirmed yet. We sent a confirmation link to':'Your account has been created. We sent a confirmation link to';addr.textContent=email;show('emailCheckModal')}
$('#emailCheckOk')?.addEventListener('click',()=>hide('emailCheckModal'));
$('#emailCheckResend')?.addEventListener('click',async e=>{const b=e.currentTarget;if(!emailCheckTarget)return;b.disabled=true;let ok=false;try{const api=await window.CampusXBackendReady;await api.resendConfirmation(emailCheckTarget);ok=true;toast('A new confirmation email is on its way. Check your inbox and spam folder.')}catch(err){toast(err?.message||'Could not resend the email. Please try again.')}finally{setTimeout(()=>{b.disabled=false},ok?60000:0)}});
function showOAuthError(message){if(!message)return;sessionStorage.removeItem('campusXOAuthError');openAuth('login');toast(message)}
window.CampusXOAuthError=showOAuthError;
function setupGoogleSignIn(){
  const host=$('#googleSignInButton');
  if(!host)return;
  host.innerHTML='<button type="button" class="google-fallback-btn" id="googleFallbackBtn"><svg class="google-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.64 5.93c4.46-4.12 7.13-10.2 7.13-17.58Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.54 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.87l-7.64-5.93c-2.13 1.43-4.86 2.28-8.26 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg><span>Continue with Google</span></button>';
  const resetBtn=()=>{const btn=$('#googleFallbackBtn');if(!btn)return;btn.disabled=false;const span=btn.querySelector('span');if(span)span.textContent='Continue with Google'};
  window.addEventListener('pageshow',resetBtn);
  $('#googleFallbackBtn').onclick=async()=>{
    const btn=$('#googleFallbackBtn');
    const span=btn.querySelector('span');
    btn.disabled=true;
    if(span)span.textContent='Connecting to Google…';
    try{
      const api=await Promise.race([
        window.CampusXBackendReady,
        new Promise((_,reject)=>setTimeout(()=>reject(new Error('Account service took too long to respond. Please refresh and try again.')),6000))
      ]);
      if(!api||typeof api.signInWithGoogle!=='function'){
        throw new Error('Google sign-in is unavailable right now.');
      }
      await api.signInWithGoogle();
    }catch(err){
      toast(err?.message||'Google sign-in failed. Make sure Google provider is enabled in Supabase.');
      resetBtn();
    }
  };
  const pendingOAuthError=sessionStorage.getItem('campusXOAuthError');
  if(pendingOAuthError)showOAuthError(pendingOAuthError);
}
setupGoogleSignIn();

// In-app notification centre: keeps a read/unread history on this device.
(()=>{const drawer=$('#notificationDrawer'),list=$('#notificationList'),bell=$('#bell'),scrim=$('#notificationScrim');if(!drawer||!list||!bell)return;let items=[];try{items=JSON.parse(localStorage.getItem('campusXNotifications')||'[]')}catch{};const defaults=[{id:'welcome-market',title:'New campus markets are available',body:'Explore the latest campus questions and election listings in All Markets.',type:'market',at:new Date(Date.now()-3600000).toISOString(),read:false},{id:'price-watch',title:'Market prices are moving',body:'Prices can change as new information and market activity arrive. Review your tracked markets.',type:'price',at:new Date(Date.now()-86400000).toISOString(),read:true},{id:'platform-update',title:'CampusX platform update',body:'Your dashboard now includes market tracking, wallet activity and profile settings.',type:'update',at:new Date(Date.now()-172800000).toISOString(),read:true}];if(!items.length)items=defaults;const save=()=>localStorage.setItem('campusXNotifications',JSON.stringify(items));const icon=t=>t==='price'?'<svg viewBox="0 0 24 24"><path d="m3 17 6-6 4 3 8-9M15 5h6v6"/></svg>':t==='market'?'<svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM8 9h8M8 13h5"/></svg>':'<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18"/></svg>';let current='all';function render(){const filtered=items.filter(n=>current==='all'||(current==='new'?!n.read:n.read));list.innerHTML=filtered.length?filtered.map(n=>`<article class="notification-item ${n.read?'':'unread'}"><span class="notification-icon">${icon(n.type)}</span><div><b>${n.title}</b><p>${n.body}</p><time>${new Date(n.at).toLocaleString('en-NG',{dateStyle:'medium',timeStyle:'short'})}</time></div></article>`).join(''):'<div class="notification-item"><div><b>You are all caught up</b><p>No notifications in this category.</p></div></div>';const count=items.filter(n=>!n.read).length;bell.classList.toggle('has-unread',count>0);bell.setAttribute('aria-label',count?`${count} unread notifications`:'Notifications');};function open(){drawer.classList.add('open');scrim.classList.add('open');drawer.setAttribute('aria-hidden','false');render()}function close(){drawer.classList.remove('open');scrim.classList.remove('open');drawer.setAttribute('aria-hidden','true')}bell.addEventListener('click',()=>drawer.classList.contains('open')?close():open());$('#closeNotifications')?.addEventListener('click',close);scrim.addEventListener('click',close);$$('[data-notification-filter]').forEach(b=>b.addEventListener('click',()=>{current=b.dataset.notificationFilter;$$('[data-notification-filter]').forEach(x=>x.classList.toggle('active',x===b));render()}));$('#markNotificationsRead')?.addEventListener('click',()=>{items=items.map(n=>({...n,read:true}));save();render()});window.CampusXNotify=(title,body,type='update')=>{items.unshift({id:crypto.randomUUID(),title,body,type,at:new Date().toISOString(),read:false});save();render()};render();})();
$('#profileForm')?.addEventListener('submit',async e=>{e.preventDefault();try{const api=await window.CampusXBackendReady;user=await api.updateProfile({full_name:$('#profileName').value});$('#accountName').textContent=user.name.split(' ')[0];$('#welcomeName').textContent=user.name.split(' ')[0];$('#dashFullName').textContent=user.name;toast('Profile updated.')}catch(err){toast(err?.message||'Could not update your profile.')}});
window.CampusXSignedOut=()=>{user=null;$('#authBtn').classList.remove('hidden');$('#accountChip').classList.add('hidden')};$('#logoutBtn').onclick=()=>{user=null;window.CampusXBackendReady?.then(api=>api.signOut()).catch(()=>{});sessionStorage.removeItem('campusXSession');localStorage.removeItem('campusXRememberedSession');$('#authBtn').classList.remove('hidden');$('#accountChip').classList.add('hidden');toast('Signed out.')};
$('#confirmTrade').onclick=()=>{if(!user){hide('tradeModal');openAuth('signup');return}let price=outcome==='YES'?Number(activeMarket.yes):Number(activeMarket.no??activeMarket.no_price??(1-Number(activeMarket.yes)));if(!Number.isFinite(price)||price<=0)return toast('This market price is unavailable.');const existing=marketSlip.findIndex(x=>String(x.marketId)===String(activeMarket.id));const item={marketId:activeMarket.id,question:activeMarket.question,category:activeMarket.category,side:outcome,price};if(existing>=0)marketSlip[existing]=item;else marketSlip.push(item);hide('tradeModal');renderSlip();toast('Market added to your slip.');};
let landingWalletMode='deposit',landingWalletChannel='Card / Gateway';
function updateLandingWalletModal(){
 const isDep=landingWalletMode==='deposit';
 const amt=Math.max(0,Number($('#walletAmount')?.value)||0);
 $('#landingWalletTabs')?.querySelectorAll('[data-landing-wmode]').forEach(b=>b.classList.toggle('active',b.dataset.landingWmode===landingWalletMode));
 $('#landingWalletChannels')?.querySelectorAll('[data-landing-wchannel]').forEach(b=>b.classList.toggle('active',b.dataset.landingWchannel===landingWalletChannel));
 if($('#walletModalTitle'))$('#walletModalTitle').textContent=isDep?'Deposit via payment gateway':'Withdraw to bank account';
 if($('#landingChannelWrap'))$('#landingChannelWrap').style.display=isDep?'block':'none';
 if($('#landingSumAmt'))$('#landingSumAmt').textContent=fmt(amt);
 if($('#landingSumChannel'))$('#landingSumChannel').textContent=isDep?landingWalletChannel:'Bank NUBAN payout';
 if($('#landingSumNetLbl'))$('#landingSumNetLbl').textContent=isDep?'Estimated wallet credit':'Estimated bank payout';
 if($('#landingSumNet'))$('#landingSumNet').textContent=fmt(amt);
 if($('#landingWalletSubmit'))$('#landingWalletSubmit').textContent=isDep?`Continue to ${amt>=100?fmt(amt)+' ':''}deposit`:`Continue to ${amt>=100?fmt(amt)+' ':''}withdrawal`;
}
function openLandingWallet(mode='deposit'){
 landingWalletMode=mode==='withdraw'?'withdraw':'deposit';
 renderWallet();
 updateLandingWalletModal();
 show('walletModal');
}
$('#landingWalletTabs')?.addEventListener('click',e=>{const b=e.target.closest('[data-landing-wmode]');if(!b)return;landingWalletMode=b.dataset.landingWmode==='withdraw'?'withdraw':'deposit';updateLandingWalletModal();});
$('#landingWalletChannels')?.addEventListener('click',e=>{const b=e.target.closest('[data-landing-wchannel]');if(!b)return;landingWalletChannel=b.dataset.landingWchannel||'Card / Gateway';updateLandingWalletModal();});
$('#landingWalletPresets')?.addEventListener('click',e=>{const b=e.target.closest('[data-landing-wpreset]');if(!b)return;if($('#walletAmount'))$('#walletAmount').value=Number(b.dataset.landingWpreset||5000);updateLandingWalletModal();});
$('#walletAmount')?.addEventListener('input',updateLandingWalletModal);
$('#walletOpen').onclick=()=>{if(user){window.location.href='dashboard.html#wallet';return;}openLandingWallet('deposit');};
$('#landingDepositBtn')?.addEventListener('click',()=>{if(user){window.location.href='dashboard.html#wallet';return;}openLandingWallet('deposit');});
$('#landingWithdrawBtn')?.addEventListener('click',()=>{if(user){window.location.href='dashboard.html#wallet';return;}openLandingWallet('withdraw');});
$('#walletForm').onsubmit=e=>{e.preventDefault();if(!user){hide('walletModal');openAuth('login');return toast('Sign in to fund or withdraw from your wallet.');}window.location.href='dashboard.html#wallet';};
$('#withdrawBtn').onclick=()=>{if(!user){hide('walletModal');openAuth('login');return toast('Sign in to access your full wallet and payouts.');}window.location.href='dashboard.html#wallet';};
$$('[data-cat]').forEach(b=>b.onclick=()=>{filter=b.dataset.cat;$$('[data-cat]').forEach(x=>x.classList.toggle('selected',x===b));renderMarkets()});let marketSearchTimer;$('#marketSearch').oninput=()=>{clearTimeout(marketSearchTimer);marketSearchTimer=setTimeout(renderMarkets,140)};$$('[data-pos]').forEach(b=>b.onclick=()=>{posFilter=b.dataset.pos;$$('[data-pos]').forEach(x=>x.classList.toggle('selected',x===b));renderPositions()});
if($('#allTransactions'))$('#allTransactions').onclick=()=>toast(tx.length+' wallet records.');if($('#heroHow'))$('#heroHow').onclick=()=>document.querySelector('#how').scrollIntoView({behavior:'smooth'});$('#heroEnter')?.addEventListener('click',()=>{if(user)window.location.href='dashboard.html';else openAuth('signup')});$('#mobileToggle').onclick=()=>$('#nav').classList.toggle('open');$$('#nav a').forEach(a=>a.onclick=()=>$('#nav').classList.remove('open'));
if(user){$('#authBtn')?.classList.add('hidden');$('#accountChip')?.classList.remove('hidden');if($('#accountName'))$('#accountName').textContent=(user.name||'User').split(' ')[0];if($('#accountInitial'))$('#accountInitial').textContent=(user.name||'U')[0].toUpperCase();if($('#welcomeName'))$('#welcomeName').textContent=(user.name||'User').split(' ')[0];if($('#dashFullName'))$('#dashFullName').textContent=user.name||'User';if($('#dashEmail'))$('#dashEmail').textContent=user.email||'';if($('#profileName'))$('#profileName').value=user.name||'';if($('#profileEmail'))$('#profileEmail').value=user.email||''}try{let saved=JSON.parse(localStorage.getItem('campusXPayoutDetails')||'null');if(saved){if($('#payoutBank'))$('#payoutBank').value=saved.bank;if($('#payoutName'))$('#payoutName').value=saved.name;if($('#payoutAccount'))$('#payoutAccount').value=saved.account;if($('#savePayoutDetails'))$('#savePayoutDetails').checked=true}}catch{}
persistMarkets();renderMarkets();renderLiteraryNight();renderWallet();
setInterval(()=>{if(activeMarket)$('#tradeMeta').textContent=`${activeMarket.category} · ${closeLabel(activeMarket.close)}`},30000);
window.renderMarkets = renderMarkets;
window.updateMarketChart = updateMarketChart;
Object.defineProperty(window, 'chartSeriesCache', {
  get() { return chartSeriesCache; },
  set(v) { chartSeriesCache = v || {}; },
  configurable: true
});
Object.defineProperty(window, 'activeMarket', {
  get() { return activeMarket; },
  configurable: true
});


