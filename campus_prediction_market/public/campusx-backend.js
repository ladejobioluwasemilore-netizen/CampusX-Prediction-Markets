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
const sb = cfg ? (window.__campusxSupabaseClient || (window.__campusxSupabaseClient = createClient(cfg.url, cfg.key, { auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }))) : null;
let isRecoveryFlow = /[?&#](?:type=recovery|recovery=1)\b/i.test(location.search + location.hash);
if (sb) {
  sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      isRecoveryFlow = true;
      window.CampusXPasswordRecovery?.();
    }
  });
}

const OAUTH_PENDING_KEY = 'campusXOAuthPending';
const OAUTH_ERROR_KEY = 'campusXOAuthError';

function readOAuthErrorFromUrl() {
  const searchParams = new URLSearchParams(location.search);
  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
  const err = searchParams.get('error') || hashParams.get('error');
  const desc = searchParams.get('error_description') || hashParams.get('error_description');
  if (!err && !desc) return null;
  const cleanUrl = location.pathname + (searchParams.get('error') ? '' : location.search);
  try { history.replaceState(null, '', cleanUrl || '/'); } catch {}
  const message = (desc || err || 'Google sign-in failed.').replace(/\+/g, ' ');
  if (/provider is not enabled|unsupported provider/i.test(message)) {
    return 'Google sign-in is not enabled yet in Supabase. Please use email and password, or ask the admin to enable the Google provider.';
  }
  return message;
}

async function isGoogleProviderEnabled() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${cfg.url}/auth/v1/settings`, {
      headers: { apikey: cfg.key },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return true; // Let Supabase handle it if settings endpoint is unreachable
    const data = await res.json();
    return data?.external?.google !== false;
  } catch {
    return true;
  }
}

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

function toUser(p, roles, authUser = null) {
  const isAdmin = roles.includes('admin');
  const provider = authUser?.app_metadata?.provider || 'password';
  return {
    id: p.id, name: p.full_name || authUser?.user_metadata?.full_name || authUser?.user_metadata?.name || (p.email || '').split('@')[0], email: p.email,
    phone: p.phone || '', campus: p.campus || '', department: p.department || '', level: p.level || '',
    status: p.status, role: isAdmin ? 'ADMIN' : 'TRADER', adminUserId: isAdmin ? p.admin_user_id : null,
    adminVerified: isAdmin, provider, createdAt: p.created_at,
  };
}
function cache(user) {
  if (!user) { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(REMEMBER_KEY); return; }
  const json = JSON.stringify(user);
  sessionStorage.setItem(SESSION_KEY, json);
  if (localStorage.getItem(REMEMBER_FLAG) === '1') localStorage.setItem(REMEMBER_KEY, json); else localStorage.removeItem(REMEMBER_KEY);
  localStorage.setItem('campusXUserProfile', json);
}
async function loadProfile(uid, authUser = null) {
  try {
    if (window.CampusXApi?.getMe) {
      const me = await window.CampusXApi.getMe();
      if (me?.user) {
        const u = me.user;
        return toUser(
          { id: u.id, email: u.email, full_name: u.full_name, phone: u.phone, campus: u.campus, department: u.department, level: u.level, status: u.status, admin_user_id: u.roles?.[0] || null, created_at: u.created_at },
          u.isAdmin ? ['admin'] : [],
          authUser
        );
      }
    }
  } catch {}
  const fetchOnce = () => Promise.all([
    sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
    sb.from('admin_roles').select('role_code').eq('user_id', uid).eq('status', 'ACTIVE'),
  ]);
  let [{ data: p, error }, { data: r }] = await fetchOnce();
  if (error) fail(error);
  for (let attempt = 0; attempt < 2 && !p; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 600));
    ([{ data: p, error }, { data: r }] = await fetchOnce());
    if (error) fail(error);
  }
  if (!p) throw new Error('Your account profile is missing. Please refresh and try again.');
  return toUser(p, (r || []).length ? ['admin'] : [], authUser);
}

let resolvedMarketsMeta = null;
async function resolveMarketsTable() {
  if (resolvedMarketsMeta?.mode === 'json') return resolvedMarketsMeta;
  const checkShared = await sb.from('shared_markets').select('id, data, deleted, updated_at').limit(1);
  if (!checkShared.error) {
    window.CampusXMarketsSchemaError = null;
    resolvedMarketsMeta = { table: 'shared_markets', mode: 'json' };
    return resolvedMarketsMeta;
  }
  const checkLegacyJson = await sb.from('markets').select('id, data, deleted, updated_at').limit(1);
  if (!checkLegacyJson.error) {
    window.CampusXMarketsSchemaError = null;
    resolvedMarketsMeta = { table: 'markets', mode: 'json' };
    return resolvedMarketsMeta;
  }
  window.CampusXMarketsSchemaError = 'Run the updated shared-markets-setup.sql in Supabase SQL Editor to enable cross-device market publishing and management.';
  resolvedMarketsMeta = { table: 'markets', mode: 'relational' };
  return resolvedMarketsMeta;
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
    if (location.protocol === 'file:') {
      throw new Error('Google sign-in requires opening the site over http:// or https:// rather than a local file.');
    }
    const enabled = await isGoogleProviderEnabled();
    if (!enabled) {
      throw new Error('Google sign-in is not enabled yet in Supabase (Authentication → Providers → Google). Please use email and password for now.');
    }
    localStorage.setItem(REMEMBER_FLAG, '1');
    sessionStorage.setItem(OAUTH_PENDING_KEY, '1');
    const base = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}`;
    const redirectTo = `${base}dashboard.html`;
    const { data, error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) {
      sessionStorage.removeItem(OAUTH_PENDING_KEY);
      fail(error);
    }
    if (data?.url && location.href !== data.url) {
      location.assign(data.url);
    }
  },
  async resetPassword(email) {
    const url = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}reset-password.html`;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: url });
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
    const user = await loadProfile(authUser.id, authUser);
    if (user.status === 'SUSPENDED') { await sb.auth.signOut(); cache(null); throw new Error('This account is currently deactivated.'); }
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
      sb.from('admin_roles').select('user_id, role_code').eq('status', 'ACTIVE'),
    ]);
    if (error || e2) fail(error || e2);
    return profiles.map(p => toUser(p, (roles || []).some(r => r.user_id === p.id) ? ['admin'] : []));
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
    const meta = await resolveMarketsTable();
    const rows = [];
    if (meta.mode === 'relational') {
      const { data, error } = await sb.from('markets').select('id, question, category, description, yes_price, status, closes_at, resolution_criteria, result_source, outcome, created_at').order('created_at', { ascending: false });
      if (error) fail(error);
      return (data || []).map(r => {
        const y = Number(r.yes_price) || 0.5;
        return {
          id: String(r.id),
          deleted: false,
          updated_at: r.created_at || new Date().toISOString(),
          data: {
            id: String(r.id),
            question: r.question,
            category: r.category,
            desc: r.description || '',
            yes: y,
            no: Number((1 - y).toFixed(4)),
            priceFormat: 'share',
            status: r.status || 'OPEN',
            close: r.closes_at,
            criteria: r.resolution_criteria,
            source: r.result_source,
            finalOutcome: r.outcome || null,
          },
        };
      });
    }
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.from(meta.table).select('id, data, deleted, updated_at').order('id').range(offset, offset + 999);
      if (error) fail(error);
      rows.push(...(data || []));
      if (!data || data.length < 1000) return rows;
    }
  },
  async saveMarket(market) {
    const meta = await resolveMarketsTable();
    if (meta.mode === 'relational') {
      throw new Error('Cross-device market sync needs shared-markets-setup.sql run once in Supabase SQL Editor.');
    }
    const data = window.CampusXMarkets.toDecimal(market);
    const { error } = await sb.from(meta.table).upsert({ id: data.id, data, deleted: false, updated_at: new Date().toISOString() });
    if (error) fail(error);
  },
  // Compare this editor's before/after state, never delete records absent from a stale browser.
  async pushMarkets(list, previous = []) {
    const meta = await resolveMarketsTable();
    if (meta.mode === 'relational') {
      throw new Error('Cross-device market sync needs shared-markets-setup.sql run once in Supabase SQL Editor.');
    }
    const rows = window.CampusXMarkets.changes(list, previous);
    if (!rows.length) return 0;
    const { error } = await sb.from(meta.table).upsert(rows.map(r => ({ ...r, updated_at: new Date().toISOString() })));
    if (error) fail(error);
    rows.forEach(r => pushed.set(r.id, r.deleted ? null : JSON.stringify(r.data)));
    return rows.length;
  },
  onMarketsChange(cb, ready) {
    const table = resolvedMarketsMeta?.table || 'shared_markets';
    return sb.channel('campusx-markets-' + table).on('postgres_changes', { event: '*', schema: 'public', table }, payload => cb(payload.new)).subscribe(status => {
      if (status === 'SUBSCRIBED') ready?.();
    });
  },
  async loadUserState() {
    const { data: authData } = await sb.auth.getUser();
    const uid = authData?.user?.id;
    if (!uid) return null;
    const { data, error } = await sb.from('user_states').select('data, updated_at').eq('user_id', uid).maybeSingle();
    if (error) {
      if (/relation .* does not exist|schema cache|42P01|PGRST205/i.test(String(error.message || error.code || ''))) {
        window.CampusXWorkspaceSchemaError = true;
        return null;
      }
      fail(error);
    }
    window.CampusXWorkspaceSchemaError = false;
    return data ? { ...(data.data || {}), updatedAt: data.updated_at || data.data?.updatedAt } : null;
  },
  async saveUserState(payload) {
    const { data: authData } = await sb.auth.getUser();
    const uid = authData?.user?.id;
    if (!uid || window.CampusXWorkspaceSchemaError) return false;
    const { error } = await sb.from('user_states').upsert({ user_id: uid, data: payload, updated_at: new Date().toISOString() });
    if (error) {
      if (/relation .* does not exist|schema cache|42P01|PGRST205/i.test(String(error.message || error.code || ''))) {
        window.CampusXWorkspaceSchemaError = true;
        return false;
      }
      fail(error);
    }
    return true;
  },
  async listWalletRequests() {
    const { data, error } = await sb.from('wallet_requests').select('*').order('created_at', { ascending: false }).limit(250);
    if (error) {
      if (/relation .* does not exist|schema cache|42P01|PGRST205/i.test(String(error.message || error.code || ''))) {
        window.CampusXWorkspaceSchemaError = true;
        return [];
      }
      fail(error);
    }
    window.CampusXWorkspaceSchemaError = false;
    return (data || []).map(r => ({
      ...(r.data || {}),
      id: r.id,
      ref: r.id,
      userId: r.user_id,
      userEmail: r.user_email,
      userName: r.user_name,
      type: r.type,
      amount: Number(r.amount || 0),
      bank: r.bank,
      account: r.account,
      accountName: r.account_name,
      status: r.status || 'Pending',
      date: r.created_at || r.data?.date,
      reviewedAt: r.reviewed_at,
      reviewedBy: r.reviewed_by,
    }));
  },
  async submitWalletRequest(req) {
    const { data: authData } = await sb.auth.getUser();
    const authUser = authData?.user;
    if (!authUser) throw new Error('Sign in required.');
    const row = {
      id: String(req.ref || req.id),
      user_id: authUser.id,
      user_email: req.userEmail || authUser.email || '',
      user_name: req.userName || '',
      type: req.type,
      amount: Number(req.amount || 0),
      bank: req.bank || '',
      account: req.account || '',
      account_name: req.accountName || '',
      status: 'Pending',
      data: req,
      created_at: req.date || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { error } = await sb.from('wallet_requests').insert(row);
    if (error) {
      if (/relation .* does not exist|schema cache|42P01|PGRST205/i.test(String(error.message || error.code || ''))) {
        window.CampusXWorkspaceSchemaError = true;
        return false;
      }
      fail(error);
    }
    return true;
  },
  async reviewWalletRequest(id, nextStatus) {
    const { data: authData } = await sb.auth.getUser();
    const reviewer = authData?.user?.email || 'admin';
    const reviewedAt = new Date().toISOString();
    const { data: reqRow, error: fetchErr } = await sb.from('wallet_requests').select('*').eq('id', String(id)).maybeSingle();
    if (fetchErr) fail(fetchErr);
    if (!reqRow) throw new Error('Wallet request not found.');
    if (reqRow.status !== 'Pending') throw new Error('This request has already been reviewed.');
    const { error } = await sb.from('wallet_requests').update({
      status: nextStatus,
      reviewed_by: reviewer,
      reviewed_at: reviewedAt,
      updated_at: reviewedAt,
    }).eq('id', String(id)).eq('status', 'Pending');
    if (error) fail(error);
    // Sync the balance & transaction status on the requesting user's user_states record.
    if (reqRow.user_id && reqRow.user_id !== authData?.user?.id) {
      const { data: uRow } = await sb.from('user_states').select('data').eq('user_id', reqRow.user_id).maybeSingle();
      const baseData = (uRow?.data && typeof uRow.data === 'object') ? uRow.data : { balance: 0, walletRealModeMigrated: true, positions: [], transactions: [] };
      const uData = { ...baseData, walletRealModeMigrated: true };
      const txs = Array.isArray(uData.transactions) ? uData.transactions.map(t => ({ ...t })) : [];
      const tx = txs.find(t => String(t.ref || t.id) === String(id));
      if (tx) {
        tx.status = nextStatus;
        tx.reviewedAt = reviewedAt;
      } else if (reqRow.data && typeof reqRow.data === 'object') {
        txs.unshift({ ...reqRow.data, status: nextStatus, reviewedAt });
      }
      const amt = Number(reqRow.amount || 0);
      const currentBal = baseData.walletRealModeMigrated === true ? Number(uData.balance || 0) : 0;
      if (reqRow.type === 'Deposit' && nextStatus === 'Completed') uData.balance = currentBal + amt;
      else if (reqRow.type === 'Withdrawal' && nextStatus === 'Rejected') uData.balance = currentBal + amt;
      else uData.balance = currentBal;
      uData.transactions = txs;
      uData.updatedAt = reviewedAt;
      await sb.from('user_states').upsert({ user_id: reqRow.user_id, data: uData, updated_at: reviewedAt });
    }
    return { id: String(id), status: nextStatus, reviewedAt, reviewedBy: reviewer, userId: reqRow.user_id, type: reqRow.type, amount: Number(reqRow.amount || 0) };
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
  const oauthError = readOAuthErrorFromUrl();
  const isOAuthReturn = sessionStorage.getItem(OAUTH_PENDING_KEY) === '1'
    || /[?&]code=/.test(location.search)
    || /access_token=/.test(location.hash);

  if (oauthError) {
    sessionStorage.removeItem(OAUTH_PENDING_KEY);
    sessionStorage.setItem(OAUTH_ERROR_KEY, oauthError);
    if (page.startsWith('dashboard') || page.startsWith('admin')) {
      location.replace('index.html');
    } else {
      window.CampusXOAuthError?.(oauthError);
    }
  }

  let handledOAuthLogin = false;
  const waitForOAuthSession = async () => {
    const { data: first } = await sb.auth.getSession();
    if (first?.session) return first.session;
    const code = new URLSearchParams(location.search).get('code');
    if (code && typeof sb.auth.exchangeCodeForSession === 'function') {
      try {
        const { data } = await sb.auth.exchangeCodeForSession(code);
        if (data?.session) return data.session;
      } catch {}
    }
    return new Promise(resolve => {
      const timer = setTimeout(() => { sub?.unsubscribe?.(); resolve(null); }, 2500);
      const { data: { subscription: sub } } = sb.auth.onAuthStateChange((_ev, session) => {
        if (session) {
          clearTimeout(timer);
          sub?.unsubscribe?.();
          resolve(session);
        }
      });
    });
  };

  const checkAccount = async () => {
    try {
      if (isOAuthReturn) {
        await waitForOAuthSession();
      }
      let user = await api.currentUser();
      // Apply admin override for approved emails
      user = applyApprovedAdmin(user);
      document.getElementById('campusxAccountRetry')?.remove();

      if (user && isOAuthReturn && !handledOAuthLogin) {
        handledOAuthLogin = true;
        sessionStorage.removeItem(OAUTH_PENDING_KEY);
        try { await sb.rpc('record_login'); } catch {}
        // Re-fetch user after record_login in case admin role was just granted on first confirmed login
        try { user = applyApprovedAdmin(await api.currentUser()); } catch {}
        if (/[?&]code=/.test(location.search) || /access_token=/.test(location.hash)) {
          try { history.replaceState(null, '', location.pathname); } catch {}
        }
      }

      if (page.startsWith('dashboard')) {
        if (!user) {
          sessionStorage.removeItem(OAUTH_PENDING_KEY);
          location.replace('index.html');
          return;
        }
        window.CampusXRefreshUser?.(user);
        syncMarkets(user);
        syncWorkspace(user);
      } else if (page.startsWith('admin')) {
        window.CampusXAdminStart?.(user);
        syncMarkets(user);
      } else if (page.startsWith('reset-password')) {
        // Password recovery page handles its own session.
      } else if (isRecoveryFlow) {
        // Stay on index and open the "Set a new password" prompt.
        window.CampusXPasswordRecovery?.();
      } else if (user && (isOAuthReturn || !hadCache)) {
        // OAuth/email confirmation: go to dashboard.
        location.href = 'dashboard.html';
      } else if (!user && hadCache) {
        window.CampusXSignedOut?.();
      }
    } catch (err) {
      console.error('CampusX session check failed:', err);
      sessionStorage.removeItem(OAUTH_PENDING_KEY);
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
    }
  };
  if (!oauthError) checkAccount();
  sb.auth.onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY') {
      isRecoveryFlow = true;
      window.CampusXPasswordRecovery?.();
    } else if (event === 'SIGNED_IN' && isOAuthReturn && !handledOAuthLogin && !isRecoveryFlow) checkAccount();
  });
}

// Apply approved admin list to a user object
function applyApprovedAdmin(user) {
  if (!user) return user;
  const approved = {
    'progjossytech@gmail.com': 'Jossy08',
    'shinaayomiawwal@gmail.com': 'Awwa_1',
    'rachealkumapayi@gmail.com': 'Honey13',
    'mohd.yusuph08@gmail.com': 'Yusuph24',
    'amusafarid@gmail.com': 'Farid10',
    'digimide1@gmail.com': 'Digimide00',
    'emailux10@gmail.com': 'Digimide00'
  };
  const id = approved[String(user.email || '').trim().toLowerCase()];
  if (id) {
    user = { ...user, role: 'ADMIN', adminUserId: id, adminVerified: true };
  }
  return user;
}

// Pull the shared markets into this page and keep listening for admin changes.
async function syncMarkets(user) {
  const apply = window.CampusXApplyRemoteMarkets;
  if (!sb || !apply || !user) return;
  let pulling = false;
  let channel = null;
  const pull = async () => {
    if (pulling || window.__cxMarketSaveInFlight > 0) return;
    pulling = true;
    try {
      const markets = await api.listMarkets();
      if (window.__cxMarketSaveInFlight > 0) return;
      // Record price history for each market
      const historyKey = 'campusXMarketPriceHistory';
      const existing = (()=>{try{return JSON.parse(localStorage.getItem(historyKey)||'{}')}catch{return {}}})();
      markets.forEach(m=>{
        const row = m.data || m;
        const id = String(m.id || row.question);
        const entry = {price: Number(row.yes ?? row.yes_price ?? .5), timestamp: Date.now()};
        if (!existing[id]) existing[id]=[];
        existing[id].push(entry);
        if (existing[id].length>100) existing[id]=existing[id].slice(-100);
      });
      localStorage.setItem(historyKey, JSON.stringify(existing));
      apply(markets, user, true);
      // Refresh UI in-place after remote markets are applied without rebuilding existing cards
      if (window.chartSeriesCache) window.chartSeriesCache = {};
      if (typeof window.updateMarketCards === 'function' && document.querySelector('#marketGrid .market-card')) {
        window.updateMarketCards();
      } else if (typeof window.renderMarkets === 'function') {
        window.renderMarkets();
      }
      if (window.activeMarket) window.updateMarketChart?.(false);
    }
    catch (err) { console.error('CampusX markets sync failed:', err); window.CampusXBackendError?.(err); }
    finally { pulling = false; }
  };
  await pull();
  window.CampusXPullMarkets = pull;
  channel = api.onMarketsChange(() => pull(), pull);
  const timer = setInterval(pull, 4000);
  const visible = () => { if (document.visibilityState === 'visible') pull(); };
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pagehide', () => { clearInterval(timer); if (channel) sb.removeChannel(channel); document.removeEventListener('visibilitychange', visible); }, { once: true });
}

// Sync user state (balance, positions, transactions, orders, alerts, challenge entries) & wallet requests.
async function syncWorkspace(user) {
  if (!sb || !user) return;
  let pulling = false;
  const pullWorkspace = async () => {
    if (pulling || window.__cxUserStateSaveInFlight > 0) return;
    pulling = true;
    try {
      const [remoteState, walletRows] = await Promise.all([
        api.loadUserState(),
        api.listWalletRequests(),
      ]);
      if (window.__cxUserStateSaveInFlight > 0) return;
      window.CampusXApplyUserState?.(remoteState, user);
      if (Array.isArray(walletRows)) window.CampusXApplyWalletRequests?.(walletRows, user);
    } catch (err) {
      console.warn('CampusX workspace sync failed:', err);
    } finally {
      pulling = false;
    }
  };
  await pullWorkspace();
  window.CampusXPullWorkspace = pullWorkspace;
  const channel = sb.channel('campusx-workspace-' + user.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'user_states', filter: 'user_id=eq.' + user.id }, () => pullWorkspace())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'wallet_requests' }, () => pullWorkspace())
    .subscribe();
  const timer = setInterval(pullWorkspace, 6000);
  const visible = () => { if (document.visibilityState === 'visible') pullWorkspace(); };
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pagehide', () => { clearInterval(timer); sb.removeChannel(channel); document.removeEventListener('visibilitychange', visible); }, { once: true });
}
