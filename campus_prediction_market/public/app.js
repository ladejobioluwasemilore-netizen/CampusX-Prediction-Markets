const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fmt=n=>'₦'+Number(n).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let literaryMarkets=[];
let markets=[];
function loadLiveMarkets(){
  if(!window.CampusXApi)return;
  window.CampusXApi.listMarkets().then(res=>{
    const rows=Array.isArray(res?.markets)?res.markets:[];
    window.__campusxLiveMarkets=rows;
    markets=rows.map(m=>{
      const yesO=(m.outcomes||[]).find(o=>o.code==='YES')||m.outcomes?.[0];
      const noO=(m.outcomes||[]).find(o=>o.code==='NO')||m.outcomes?.[1];
      return{id:m.id,category:m.category_slug,question:m.title,desc:m.description,yes:Number(yesO?.price??0.5),no:Number(noO?.price??0.5),close:m.closes_at,criteria:m.resolution_criteria,source:m.resolution_source,status:m.status,outcomes:m.outcomes};
    });
    ensureMarketsExist();renderMarkets();renderLiteraryNight();updateMarketCards();
  }).catch(()=>{markets=[];renderMarkets();});
}
loadLiveMarkets();
window.addEventListener('campusx:markets',()=>loadLiveMarkets());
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

// Restored landing page navigation, auth modal, Google OAuth, and Supabase session hooks
function authTab(t='login'){
  const login=t==='login';
  $$('[data-auth]').forEach(b=>b.classList.toggle('selected',b.dataset.auth===t));
  if($('#signupFields'))$('#signupFields').classList.toggle('hidden',login);
  const nameInput=$('#authForm [name=name]');if(nameInput)nameInput.required=!login;
  const confirmInput=$('#authConfirmPassword');if(confirmInput)confirmInput.required=!login;
  const termsInput=$('#authTerms');if(termsInput)termsInput.required=!login;
  if($('#authTitle'))$('#authTitle').textContent=login?'Sign in to CampusX':'Create your account';
  if($('#authText'))$('#authText').textContent=login?'Sign in to continue to your CampusX dashboard.':'Join CampusX and explore campus markets.';
  if($('#authSubmit'))$('#authSubmit').textContent=login?'Sign in':'Create account';
  if($('#forgotPasswordBtn'))$('#forgotPasswordBtn').classList.toggle('hidden',!login);
  const pass=$('#authForm [name=password]');
  if(pass){pass.autocomplete=login?'current-password':'new-password';pass.minLength=login?1:6;pass.placeholder=login?'Enter your password':'At least 6 characters';}
}
function openAuth(t='signup'){authTab(t);show('authModal')}
$$('[data-auth]').forEach(b=>b.onclick=()=>authTab(b.dataset.auth));
if($('#authBtn'))$('#authBtn').onclick=()=>openAuth('login');
if($('#heroHow'))$('#heroHow').onclick=()=>document.querySelector('#how')?.scrollIntoView({behavior:'smooth'});
if($('#heroEnter'))$('#heroEnter').onclick=()=>{if(user)location.href='dashboard.html';else openAuth('signup')};
if($('#mobileToggle'))$('#mobileToggle').onclick=()=>$('#nav')?.classList.toggle('open');
$$('#nav a').forEach(a=>a.onclick=()=>$('#nav')?.classList.remove('open'));
if($('#accountChip'))$('#accountChip').onclick=()=>{location.href=user?.role==='ADMIN'?'admin.html':'dashboard.html'};

function setupGoogleSignIn(){
  const host=$('#googleSignInButton');if(!host)return;
  host.innerHTML='<button type="button" class="google-fallback-btn" id="googleFallbackBtn"><svg class="google-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.64 5.93c4.46-4.12 7.13-10.2 7.13-17.58Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.54 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.87l-7.64-5.93c-2.13 1.43-4.86 2.28-8.26 2.28-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg><span>Continue with Google</span></button>';
  const resetBtn=()=>{const btn=$('#googleFallbackBtn');if(!btn)return;btn.disabled=false;const span=btn.querySelector('span');if(span)span.textContent='Continue with Google'};
  window.addEventListener('pageshow',resetBtn);
  $('#googleFallbackBtn').onclick=async()=>{
    const btn=$('#googleFallbackBtn'),span=btn.querySelector('span');
    btn.disabled=true;if(span)span.textContent='Connecting to Google…';
    try{
      const api=await Promise.race([window.CampusXBackendReady,new Promise((_,rej)=>setTimeout(()=>rej(new Error('Account service took too long to respond. Please refresh and try again.')),6000))]);
      if(!api||typeof api.signInWithGoogle!=='function')throw new Error('Google sign-in is unavailable right now.');
      await api.signInWithGoogle();
    }catch(err){
      toast(err?.message||'Google sign-in failed.');
      resetBtn();
    }
  };
}
setupGoogleSignIn();

if($('#authForm'))$('#authForm').onsubmit=async e=>{
  e.preventDefault();
  const f=new FormData(e.target),login=$('[data-auth].selected')?.dataset.auth==='login';
  const email=String(f.get('email')||'').trim().toLowerCase(),password=String(f.get('password')||''),confirmPw=String(f.get('confirmPassword')||''),name=String(f.get('name')||'').trim(),remember=!!$('#rememberMe')?.checked;
  if(!email||!password)return toast('Enter your email and password.');
  if(!login){
    if(name.length<2)return toast('Please enter your full name.');
    if(password.length<6)return toast('Password must be at least 6 characters.');
    if($('#authConfirmPassword')&&password!==confirmPw)return toast('Passwords do not match.');
    if($('#authTerms')&&!$('#authTerms').checked)return toast('Please accept the Terms and Conditions.');
  }
  const btn=$('#authSubmit');if(btn){btn.disabled=true;btn.textContent=login?'Signing in…':'Creating account…';}
  try{
    const api=await window.CampusXBackendReady;
    if(login){
      const res=await api.signIn({email,password,remember});
      const u=res?.user||res;
      if(u){
        applySignedInUI(u);hide('authModal');
        const target=u.role==='ADMIN'?'admin.html':'dashboard.html';
        if(window.CampusXUI?.showWelcomeOverlay)window.CampusXUI.showWelcomeOverlay(u.name||u.email,target,2700);
        else location.href=target;
      }
    }else{
      const res=await api.signUp({name,email,password,remember});
      if(res?.needsEmailConfirmation){
        hide('authModal');if($('#emailCheckAddress'))$('#emailCheckAddress').textContent=email;show('emailCheckModal');
      }else if(res?.user){
        applySignedInUI(res.user);hide('authModal');
        if(window.CampusXUI?.showWelcomeOverlay)window.CampusXUI.showWelcomeOverlay(res.user.name||res.user.email,'dashboard.html',2700);
        else location.href='dashboard.html';
      }
    }
  }catch(err){
    const msg=String(err?.message||'Authentication failed.');
    if(login&&/incorrect email or password|invalid login credentials|not found/i.test(msg)){
      toast('Account not found or incorrect password — switch to Create account if you are new.');
      authTab('signup');
    }else{
      toast(msg);
    }
  }finally{
    if(btn){btn.disabled=false;btn.textContent=login?'Sign in':'Create account';}
  }
};
$$('[data-toggle-pw]').forEach(btn=>btn.onclick=()=>{const inp=document.querySelector(btn.dataset.togglePw);if(!inp)return;const showPw=inp.type==='password';inp.type=showPw?'text':'password';btn.textContent=showPw?'Hide':'Show';});
if($('#emailCheckOk'))$('#emailCheckOk').onclick=()=>hide('emailCheckModal');
if($('#forgotPasswordBtn'))$('#forgotPasswordBtn').onclick=()=>{const email=$('#authForm [name=email]')?.value?.trim()||'';if($('#forgotEmailInput')&&email)$('#forgotEmailInput').value=email;hide('authModal');show('forgotPasswordModal');};
if($('#forgotBackToLogin'))$('#forgotBackToLogin').onclick=()=>{hide('forgotPasswordModal');openAuth('login');};
if($('#forgotSentBackToLogin'))$('#forgotSentBackToLogin').onclick=()=>{hide('forgotPasswordModal');openAuth('login');};
if($('#forgotPasswordForm'))$('#forgotPasswordForm').onsubmit=async e=>{
  e.preventDefault();
  const email=String($('#forgotEmailInput')?.value||'').trim().toLowerCase();
  if(!email)return;
  try{const api=await window.CampusXBackendReady;await api.requestPasswordReset(email);if($('#forgotSentAddress'))$('#forgotSentAddress').textContent=email;$('#forgotStepRequest')?.classList.add('hidden');$('#forgotStepSent')?.classList.remove('hidden');}catch(err){toast(err?.message||'Could not send reset link.');}
};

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
