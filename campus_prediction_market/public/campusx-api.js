// CampusX 2.0 API Client & Live WebSocket Bridge
// Connects the existing frontend UI to the rebuilt TypeScript + Supabase + LMSR backend.
(() => {
  const getBaseUrl = () => (window.CAMPUSX_API_URL || '').replace(/\/$/, '');

  async function getAccessToken() {
    try {
      const cfg = window.CAMPUSX_SUPABASE;
      if (window.__campusxSupabaseClient) {
        const { data } = await window.__campusxSupabaseClient.auth.getSession();
        if (data?.session?.access_token) return data.session.access_token;
      }
      if (cfg && window.supabase?.createClient) {
        const authStorage = {
          getItem: (k) => sessionStorage.getItem(k) ?? localStorage.getItem(k),
          setItem: (k, v) => {
            if (localStorage.getItem('campusXRememberMe') === '1') { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
            else { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
          },
          removeItem: (k) => { sessionStorage.removeItem(k); localStorage.removeItem(k); },
        };
        const client = window.__campusxSupabaseClient || (window.__campusxSupabaseClient = window.supabase.createClient(cfg.url, cfg.key, {
          auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        }));
        const { data } = await client.auth.getSession();
        if (data?.session?.access_token) return data.session.access_token;
      }
      for (const store of [sessionStorage, localStorage]) {
        for (let i = 0; i < store.length; i++) {
          const k = store.key(i);
          if (k && /^sb-.*-auth-token$/i.test(k)) {
            const parsed = JSON.parse(store.getItem(k) || 'null');
            if (parsed?.access_token) return parsed.access_token;
          }
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async function request(path, options = {}) {
    const token = await getAccessToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${getBaseUrl()}${path}`, {
      ...options,
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function newIdempotencyKey() {
    return (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  }

  function connectLiveMarkets(onUpdate) {
    const base = getBaseUrl();
    const wsProto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = base
      ? base.replace(/^http/i, 'ws') + '/ws/markets'
      : `${wsProto}//${location.host}/ws/markets`;

    let ws;
    let closed = false;
    function connect() {
      if (closed) return;
      try {
        ws = new WebSocket(wsUrl);
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'MARKET_UPDATE' && typeof onUpdate === 'function') {
              onUpdate(msg);
            }
          } catch {}
        };
        ws.onclose = () => {
          if (!closed) setTimeout(connect, 4000);
        };
      } catch {}
    }
    connect();
    return () => {
      closed = true;
      try { ws?.close(); } catch {}
    };
  }

  window.CampusXApi = {
    request,
    getMe: () => request('/api/auth/me'),
    updateProfile: (body) => request('/api/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),
    updatePreferences: (body) => request('/api/auth/preferences', { method: 'PUT', body: JSON.stringify(body) }),
    listMarkets: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/api/markets${qs ? `?${qs}` : ''}`);
    },
    getMarket: (id) => request(`/api/markets/${encodeURIComponent(id)}`),
    getMarketHistory: (id, range = '1M') => request(`/api/markets/${encodeURIComponent(id)}/history?range=${encodeURIComponent(range)}`),
    quoteTrade: (marketId, body) =>
      request(`/api/markets/${encodeURIComponent(marketId)}/quote`, { method: 'POST', body: JSON.stringify(body) }),
    executeTrade: (body) =>
      request('/api/trades', {
        method: 'POST',
        headers: { 'Idempotency-Key': newIdempotencyKey() },
        body: JSON.stringify(body),
      }),
    getPortfolio: () => request('/api/portfolio'),
    getWallet: () => request('/api/wallet'),
    claimSandboxCredits: (amountNgn) =>
      request('/api/wallet/sandbox-credit', {
        method: 'POST',
        headers: { 'Idempotency-Key': newIdempotencyKey() },
        body: JSON.stringify({ amountNgn }),
      }),
    initDeposit: (amountNgn, callbackUrl) =>
      request('/api/wallet/deposits/init', {
        method: 'POST',
        headers: { 'Idempotency-Key': newIdempotencyKey() },
        body: JSON.stringify({ amountNgn, callbackUrl }),
      }),
    getNotifications: () => request('/api/community/notifications'),
    markNotificationRead: (id) => request(`/api/community/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
    markAllNotificationsRead: () => request('/api/community/notifications/read-all', { method: 'POST' }),
    getWatchlist: () => request('/api/community/watchlist'),
    addToWatchlist: (marketId) => request(`/api/community/watchlist/${encodeURIComponent(marketId)}`, { method: 'POST' }),
    removeFromWatchlist: (marketId) => request(`/api/community/watchlist/${encodeURIComponent(marketId)}`, { method: 'DELETE' }),
    getSuggestions: () => request('/api/community/suggestions'),
    submitSuggestion: (body) => request('/api/community/suggestions', { method: 'POST', body: JSON.stringify(body) }),
    getAnnouncements: () => request('/api/community/announcements'),
    getCategories: () => request('/api/markets/categories'),
    getColleges: () => request('/api/markets/colleges'),
    // Admin endpoints
    adminOverview: () => request('/api/admin/overview'),
    adminRisk: () => request('/api/admin/risk'),
    adminFinance: () => request('/api/admin/finance'),
    adminListUsers: () => request('/api/admin/users'),
    adminUpdateUserStatus: (id, status, reason) =>
      request(`/api/admin/users/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      }),
    adminListRoles: () => request('/api/admin/roles'),
    adminAssignRole: (body) => request('/api/admin/roles/assign', { method: 'POST', body: JSON.stringify(body) }),
    adminRevokeRole: (body) => request('/api/admin/roles/revoke', { method: 'POST', body: JSON.stringify(body) }),
    adminCreateMarket: (body) => request('/api/admin/markets', { method: 'POST', body: JSON.stringify(body) }),
    adminUpdateMarketStatus: (id, status, reason) =>
      request(`/api/admin/markets/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      }),
    adminProposeResolution: (id, body) =>
      request(`/api/admin/markets/${encodeURIComponent(id)}/propose-resolution`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    adminApproveSettlement: (id) =>
      request(`/api/admin/markets/${encodeURIComponent(id)}/approve-settlement`, { method: 'POST' }),
    adminAuditLogs: () => request('/api/admin/audit-logs'),
    connectLiveMarkets,
  };
})();
