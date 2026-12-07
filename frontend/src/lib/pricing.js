// Display pricing. Mirrors the server's rules in backend/src/lib/catalog.js;
// the server re-prices every order, so these numbers are for showing only.

export function optionGroupsFor(product, optionGroups) {
  return String(product.options || '').split(',').map(s => s.trim()).filter(g => optionGroups[g]);
}

export function defaultSelections(product, optionGroups) {
  const sel = {};
  for (const gid of optionGroupsFor(product, optionGroups)) {
    sel[gid] = optionGroups[gid].type === 'multi' ? [] : optionGroups[gid].default;
  }
  return sel;
}

export function priceLine(product, selections, qty, optionGroups) {
  let unit = product.price;
  const parts = [];
  const clean = {};
  for (const gid of optionGroupsFor(product, optionGroups)) {
    const g = optionGroups[gid];
    if (g.type === 'multi') {
      const picked = g.choices.filter(ch => (selections[gid] || []).includes(ch.id));
      clean[gid] = picked.map(ch => ch.id);
      picked.forEach(ch => { unit += ch.price; parts.push(ch.short); });
    } else {
      const ch = g.choices.find(x => x.id === selections[gid]) || g.choices.find(x => x.id === g.default);
      clean[gid] = ch.id;
      unit += ch.price;
      parts.push(ch.short);
    }
  }
  return { selections: clean, details: parts.join(' · ') || 'Standard', unitPrice: Math.round(unit * 100) / 100, qty };
}

export function cartTotals({ cart, fulfillment, promo, redeem, points, config }) {
  const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const deliveryFee = fulfillment === 'delivery' && cart.length ? config.deliveryFee : 0;
  let discount = 0;
  if (promo && subtotal > 0) discount += subtotal * (promo.discount / 100);
  if (redeem && points >= config.redeemPoints && subtotal > 0) discount += config.redeemValue;
  discount = Math.min(discount, subtotal);
  const total = Math.max(0, subtotal + deliveryFee - discount);
  return {
    count: cart.reduce((s, i) => s + i.qty, 0),
    subtotal,
    deliveryFee,
    discount,
    total,
    ptsToEarn: Math.floor((Math.round(total * 100) / 100) * config.pointsPerDollar)
  };
}
