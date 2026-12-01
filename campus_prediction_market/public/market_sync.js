// market_sync.js – synchronises market data with Supabase (real‑time source of truth)
(() => {
  if (!window.supabase) return; // backend not configured – stay in local‑only mode

  const sb = window.supabase;

  // ---- Load all markets from Supabase ----
  const loadMarkets = async () => {
    const { data, error } = await sb
      .from('markets')
      .select('*')
      .order('id');
    if (error) throw error;
    // Replace the in‑memory `markets` array with the authoritative data
    window.markets = data.map(m => ({
      ...m,
      yes: Number(m.yes),
      no: Number(m.no),
      adminOverride: m.admin_price ? { yes: m.admin_price, expires: new Date(m.admin_until) } : null,
    }));
    // Refresh UI after initial load
    if (typeof window.renderMarkets === 'function') window.renderMarkets();
    if (typeof window.updateMarketChart === 'function') window.updateMarketChart();
  };

  // ---- Subscribe to realtime changes ----
  const subscribe = () => {
    sb.channel('public:markets')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'markets' }, payload => {
        const row = payload.new;
        const idx = window.markets.findIndex(m => m.id === row.id);
        const updated = {
          ...row,
          yes: Number(row.yes),
          no: Number(row.no),
          adminOverride: row.admin_price ? { yes: row.admin_price, expires: new Date(row.admin_until) } : null,
        };
        if (idx >= 0) window.markets[idx] = updated; else window.markets.push(updated);
        // UI updates
        if (typeof window.updateMarketCards === 'function') window.updateMarketCards();
        if (window.activeMarket && window.activeMarket.id === row.id) {
          window.activeMarket = updated;
          if (typeof window.updateMarketChart === 'function') window.updateMarketChart();
        }
      })
      .subscribe();
  };

  // ---- Persist a market back to Supabase ----
  const upsertMarket = async market => {
    const { error } = await sb.from('markets').upsert({
      id: market.id,
      category: market.category,
      question: market.question,
      desc: market.desc,
      yes: market.yes,
      close: market.close,
      criteria: market.criteria,
      source: market.source,
      status: market.status,
      admin_price: market.adminOverride?.yes ?? null,
      admin_until: market.adminOverride?.expires ? new Date(market.adminOverride.expires).toISOString() : null,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  };

  // expose helpers globally
  window.marketSync = { loadMarkets, subscribe, upsertMarket };
})();