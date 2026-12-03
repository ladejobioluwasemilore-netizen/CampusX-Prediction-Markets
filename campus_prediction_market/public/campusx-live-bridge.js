// CampusX 2.0 Live API Bridge for Dashboard & Landing Page
// Replaces legacy localStorage financial/market paths with server-verified CampusX 2.0 API calls.
(() => {
  const fmt = (kobo) =>
    '₦' + (Number(kobo || 0) / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  async function syncWalletAndPortfolio() {
    if (!window.CampusXApi) return;
    try {
      const [meRes, walletRes, portRes, notifRes] = await Promise.all([
        window.CampusXApi.getMe().catch(() => null),
        window.CampusXApi.getWallet(),
        window.CampusXApi.getPortfolio(),
        window.CampusXApi.getNotifications().catch(() => ({ notifications: [] })),
      ]);
      if (meRes?.user) {
        window.__campusxCurrentUser = meRes.user;
        window.dispatchEvent(new CustomEvent('campusx:user', { detail: { user: meRes.user } }));
      }
      const availKobo = Number(walletRes?.wallet?.available_kobo || 0);
      const isSandbox = walletRes?.mode === 'sandbox';

      document.querySelectorAll('.balance, #walletBalanceDisplay, .balance-chip').forEach((el) => {
        el.textContent = fmt(availKobo);
      });
      document.querySelectorAll('.account-tag').forEach((el) => {
        el.textContent = isSandbox ? 'SANDBOX CREDITS (NON-MONETARY)' : 'LIVE NGN';
      });
      window.__campusxLiveWallet = walletRes;
      window.__campusxLivePortfolio = portRes;
      window.__campusxLiveNotifications = notifRes?.notifications || [];
      window.dispatchEvent(
        new CustomEvent('campusx:synced', {
          detail: { wallet: walletRes, portfolio: portRes, notifications: window.__campusxLiveNotifications },
        })
      );
    } catch {
      // User is not signed in yet; public market browsing still works
    }
  }

  async function quoteSelection(marketId, outcomeId, side, shares) {
    if (!window.CampusXApi?.quoteTrade) throw new Error('CampusX API client not loaded');
    return window.CampusXApi.quoteTrade(marketId, { outcomeId, side, shares });
  }

  async function executeSlipViaApi(selections, stakeNgnPerMarket) {
    if (!window.CampusXApi) throw new Error('CampusX API client not loaded');
    const results = [];
    for (const item of selections) {
      const m = (window.__campusxLiveMarkets || []).find((x) => String(x.id) === String(item.marketId));
      const outcomeObj = m?.outcomes?.find((o) => o.code.toUpperCase() === String(item.side).toUpperCase());
      if (!m || !outcomeObj) {
        throw new Error(`Market or outcome not found on server for "${item.question}"`);
      }
      const price = Number(outcomeObj.price || item.price || 0.5);
      const shares = Math.max(0.01, Number((stakeNgnPerMarket / price).toFixed(4)));
      const res = await window.CampusXApi.executeTrade({
        marketId: m.id,
        outcomeId: outcomeObj.id,
        side: 'BUY',
        shares,
      });
      results.push(res);
    }
    await syncWalletAndPortfolio();
    return results;
  }

  async function claimSandboxCredits(amountNgn) {
    if (!window.CampusXApi) throw new Error('CampusX API client not loaded');
    const res = await window.CampusXApi.claimSandboxCredits(Number(amountNgn));
    await syncWalletAndPortfolio();
    return res;
  }

  async function refreshMarketsFromApi() {
    if (!window.CampusXApi) return [];
    try {
      const { markets } = await window.CampusXApi.listMarkets();
      window.__campusxLiveMarkets = markets || [];
      window.dispatchEvent(new CustomEvent('campusx:markets', { detail: { markets: window.__campusxLiveMarkets } }));
      return window.__campusxLiveMarkets;
    } catch {
      return [];
    }
  }

  window.CampusXLiveBridge = {
    syncWalletAndPortfolio,
    executeSlipViaApi,
    claimSandboxCredits,
    refreshMarketsFromApi,
    quoteSelection,
  };

  function boot() {
    refreshMarketsFromApi();
    syncWalletAndPortfolio();
    if (window.__campusxSupabaseClient?.auth?.onAuthStateChange) {
      window.__campusxSupabaseClient.auth.onAuthStateChange((ev) => {
        if (ev === 'SIGNED_IN' || ev === 'TOKEN_REFRESHED') syncWalletAndPortfolio();
      });
    }
    setTimeout(syncWalletAndPortfolio, 800);
    window.CampusXApi?.connectLiveMarkets?.(() => {
      refreshMarketsFromApi();
    });
  }

  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot, { once: true });
})();
