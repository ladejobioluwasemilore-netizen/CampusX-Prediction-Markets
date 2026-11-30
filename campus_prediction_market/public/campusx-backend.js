// CampusX accounts backend: Supabase email/password auth + profiles.
// Loaded as a module on every page after campusx-config.js.
import './campusx-markets.js';
const { createClient } = window.supabase;

const SESSION_KEY = 'campusXSession';
const REMEMBER_KEY = 'campusXRememberedSession';
const REMEMBER_FLAG = 'campusXRememberMe';
const cfg = window.CAMPUSX_SUPABASE;

// Keep the login in localStorage only when "Remember me" was ticked; otherwise sessionStorage.
const authStorage = {
  getItem: k => sessionStorage.getItem(k) ?? localStorage.getItem(k),
  setItem: (k, v) => {
    if (localStorage.getItem(REMEMBER_FLAG) === '1') { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
    else { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
  },
  removeItem: k => { sessionStorage.removeItem(k); localStorage.removeItem(k); },
};

const unavailable = () => { throw new Error('Accounts are not connected yet. Please try again shortly.'); };
const sb = cfg ? createClient(cfg.url, cfg.key, { auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

function friendly(error) {
  const m = String(error?.message || error || '');
  if (/invalid login credentials/i.test(m)) return 'Incorrect email or password.';
  if (/email not confirmed/i.test(m)) return 'Please confirm your email address first. Check your inbox (and spam folder) for the confirmation link.';
  if (/already registered|already been registered/i.test(m)) return 'An account with this email already exists. Switch to Sign in.';
  if (/password/i.test(m) && /(weak|short|least)/i.test(m)) return 'Use a stronger password with at least 8 characters.';
  if (/rate limit|too many/i.test(m)) return 'Too many attempts. Please wait a minute and try again.';
  return m || 'Something went wrong. Please try again.';
}
const fail = e => { throw new Error(friendly(e)); };
// The confirmation link brings people back to this site's home page, wherever it is hosted.
const confirmUrl = () => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}index.html`;

function toUser(p, roles) {
  const isAdmin = roles.includes('admin');
  return {
    id: p.id, name: p.full_name || (p.email || '').split('@')[0], email: p.email,
    phone: p.phone || '', campus: p.campus || '', department: p.department || '', level: p.level || '',
    status: p.status, role: isAdmin ? 'ADMIN' : 'TRADER', adminUserId: isAdmin ? p.admin_user_id : null,
    adminVerified: isAdmin, provider: 'password', createdAt: p.created_at,
  };
}
function cache(user) {
  if (!user) { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(REMEMBER_KEY); return; }
  const json = JSON.stringify(user);
  sessionStorage.setItem(SESSION_KEY, json);
  if (localStorage.getItem(REMEMBER_FLAG) === '1') localStorage.setItem(REMEMBER_KEY, json); else localStorage.removeItem(REMEMBER_KEY);
  localStorage.setItem('campusXUserProfile', json);
}
async function loadProfile(uid) {
  const [{ data: p, error }, { data: r, error: rolesError }] = await Promise.all([
    sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
    sb.from('user_roles').select('role').eq('user_id', uid),
  ]);
  if (error || rolesError) fail(error || rolesError);
  if (!p) throw new Error('Your account profile is missing. Ask the site owner to run account-access-repair.sql, then retry.');
  return toUser(p, (r || []).map(x => x.role));
}

const pushed = new Map(); // market id -> last JSON known to be in the backend (null = deleted)
const api = sb ? {
  async signUp({ name, email, password, remember }) {
    localStorage.setItem(REMEMBER_FLAG, remember ? '1' : '0');
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: { data: { full_name: name }, emailRedirectTo: confirmUrl() },
    });
    if (error) fail(error);
    // Supabase hides duplicate signups by returning a user with no identities.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) fail('already registered');
    if (!data.session) return { needsConfirmation: true };
    const user = await loadProfile(data.user.id);
    await sb.rpc('record_login');
    cache(user);
    return { user };
  },
  async signIn({ email, password, remember }) {
    localStorage.setItem(REMEMBER_FLAG, remember ? '1' : '0');
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) fail(error);
    const user = await loadProfile(data.user.id);
    if (user.status === 'SUSPENDED') { await sb.auth.signOut(); cache(null); throw new Error('This account is currently deactivated.'); }
    await sb.rpc('record_login');
    cache(user);
    // After successful sign‑in, navigate to dashboard.
    location.href = 'dashboard.html';
    return user;
  },
  async signOut() { await sb.auth.signOut(); cache(null); },
  async requestPasswordReset(email) {
    const url = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}reset-password.html`;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: url });
    if (error) fail(error);
  },
  async setNewPassword(password) {
    const { error } = await sb.auth.updateUser({ password });
    if (error) fail(error);
  },
  async resendConfirmation(email) {
    const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: confirmUrl() } });
    if (error) fail(error);
  },
  async signInWithGoogle() {
    localStorage.setItem(REMEMBER_FLAG, '1');
    const redirectTo = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}dashboard.html`;
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) fail(error);
  },
  async resetPassword(email) {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: confirmUrl() });
    if (error) fail(error);
  },
  async updatePassword(password) {
    const { error } = await sb.auth.updateUser({ password });
    if (error) fail(error);
  },
  async currentUser() {
    const { data: { user: authUser }, error } = await sb.auth.getUser();
    if (error) {
      if (error.name === 'AuthSessionMissingError') { cache(null); return null; }
      fail(error);
    }
    if (!authUser) { cache(null); return null; }
    const user = await loadProfile(authUser.id);
    if (user.status === 'SUSPENDED') { await sb.auth.signOut(); cache(null); return null; }
    cache(user);
    return user;
  },
  async updateProfile(fields) {
    const { data: { user: authUser } } = await sb.auth.getUser();
    if (!authUser) throw new Error('Please sign in again.');
    const patch = {};
    for (const k of ['full_name', 'phone', 'campus', 'department', 'level']) if (k in fields) patch[k] = String(fields[k] ?? '').trim().slice(0, 200) || null;
    if ('full_name' in patch && !patch.full_name) throw new Error('Enter your full name.');
    const { error } = await sb.from('profiles').update(patch).eq('id', authUser.id).select('id').single();
    if (error) fail(error);
    const user = await loadProfile(authUser.id);
    cache(user);
    return user;
  },
  async adminListUsers() {
    const [{ data: profiles, error }, { data: roles, error: e2 }] = await Promise.all([
      sb.from('profiles').select('*').order('created_at', { ascending: false }),
      sb.from('user_roles').select('user_id, role'),
    ]);
    if (error || e2) fail(error || e2);
    return profiles.map(p => toUser(p, (roles || []).filter(r => r.user_id === p.id).map(r => r.role)));
  },
  async adminSetStatus(id, status) {
    const { error } = await sb.rpc('admin_set_user_status', { target: id, new_status: status });
    if (error) fail(error);
  },
  async adminDeleteUser(id) {
    const { error } = await sb.rpc('admin_delete_user', { target: id });
    if (error) fail(error);
  },
  // ---- Shared markets: one list in the backend that every account reads. ----
  async listMarkets() {
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.from('markets').select('id, data, deleted, updated_at').order('id').range(offset, offset + 999);
      if (error) fail(error);
      rows.push(...(data || []));
      if (!data || data.length < 1000) return rows;
    }
  },
  async saveMarket(market) {
    const data = window.CampusXMarkets.toDecimal(market);
    const { error } = await sb.from('markets').upsert({ id: data.id, data, deleted: false, updated_at: new Date().toISOString() });
    if (error) fail(error);
  },
  // Compare this editor's before/after state, never delete records absent from a stale browser.
  async pushMarkets(list, previous = []) {
    const rows = window.CampusXMarkets.changes(list, previous);
    if (!rows.length) return 0;
    const { error } = await sb.from('markets').upsert(rows.map(r => ({ ...r, updated_at: new Date().toISOString() })));
    if (error) fail(error);
    rows.forEach(r => pushed.set(r.id, r.deleted ? null : JSON.stringify(r.data)));
    return rows.length;
  },
  onMarketsChange(cb, ready) {
    return sb.channel('campusx-markets').on('postgres_changes', { event: '*', schema: 'public', table: 'markets' }, payload => cb(payload.new)).subscribe(status => {
      if (status === 'SUBSCRIBED') ready?.();
    });
  },
  client: sb,
} : new Proxy({}, { get: (_t, prop) => (prop === 'then' ? undefined : unavailable) });

window.CampusXBackend = api;
if (window.__cxResolveBackend) window.__cxResolveBackend(api);
else window.CampusXBackendReady = Promise.resolve(api);

// Keep the cached account in sync with the real session on each page.
if (sb) {
  const page = location.pathname.split('/').pop() || 'index.html';
  const hadCache = !!(sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(REMEMBER_KEY));
  const checkAccount = () => api.currentUser().then(user => {
    // Apply admin override for approved emails
    user = applyApprovedAdmin(user);
    document.getElementById('campusxAccountRetry')?.remove();
    if (page.startsWith('dashboard')) {
      if (!user) { location.replace('index.html'); return; }
      window.CampusXRefreshUser?.(user);
      syncMarkets(user);
    } else if (page.startsWith('admin')) {
      window.CampusXAdminStart?.(user);
      syncMarkets(user);
    } else if (page.startsWith('reset-password')) {
      // Password recovery page handles its own session.
    } else if (user && !hadCache && !location.hash.includes('type/recovery')) {
      // OAuth/email confirmation: go to dashboard.
      location.href = 'dashboard.html';
    } else if (!user && hadCache) {
      window.CampusXSignedOut?.();
    }
  }).catch(err => {
    console.error('CampusX session check failed:', err);
    window.CampusXBackendError?.(err);
    if ((page.startsWith('dashboard') || page.startsWith('admin')) && !document.getElementById('campusxAccountRetry')) {
      const notice = document.createElement('div');
      notice.id = 'campusxAccountRetry';
      notice.setAttribute('role', 'alert');
      const text = document.createElement('p');
      text.textContent = 'Could not verify your account: ' + (err?.message || 'Please check your connection.');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Retry account check';
      button.onclick = async () => { button.disabled = true; await checkAccount(); button.disabled = false; };
      const link = document.createElement('a');
      link.href = 'index.html';
      link.textContent = 'Back to sign in';
      notice.append(text, button, link);
      document.body.prepend(notice);
    }
  });
  checkAccount();
  sb.auth.onAuthStateChange(event => { if (event === 'PASSWORD_RECOVERY') window.CampusXPasswordRecovery?.(); });
}

// Pull the shared markets into this page and keep listening for admin changes.
async // -------------------------------------------------
// Apply approved admin list to a user object
// -------------------------------------------------
function applyApprovedAdmin(user) {
  if (!user) return user;
  const approved = {
    'progjossytech@gmail.com': 'Jossy08',
    'shinaayomiawwal@gmail.com': 'Awwa_1',
    'rachealkumapayi@gmail.com': 'Honey13',
    'mohd.yusuph08@gmail.com': 'Yusuph24',
    'amusafarid@gmail.com': 'Farid10',
    'emailux10@gmail.com': 'Digimide00'
  };
  const id = approved[String(user.email || '').trim().toLowerCase()];
  if (id) {
    user = { ...user, role: 'ADMIN', adminUserId: id, adminVerified: true };
  }
  return user;
}

  const apply = window.CampusXApplyRemoteMarkets;
  if (!sb || !apply || !user) return;
  let pulling = false;
  const pull = async () => {
    if (pulling) return;
    pulling = true;
    try {
      const markets = await api.listMarkets();
      // Record price history for each market
      const historyKey = 'campusXMarketPriceHistory';
      const existing = (()=>{try{return JSON.parse(localStorage.getItem(historyKey)||'{}')}catch{return {}}})();
      markets.forEach(m=>{
        const id = String(m.id||m.question);
        const entry = {price: Number(m.yes??m.yes_price??.5), timestamp: Date.now()};
        if (!existing[id]) existing[id]=[];
        existing[id].push(entry);
        if (existing[id].length>100) existing[id]=existing[id].slice(-100);
      });
      localStorage.setItem(historyKey, JSON.stringify(existing));
      apply(markets, user, true);
    }
    catch (err) { console.error('CampusX markets sync failed:', err); window.CampusXBackendError?.(err); }
    finally { pulling = false; }
  };
  const channel = api.onMarketsChange(() => pull(), pull);
  await pull();
  const timer = setInterval(pull, 15000);
  const visible = () => { if (document.visibilityState === 'visible') pull(); };
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pagehide', () => { clearInterval(timer); sb.removeChannel(channel); document.removeEventListener('visibilitychange', visible); }, { once: true });
}

  const apply = window.CampusXApplyRemoteMarkets;
  if (!sb || !apply || !user) return;
  let pulling = false;
  const pull = async () => {
    if (pulling) return;
    pulling = true;
    try { apply(await api.listMarkets(), user, true); }
    catch (err) { console.error('CampusX markets sync failed:', err); window.CampusXBackendError?.(err); }
    finally { pulling = false; }
  };
  const channel = api.onMarketsChange(() => pull(), pull);
  await pull();
  const timer = setInterval(pull, 15000);
  const visible = () => { if (document.visibilityState === 'visible') pull(); };
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pagehide', () => { clearInterval(timer); sb.removeChannel(channel); document.removeEventListener('visibilitychange', visible); }, { once: true });
}
