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

let markets=[...seedMarkets];
if(window.CampusXApi){window.CampusXApi.listMarkets().then(res=>{if(Array.isArray(res?.markets)&&res.markets.length){markets=res.markets.map(m=>{const yesO=(m.outcomes||[]).find(o=>o.code==='YES')||m.outcomes?.[0];const noO=(m.outcomes||[]).find(o=>o.code==='NO')||m.outcomes?.[1];return{id:m.id,category:m.category_slug,question:m.title,desc:m.description,yes:Number(yesO?.price??0.5),no:Number(noO?.price??0.5),close:m.closes_at,criteria:m.resolution_criteria,source:m.resolution_source,status:m.status,outcomes:m.outcomes};});window.__campusxLiveMarkets=res.markets;ensureMarketsExist();renderMarkets();updateMarketCards();}}).catch(()=>{});}
let marketSlip=[];
let activeMarket=null;
let outcome='YES';
let filter='All';
let user=null;
let lit=null;

function toast(message){const el=$('#toast');if(!el)return;el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),3000)}
function show(id){const el=$('#'+id);if(el)el.classList.add('show')}
function hide(id){const el=$('#'+id);if(el)el.classList.remove('show')}
function closeLabel(close){const ms=new Date(close)-new Date();if(ms<=0)return 'Closing time passed';const days=Math.floor(ms/86400000),hrs=Math.floor(ms%86400000/3600000);return days?`${days}d ${hrs}h left`:`${hrs}h ${Math.floor(ms%3600000/60000)}m left`}

$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('.modal-backdrop')?.classList.remove('show'));
$$('.modal-backdrop').forEach(m=>m.onclick=e=>{if(e.target===m)m.classList.remove('show')});

function ensureMarketsExist(){markets.forEach(m=>{if(!Number.isFinite(Number(m.no)))m.no=1-Number(m.yes);if(!m.status)m.status='OPEN'});}
ensureMarketsExist();

function renderMarkets(){
  const host=$('#marketGrid');if(!host)return;
  const q=($('#marketSearch')?.value||'').trim().toLowerCase();
  const list=markets.filter(m=>!m.featuredRow&&(filter==='All'||m.category===filter)&&`${m.question} ${m.category}`.toLowerCase().includes(q));
  host.innerHTML=list.length?list.map(m=>{
    const yes=Number(m.yes),no=Number(m.no??m.no_price??(1-yes));
    const yesPicked=marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='YES');
    const noPicked=marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='NO');
    return `<article class="market-card"><div class="market-card-top"></div><div class="market-card-body"><div class="market-tags"><span class="category">${esc(m.category.toUpperCase())}</span><span class="status-open">${esc(m.status)}</span></div><h3>${esc(m.question)}</h3><p class="market-desc">${esc(m.desc||'')}</p><div class="market-bottom"><span class="close-time">CLOSES<b>${new Date(m.close).toLocaleString('en-NG',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</b></span><div class="market-probs"><span class="prob-pill y">YES ${Math.round(yes*100)}%</span><span class="prob-pill n">NO ${Math.round(no*100)}%</span></div></div><div class="card-actions"><button type="button" class="btn yes-btn ${yesPicked?'slip-picked':''}" data-trade="${esc(m.id)}" data-side="YES">${yesPicked?'✓ SELECTED · ':''}YES · ${yes.toFixed(2)}</button><button type="button" class="btn no-btn ${noPicked?'slip-picked':''}" data-trade="${esc(m.id)}" data-side="NO">${noPicked?'✓ SELECTED · ':''}NO · ${no.toFixed(2)}</button></div><button type="button" class="details-link" data-details="${esc(m.id)}">Market rules &amp; details ↗</button></div></article>`;
  }).join(''):'<div class="empty"><b>No markets found</b><small>Try a different search or category.</small></div>';

  host.onclick=e=>{
    const trade=e.target.closest('[data-trade]');
    if(trade&&host.contains(trade)){
      const m=markets.find(x=>String(x.id)===String(trade.dataset.trade));
      if(!m||m.status!=='OPEN'||new Date(m.close)<=new Date()){toast('This market is not open for selection.');return}
      const side=trade.dataset.side==='NO'?'NO':'YES';
      const idx=marketSlip.findIndex(x=>String(x.marketId)===String(m.id));
      const price=side==='YES'?Number(m.yes):Number(m.no??m.no_price??(1-Number(m.yes)));
      if(idx>=0&&marketSlip[idx].side===side)marketSlip.splice(idx,1);
      else if(idx>=0)marketSlip[idx]={marketId:m.id,question:m.question,side,price,category:m.category};
      else marketSlip.push({marketId:m.id,question:m.question,side,price,category:m.category});
      updateMarketCards();renderSlip();return;
    }

    const details=e.target.closest('[data-details]');
    if(details&&host.contains(details))openDetails(details.dataset.details);
  };
}

function renderLiteraryNight(){
  lit=$('#literaryCollegeOptions');if(!lit)return;
  lit.innerHTML=literaryMarkets.map(m=>{
    const yesPicked=marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='YES');
    const noPicked=marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='NO');
    return `<div class="literary-option"><div class="literary-actions"><button type="button" class="btn literary-yes ${yesPicked?'slip-picked':''}" data-trade="${m.id}" data-side="YES">YES</button><button type="button" class="btn literary-no ${noPicked?'slip-picked':''}" data-trade="${m.id}" data-side="NO">NO</button></div><div class="literary-college"><b>${esc(m.question.replace('Will ','').replace(' win the Literary Night?',''))}</b><small>YES ${Math.round(m.yes*100)}% · NO ${Math.round(Number(m.no??m.no_price??(1-m.yes))*100)}%</small></div></div>`;
  }).join('');
  lit.onclick=e=>{const b=e.target.closest('[data-trade]');if(!b||!lit.contains(b))return;const m=literaryMarkets.find(x=>String(x.id)===String(b.dataset.trade));if(!m||m.status!=='OPEN')return toast('This market is not open for selection.');const side=b.dataset.side==='NO'?'NO':'YES';const idx=marketSlip.findIndex(x=>String(x.marketId)===String(m.id));const price=side==='YES'?Number(m.yes):Number(m.no??(1-Number(m.yes)));if(idx>=0&&marketSlip[idx].side===side)marketSlip.splice(idx,1);else if(idx>=0)marketSlip[idx]={marketId:m.id,question:m.question,side,price,category:m.category};else marketSlip.push({marketId:m.id,question:m.question,side,price,category:m.category});updateMarketCards();renderSlip();};
}

function updateMarketCards(){
  const host=$('#marketGrid');
  if(host){
    host.querySelectorAll('.market-card').forEach(card=>{
      const yesBtn=card.querySelector('[data-trade][data-side="YES"]');
      const noBtn=card.querySelector('[data-trade][data-side="NO"]');
      const id=yesBtn?.dataset.trade||noBtn?.dataset.trade;if(!id)return;
      const m=markets.find(x=>String(x.id)===String(id));if(!m)return;
      const yes=Number(m.yes),no=Number(m.no??m.no_price??(1-yes));
      const yPill=card.querySelector('.prob-pill.y'),nPill=card.querySelector('.prob-pill.n');
      if(yPill)yPill.textContent=`YES ${Math.round(yes*100)}%`;if(nPill)nPill.textContent=`NO ${Math.round(no*100)}%`;
      if(yesBtn){const picked=marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='YES');yesBtn.classList.toggle('slip-picked',picked);yesBtn.textContent=`${picked?'✓ SELECTED · ':''}YES · ${yes.toFixed(2)}`}
      if(noBtn){const picked=marketSlip.some(x=>String(x.marketId)===String(m.id)&&x.side==='NO');noBtn.classList.toggle('slip-picked',picked);noBtn.textContent=`${picked?'✓ SELECTED · ':''}NO · ${no.toFixed(2)}`}
    });
  }
  lit=$('#literaryCollegeOptions');
  if(lit){lit.querySelectorAll('[data-trade]').forEach(btn=>{const m=marketSlip.find(x=>String(x.marketId)===String(btn.dataset.trade)&&x.side===btn.dataset.side);btn.classList.toggle('slip-picked',!!m);});}
  if($('#tickerTrack'))$('#tickerTrack').innerHTML=markets.slice(0,6).map(m=>`<span>${esc(m.question.slice(0,48))} <b>YES ${Math.round(m.yes*100)}%</b></span>`).join('');
}
window.updateMarketCards=updateMarketCards;

function openDetails(id){
  const m=markets.find(x=>String(x.id)===String(id));
  if(!m){toast('This market could not be found.');return}
  activeMarket=m;
  const question=$('#detailQuestion'),meta=$('#detailMeta'),criteria=$('#detailCriteria'),source=$('#detailSource'),status=$('#detailStatus'),trade=$('#detailTrade');
  if(question)question.textContent=m.question;
  if(meta)meta.innerHTML=`<span>${esc(m.category||'Market')}</span><span>${esc(m.status||'OPEN')}</span><span>${esc(closeLabel(m.close))}</span>`;
  if(criteria)criteria.textContent=m.criteria||'Resolution criteria will be published by the organiser.';
  if(source)source.textContent=m.source||'Official organiser announcement.';
  if(status)status.textContent=m.status||'OPEN';
  if(trade){trade.disabled=m.status!=='OPEN'||new Date(m.close)<=new Date();trade.onclick=()=>{hide('detailModal');openTrade(String(m.id),'YES')};}
  show('detailModal');
}

function openTrade(id,side='YES'){
  const m=markets.find(x=>String(x.id)===String(id));
  if(!m||m.status!=='OPEN'||new Date(m.close)<=new Date()){toast('This market is not open for trading.');return}
  activeMarket=m;outcome=side==='NO'?'NO':'YES';
  const yes=Number(m.yes),no=Number(m.no??m.no_price??(1-yes));
  if($('#tradeQuestion'))$('#tradeQuestion').textContent=m.question;
  if($('#tradeMeta'))$('#tradeMeta').textContent=`${m.category||'Market'} · ${closeLabel(m.close)}`;
  if($('#yesPrice'))$('#yesPrice').textContent='₦'+yes.toFixed(2);if($('#noPrice'))$('#noPrice').textContent='₦'+no.toFixed(2);
  if($('#yesProb'))$('#yesProb').textContent=`${Math.round(yes*100)}% implied probability`;if($('#noProb'))$('#noProb').textContent=`${Math.round(no*100)}% implied probability`;
  $$('[data-outcome]').forEach(b=>b.classList.toggle('selected',b.dataset.outcome===outcome));
  updateEstimate();show('tradeModal');
}

function updateEstimate(){
  if(!activeMarket)return;
  const amount=Math.max(0,Number($('#tradeAmount')?.value)||0);
  const yes=Number(activeMarket.yes),no=Number(activeMarket.no??activeMarket.no_price??(1-yes));
  const price=outcome==='YES'?yes:no,shares=price>0?amount/price:0,payout=shares;
  if($('#sharesEstimate'))$('#sharesEstimate').textContent=shares.toLocaleString('en-NG',{maximumFractionDigits:2});
  if($('#payoutEstimate'))$('#payoutEstimate').textContent=fmt(payout);if($('#profitEstimate'))$('#profitEstimate').textContent=fmt(Math.max(0,payout-amount));
  if($('#chartTitle'))$('#chartTitle').textContent=outcome+' price movement';if($('#chartCurrentPrice'))$('#chartCurrentPrice').textContent='₦'+price.toFixed(2);if($('#chartSelectedSide'))$('#chartSelectedSide').textContent=outcome;
}

$$('[data-outcome]').forEach(b=>b.onclick=()=>{outcome=b.dataset.outcome==='NO'?'NO':'YES';$$('[data-outcome]').forEach(x=>x.classList.toggle('selected',x===b));updateEstimate();if(typeof updateMarketChart==='function')updateMarketChart()});
if($('#tradeAmount'))$('#tradeAmount').oninput=updateEstimate;

function ensureSlipUI(){
  if($('#cxSlipFloat'))return;
  const float=document.createElement('button');float.id='cxSlipFloat';float.type='button';float.className='cx-slip-float';float.innerHTML='<span class="cx-slip-icon">▤</span><span><b>Payment slip</b><small id="cxSlipCount">0 selections</small></span><strong id="cxSlipFloatTotal">₦0</strong>';document.body.appendChild(float);float.onclick=openSlip;
}
function renderSlip(){ensureSlipUI();const count=marketSlip.length;if($('#cxSlipCount'))$('#cxSlipCount').textContent=`${count} selection${count===1?'':'s'}`;const float=$('#cxSlipFloat');if(float)float.classList.toggle('visible',count>0);const items=$('#cxSlipItems');if(items)items.innerHTML=marketSlip.map((x,i)=>`<article class="cx-slip-item"><b>${esc(x.question)}</b><small>${esc(x.side)} · ₦${Number(x.price).toFixed(2)}</small><button type="button" data-slip-remove="${i}">Remove</button></article>`).join('')||'<p class="cx-slip-empty">No markets selected yet.</p>';$$('[data-slip-remove]').forEach(b=>b.onclick=()=>{marketSlip.splice(Number(b.dataset.slipRemove),1);updateMarketCards();renderSlip()});}
function openSlip(){ensureSlipUI();renderSlip();show('cxSlipModal')}

if($('#confirmTrade'))$('#confirmTrade').onclick=async()=>{if(!activeMarket)return;const amount=Math.max(100,Number($('#tradeAmount')?.value)||1000);if(window.CampusXLiveBridge&&window.__campusxLiveMarkets?.some(x=>String(x.id)===String(activeMarket.id))){try{await window.CampusXLiveBridge.executeSlipViaApi([{marketId:activeMarket.id,question:activeMarket.question,side:outcome,price:outcome==='YES'?Number(activeMarket.yes):Number(activeMarket.no)}],amount);hide('tradeModal');toast('Trade executed on CampusX 2.0 server.');return}catch(err){toast(err?.message||'Please sign in to place a trade.');return}}const price=outcome==='YES'?Number(activeMarket.yes):Number(activeMarket.no??(1-Number(activeMarket.yes)));const idx=marketSlip.findIndex(x=>String(x.marketId)===String(activeMarket.id));const item={marketId:activeMarket.id,question:activeMarket.question,category:activeMarket.category,side:outcome,price};if(idx>=0)marketSlip[idx]=item;else marketSlip.push(item);hide('tradeModal');updateMarketCards();renderSlip();toast('Market added to your selection slip.')};

$$('[data-cat]').forEach(b=>b.onclick=()=>{filter=b.dataset.cat;$$('[data-cat]').forEach(x=>x.classList.toggle('selected',x===b));renderMarkets()});
if($('#marketSearch'))$('#marketSearch').oninput=()=>renderMarkets();

renderMarkets();renderLiteraryNight();updateMarketCards();renderSlip();
window.openDetails=openDetails;window.openTrade=openTrade;window.renderMarkets=renderMarkets;

// Restored landing page navigation, auth modal, and Supabase session hooks
function authTab(t='login'){
  $$('[data-auth]').forEach(b=>b.classList.toggle('selected',b.dataset.auth===t));
  if($('#loginForm'))$('#loginForm').classList.toggle('hidden',t!=='login');
  if($('#signupForm'))$('#signupForm').classList.toggle('hidden',t!=='signup');
}
function openAuth(t='signup'){authTab(t);show('authModal')}
$$('[data-auth]').forEach(b=>b.onclick=()=>authTab(b.dataset.auth));
if($('#authBtn'))$('#authBtn').onclick=()=>openAuth('login');
if($('#heroHow'))$('#heroHow').onclick=()=>document.querySelector('#how')?.scrollIntoView({behavior:'smooth'});
if($('#heroEnter'))$('#heroEnter').onclick=()=>{if(user)location.href='dashboard.html';else openAuth('signup')};
if($('#mobileToggle'))$('#mobileToggle').onclick=()=>$('#nav')?.classList.toggle('open');
$$('#nav a').forEach(a=>a.onclick=()=>$('#nav')?.classList.remove('open'));
if($('#accountChip'))$('#accountChip').onclick=()=>{location.href=user?.role==='ADMIN'?'admin.html':'dashboard.html'};

function applySignedInUI(u){
  user=u;
  $('#authBtn')?.classList.add('hidden');
  $('#accountChip')?.classList.remove('hidden');
  if($('#accountName'))$('#accountName').textContent=(u?.name||u?.email||'User').split(' ')[0];
  if($('#accountInitial'))$('#accountInitial').textContent=(u?.name||u?.email||'U')[0].toUpperCase();
}
window.CampusXSignedIn=u=>{applySignedInUI(u);hide('authModal');};
window.CampusXSignedOut=()=>{user=null;$('#authBtn')?.classList.remove('hidden');$('#accountChip')?.classList.add('hidden');};
if($('#logoutBtn'))$('#logoutBtn').onclick=async e=>{e.stopPropagation();try{const api=await window.CampusXBackendReady;await api.signOut();}catch{}window.CampusXSignedOut();toast('Signed out.');};
window.CampusXApi?.getMe?.().then(r=>{if(r?.user)applySignedInUI({id:r.user.id,name:r.user.full_name,email:r.user.email,role:r.user.isAdmin?'ADMIN':'TRADER'});}).catch(()=>{});
