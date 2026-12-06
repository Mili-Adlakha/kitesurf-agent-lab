// Runs inside the page. Product pages often publish several schema.org offers
// (storage variants, a sold-out twin, a price range). The first offer is not
// always the one a shopper can buy, so a watch must say which one it chose.
export function readPageFacts() {
  const flat = (o, acc = []) => {
    if (Array.isArray(o)) o.forEach((x) => flat(x, acc));
    else if (o && typeof o === "object") {
      acc.push(o);
      Object.values(o).forEach((x) => flat(x, acc));
    }
    return acc;
  };
  const offers = [];
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      for (const o of flat(JSON.parse(s.textContent))) {
        if (o.price === undefined && o.lowPrice === undefined) continue;
        const price = Number(String(o.price ?? o.lowPrice).replace(/[^\d.]/g, ""));
        if (!Number.isFinite(price)) continue;
        const availability = o.availability ? String(o.availability) : null;
        const inStock = availability ? /InStock|LimitedAvailability|PreOrder/i.test(availability) : null;
        offers.push({ price, inStock });
      }
    } catch {}
  }

  const text = document.body?.innerText ?? "";
  const purchasable = offers.filter((o) => o.inStock === true);
  let price = null;
  let inStock = null;
  let source = null;
  let rule = "no json-ld offer";
  if (purchasable.length) {
    const best = purchasable.reduce((a, b) => (a.price <= b.price ? a : b));
    price = best.price;
    inStock = true;
    source = "json-ld";
    rule = "lowest in-stock offer";
  } else if (offers.length) {
    price = offers[0].price;
    inStock = offers[0].inStock === true;
    source = "json-ld";
    rule = "first offer, none in stock";
  } else {
    const meta = document.querySelector('meta[itemprop="price"],meta[property="product:price:amount"]');
    const m = meta?.getAttribute("content") ?? /(?:₹|Rs\.?|INR)\s?([\d,]+(?:\.\d+)?)/.exec(text)?.[1];
    if (m) {
      price = Number(String(m).replace(/,/g, ""));
      source = meta ? "meta" : "text";
      rule = meta ? "meta price" : "first rupee amount in the text";
    }
  }
  if (inStock === null) inStock = !/out of stock|sold out|currently unavailable/i.test(text);
  const first = offers[0] ?? null;
  return {
    price,
    inStock,
    source,
    text: text.slice(0, 20000),
    jsonLd: {
      offerCount: offers.length,
      inStockCount: purchasable.length,
      first: first ? { price: first.price, inStock: first.inStock === true } : null,
      rule,
    },
  };
}
