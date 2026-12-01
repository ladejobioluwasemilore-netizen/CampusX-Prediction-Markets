// Shared wire format is decimal odds. Market Studio uses independent share prices.
(() => {
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const safePositive = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const clean = market => {
    const result = { ...market, id: String(market.id), priceFormat: 'decimal' };
    delete result._manualPriceEditing;
    delete result.trend;
    delete result.trendNo;
    delete result.selection;
    return result;
  };
  const CONFIG_IDS = new Set(['__cx_election_config__', '__cx_challenge_config__', '__cx_platform_config__']);
  const isConfigRow = item => CONFIG_IDS.has(String(item?.id)) || ['election_countdown', 'weekly_challenge', 'platform_settings'].includes(item?.configType);
  const toDecimal = market => {
    if (isConfigRow(market)) return { ...market, id: String(market.id) };
    const rawYes = safePositive(market.yes ?? market.yes_price, 0.5);
    const rawNo = safePositive(market.no ?? market.no_price, 0.5);
    const share = market.priceFormat === 'share' || (!market.priceFormat && rawYes < 1);
    const yes = share ? 1 / clamp(rawYes, 0.01, 0.99) : clamp(rawYes, 1.01, 100);
    const no = share ? 1 / clamp(rawNo, 0.01, 0.99) : clamp(rawNo, 1.01, 100);
    const status = String(market.status || 'Open').toLowerCase();
    return clean({
      ...market,
      yes: Number(yes.toFixed(4)),
      no: Number(no.toFixed(4)),
      status: status.charAt(0).toUpperCase() + status.slice(1)
    });
  };
  const toShare = market => {
    const m = toDecimal(market);
    const yes = clamp(1 / safePositive(m.yes, 2), 0.01, 0.99);
    const no = clamp(1 / safePositive(m.no, 2), 0.01, 0.99);
    return {
      ...m,
      priceFormat: 'share',
      yes: Number(yes.toFixed(4)),
      no: Number(no.toFixed(4)),
      status: m.status.toUpperCase()
    };
  };
  // Prevent risk-free arbitrage: implied probabilities must sum to at least 100% (1.00).
  const hasArbitrage = (yes, no, format = 'decimal') => {
    const y = Number(yes), n = Number(no);
    if (!Number.isFinite(y) || !Number.isFinite(n) || y <= 0 || n <= 0) return true;
    const impliedSum = format === 'share' ? y + n : (1 / y) + (1 / n);
    return impliedSum < 0.9999;
  };
  const changes = (list, previous) => {
    const before = new Map(previous.map(m => [String(m.id), JSON.stringify(toDecimal(m))]));
    const seen = new Set(), rows = [];
    for (const m of list) {
      const data = toDecimal(m), id = String(m.id);
      seen.add(id);
      if (before.get(id) !== JSON.stringify(data)) rows.push({ id, data, deleted: false });
    }
    for (const id of before.keys()) if (!seen.has(id)) rows.push({ id, data: {}, deleted: true });
    return rows;
  };
  globalThis.CampusXMarkets = { toDecimal, toShare, hasArbitrage, changes };
})();