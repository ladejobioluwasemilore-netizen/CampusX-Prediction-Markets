// CampusX hybrid trading engine (pure functions, no storage).
// Prices are probabilities 0.01-0.99; one share pays 1.00 if its outcome wins.
(() => {
  const cents = n => Math.round(n * 100) / 100;
  const opposite = o => (o === 'YES' ? 'NO' : 'YES');

  // ---------- Peer-to-peer order book ----------
  // order: { id, userId, outcome:'YES'|'NO', price, quantity, time, expiresAt? }
  // A YES at p matches a NO at q when p + q >= 1. Resting order sets the price (price-time priority).
  function placeOrder(book, incoming, now = Date.now()) {
    if (!['YES', 'NO'].includes(incoming.outcome)) throw new Error('Outcome must be YES or NO');
    if (!(incoming.price > 0 && incoming.price < 1)) throw new Error('Price must be between 0 and 1');
    if (!(incoming.quantity > 0)) throw new Error('Quantity must be positive');
    const live = book.filter(o => !o.expiresAt || o.expiresAt > now);
    const order = { ...incoming, remaining: incoming.quantity, time: incoming.time ?? now };
    const candidates = live
      .filter(o => o.outcome === opposite(order.outcome) && o.userId !== order.userId && o.price + order.price >= 1 - 1e-9)
      .sort((a, b) => b.price - a.price || a.time - b.time);
    const trades = [];
    const used = new Map();
    for (const rest of candidates) {
      if (order.remaining <= 0) break;
      const qty = Math.min(order.remaining, rest.remaining);
      const restPrice = rest.price, takerPrice = cents(1 - restPrice);
      trades.push({
        quantity: qty,
        yes: { userId: order.outcome === 'YES' ? order.userId : rest.userId, price: order.outcome === 'YES' ? takerPrice : restPrice, orderId: order.outcome === 'YES' ? order.id : rest.id },
        no: { userId: order.outcome === 'NO' ? order.userId : rest.userId, price: order.outcome === 'NO' ? takerPrice : restPrice, orderId: order.outcome === 'NO' ? order.id : rest.id },
        time: now,
      });
      order.remaining -= qty;
      used.set(rest.id, rest.remaining - qty);
    }
    const next = live.map(o => (used.has(o.id) ? { ...o, remaining: used.get(o.id) } : o)).filter(o => o.remaining > 0);
    if (order.remaining > 0) next.push(order);
    return { book: next, trades, unfilled: order.remaining };
  }
  function cancelOrder(book, orderId, userId) {
    const o = book.find(x => x.id === orderId);
    if (!o) throw new Error('Order not found or already matched');
    if (o.userId !== userId) throw new Error('You can only cancel your own orders');
    return { book: book.filter(x => x.id !== orderId), refund: cents(o.remaining * o.price) };
  }
  const expireOrders = (book, now = Date.now()) => ({
    book: book.filter(o => !o.expiresAt || o.expiresAt > now),
    expired: book.filter(o => o.expiresAt && o.expiresAt <= now),
  });
  // Best bid per side and last implied YES price.
  function bookQuote(book, lastYes = 0.5) {
    const best = s => Math.max(0, ...book.filter(o => o.outcome === s).map(o => o.price));
    const yesBid = best('YES'), noBid = best('NO');
    return { yesBid, noBid, yesAsk: noBid ? cents(1 - noBid) : null, noAsk: yesBid ? cents(1 - yesBid) : null, lastYes };
  }
  // P2P settlement: winners get 1.00/share less fee on profit; VOID refunds cost.
  function settleP2P(positions, result, feeRate = 0) {
    return positions.map(p => {
      if (result === 'VOID') return { ...p, payout: cents(p.cost) };
      if (p.outcome !== result) return { ...p, payout: 0 };
      const gross = p.quantity, fee = Math.max(0, gross - p.cost) * feeRate;
      return { ...p, payout: cents(gross - fee), fee: cents(fee) };
    });
  }

  // ---------- Shared pool ----------
  // contributions: [{ userId, outcome, amount, valid? }]
  function poolSummary(contributions, feeRate = 0) {
    const ok = contributions.filter(c => c.valid !== false);
    const yes = cents(ok.filter(c => c.outcome === 'YES').reduce((s, c) => s + c.amount, 0));
    const no = cents(ok.filter(c => c.outcome === 'NO').reduce((s, c) => s + c.amount, 0));
    const total = cents(yes + no), net = total * (1 - feeRate);
    return {
      yes, no, total,
      probYes: total ? yes / total : 0.5, probNo: total ? no / total : 0.5,
      // payout per 1.00 staked if that side wins
      multiplierYes: yes ? net / yes : null, multiplierNo: no ? net / no : null,
    };
  }
  const estimatePayout = (contributions, outcome, amount, feeRate = 0) => {
    const s = poolSummary([...contributions, { outcome, amount }], feeRate);
    return cents(amount * (outcome === 'YES' ? s.multiplierYes : s.multiplierNo));
  };
  // result: 'YES' | 'NO' | 'VOID'. Invalid contributions are always refunded.
  // If VOID or nobody backed the winner, every valid contribution is refunded, no fee.
  function settlePool(contributions, result, feeRate = 0) {
    const s = poolSummary(contributions, feeRate);
    const winners = result === 'YES' ? s.yes : result === 'NO' ? s.no : 0;
    const refundAll = result === 'VOID' || winners === 0;
    const fee = refundAll ? 0 : cents(s.total * feeRate);
    const distributable = cents(s.total - fee);
    let paid = 0;
    const payouts = contributions.map(c => {
      if (c.valid === false || refundAll) return { ...c, payout: cents(c.amount), refund: true };
      const payout = c.outcome === result ? Math.floor((c.amount / winners) * distributable * 100) / 100 : 0;
      paid += payout;
      return { ...c, payout, refund: false };
    });
    return { payouts, fee, distributable, roundingRemainder: refundAll ? 0 : cents(distributable - paid) };
  }

  globalThis.CampusXTrading = { placeOrder, cancelOrder, expireOrders, bookQuote, settleP2P, poolSummary, estimatePayout, settlePool };
})();
