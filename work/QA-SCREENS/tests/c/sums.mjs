// What an order costs, worked out apart from the shop's own functions, from the public price list.
export function mine(feed, lines, { code, wrap = false, day } = {}) {
  const st = feed.settings; let list = 0, sale = 0;
  for (const { slug, qty } of lines) {
    const p = feed.products.find((x) => x.slug === slug); const off = p.discountPercent || 0;
    if (off) sale += qty * Math.trunc((p.price * (100 - off) + 99) / 100); else list += qty * p.price;
  }
  const all = list + sale; const ways = [{ pct: 0, free: false }];
  const tier = st.offers.auto.filter((t) => all >= t.minGoods).sort((a, b) => b.minGoods - a.minGoods)[0]; if (tier) ways.push({ pct: tier.percentOff, free: false });
  const c = code && st.offers.codes.find((x) => x.code === code.trim().toUpperCase());
  if (c && (!c.validFrom || day >= c.validFrom) && (!c.validUntil || day <= c.validUntil) && all >= (c.minGoods || 0)) ways.push({ pct: c.percentOff || 0, free: !!c.freeDelivery });
  const fee = wrap ? st.giftWrap.fee : 0;
  return ways.map(({ pct, free }) => { const left = Math.trunc((list * (100 - pct) + 99) / 100) + sale; const send = free || (st.shipping.freeAbove && left >= st.shipping.freeAbove) ? 0 : st.shipping.standard; return { itemsSubtotal: all, discount: all - left, delivery: send, wrapFee: fee, total: left + send + fee }; }).reduce((a, b) => (b.total < a.total ? b : a));
}
