// Market Fluctuation & Admin Override Module
// -------------------------------------------------
// This module adds a simple stochastic price fluctuation algorithm that runs
// every 4 seconds. It also provides admin utilities to set temporary prices
// for individual markets and to publish final market outcomes that settle
// user positions.

(() => {
  // Load any persisted admin overrides
  const loadOverrides = () => {
    try { return JSON.parse(localStorage.getItem('adminOverrides') || '{}'); } catch { return {}; }
  };
  const saveOverrides = (obj) => {
    localStorage.setItem('adminOverrides', JSON.stringify(obj));
  };

  // In‑memory cache of overrides (mirrors localStorage)
  let adminOverrides = loadOverrides();
  window.adminOverrides = adminOverrides; // expose for debugging

  // Apply overrides to the current markets array (called after sync or before render)
  const applyAdminOverrides = () => {
    const now = Date.now();
    let changed = false;
    Object.entries(adminOverrides).forEach(([id, o]) => {
      if (now > o.expires) {
        delete adminOverrides[id];
        changed = true;
        return;
      }
      const m = markets.find(mk => String(mk.id) === String(id));
      if (m) {
        // Clamp to valid range 0.01‑0.99
        const yes = Math.min(0.99, Math.max(0.01, o.yes));
        m.yes = Number(yes.toFixed(4));
        m.no = Number((1 - yes).toFixed(4));
        changed = true;
      }
    });
    if (changed) {
      saveOverrides(adminOverrides);
      // Ensure UI reflects the overridden values without rebuilding existing grid DOM
      if (window.chartSeriesCache) window.chartSeriesCache = {};
      if (typeof window.updateMarketCards === 'function' && document.querySelector('#marketGrid .market-card')) window.updateMarketCards();
      else if (typeof window.renderMarkets === 'function') window.renderMarkets();
      if (typeof window.updateMarketChart === 'function') window.updateMarketChart(false);
    }
  };

  // Public admin helper: set a temporary price for a market (duration in ms)
  window.setTempPrice = (marketId, yesPrice, durationMs = 60000) => {
    const yes = Number(yesPrice);
    if (!Number.isFinite(yes) || yes <= 0 || yes >= 1) {
      console.warn('setTempPrice: price must be between 0 and 1 (exclusive)');
      return;
    }
    adminOverrides[marketId] = { yes, expires: Date.now() + durationMs };
    saveOverrides(adminOverrides);
    applyAdminOverrides();
  };

  // Public admin helper: publish final result for a market (outcome = 'YES' | 'NO')
  window.publishMarketResult = (marketId, outcome) => {
    const m = markets.find(mk => String(mk.id) === String(marketId));
    if (!m) { console.warn('publishMarketResult: market not found'); return; }
    // Close the market
    m.status = 'CLOSED';
    // Set final prices based on outcome (use current prices as final)
    const finalYes = m.yes;
    const finalNo = m.no;
    // Settle positions that belong to this market
    positions.forEach(pos => {
      if (pos.marketId !== marketId && pos.id !== marketId) return; // legacy field support
      if (pos.status !== 'OPEN') return;
      const win = (outcome === 'YES' && pos.side === 'YES') || (outcome === 'NO' && pos.side === 'NO');
      if (win) {
        const price = outcome === 'YES' ? finalYes : finalNo;
        const payout = Number(pos.shares) * price;
        pos.payout = payout;
        pos.status = 'WON';
      } else {
        pos.payout = 0;
        pos.status = 'LOST';
      }
    });
    // Persist changes and refresh UI
    persistMarkets();
    renderPositions();
    if (typeof window.renderMarkets === 'function') window.renderMarkets();
    if (typeof window.updateMarketChart === 'function') window.updateMarketChart();
  };

  // Core stochastic fluctuation (runs when no admin override is present)
  const fluctuateMarkets = () => {
    if (document.hidden) return;
    if (typeof markets === 'undefined' || !Array.isArray(markets) || typeof persistMarkets !== 'function') return;
    const now = Date.now();
    // First, purge expired overrides
    let purge = false;
    Object.entries(adminOverrides).forEach(([id, o]) => {
      if (now > o.expires) { delete adminOverrides[id]; purge = true; }
    });
    if (purge) saveOverrides(adminOverrides);

    markets.forEach(m => {
      // Only fluctuate open markets without an active admin override
      if (String(m.status || 'OPEN').trim().toUpperCase() !== 'OPEN') return;
      if (adminOverrides[m.id]) return;
      const cur = Number(m.yes) || 0.5;
      // Mean-reverting random walk so prices visibly rise and fall without pinning to extremes
      const pull = (0.5 - cur) * 0.06;
      const step = (Math.random() < 0.5 ? -1 : 1) * (0.005 + Math.random() * 0.018);
      let newYes = cur + step + pull;
      newYes = Math.min(0.95, Math.max(0.05, newYes));
      if (Number(newYes.toFixed(2)) === Number(cur.toFixed(2))) {
        newYes = cur + (cur >= 0.9 ? -0.01 : cur <= 0.1 ? 0.01 : (Math.random() < 0.5 ? -0.01 : 0.01));
        newYes = Math.min(0.95, Math.max(0.05, newYes));
      }
      m.yes = Number(newYes.toFixed(4));
      m.no = Number((1 - m.yes).toFixed(4));
    });
    // Persist silently & update cards + open chart in-place without rebuilding the grid
    persistMarkets({ silent: true });
    // Push updated market data to Supabase so all clients stay in sync
    if (window.marketSync && typeof window.marketSync.upsertMarket === 'function') {
      // Fire‑and‑forget each market – errors are logged but do not stop the loop
      window.markets.forEach(m => {
        window.marketSync.upsertMarket(m).catch(err => console.error('Sync error:', err));
      });
    }
    if (typeof window.updateMarketCards === 'function') window.updateMarketCards();
    else if (typeof window.renderMarkets === 'function') window.renderMarkets();
  };

  // Timer management – start immediately after page load
  const startFluctuation = () => {
    // Ensure markets data is available before starting the loop
    if (typeof markets === 'undefined' || !Array.isArray(markets)) {
      // Retry shortly – this will run again once app.js has populated the variable
      setTimeout(startFluctuation, 100);
      return;
    }
    if (window.fluctuationTimer) clearInterval(window.fluctuationTimer);
    fluctuateMarkets();
    window.fluctuationTimer = setInterval(fluctuateMarkets, 2500);
    console.log('Fluctuation loop started');
  };
  window.startFluctuation = startFluctuation;

  // Auto‑start for all users (admins can still override via setTempPrice)
  // Handle direct file opening (file://) and normal page loads.
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    // Page already parsed – start the fluctuation loop immediately.
    startFluctuation();
  } else if (typeof window.addEventListener === 'function') {
    // Ensure we catch both DOMContentLoaded (common for file://) and load.
    window.addEventListener('DOMContentLoaded', startFluctuation, { once: true });
    window.addEventListener('load',          startFluctuation, { once: true });
  }
})();
