// Runs inside the page via page.evaluate(readPageFacts, match).
// Product pages often publish many schema.org offers: colours, storage sizes, a sold-out twin, and
// sometimes other phones entirely (Samsung's S26 page also lists the S26+ and S26 FE). The cheapest
// offer on the page is therefore not the price of what the shopper is watching. Pass `match` to
// pin the watch to one model: { sku: "SM-A376EZAD" } or { name: "8 GB | 128 GB" }.
export function readPageFacts(match = null) {
  const offers = [];
  const walk = (o, ctx) => {
    if (Array.isArray(o)) return o.forEach((x) => walk(x, ctx));
    if (!o || typeof o !== "object") return;
    const here = {
      name: typeof o.name === "string" ? o.name : ctx.name,
      sku: typeof o.sku === "string" ? o.sku : ctx.sku,
    };
    if (o.price !== undefined || o.lowPrice !== undefined) {
      const price = Number(String(o.price ?? o.lowPrice).replace(/[^\d.]/g, ""));
      if (Number.isFinite(price) && price > 0) {
        const availability = o.availability ? String(o.availability) : null;
        offers.push({
          name: here.name ? here.name.replace(/\s+/g, " ").trim() : null,
          sku: here.sku ?? null,
          price,
          inStock: availability ? /InStock|LimitedAvailability|PreOrder/i.test(availability) : null,
        });
      }
    }
    for (const v of Object.values(o)) walk(v, here);
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      walk(JSON.parse(s.textContent), {});
    } catch {}
  }

  const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, " ");
  const matches = (o) =>
    (!match?.sku || norm(o.sku).startsWith(norm(match.sku))) &&
    (!match?.name || norm(o.name).includes(norm(match.name)));
  const candidates = match ? offers.filter(matches) : offers;
  const purchasable = candidates.filter((o) => o.inStock === true);

  const text = document.body?.innerText ?? "";
  let chosen = null;
  let rule;
  if (purchasable.length) {
    chosen = purchasable.reduce((a, b) => (a.price <= b.price ? a : b));
    rule = match ? "cheapest in-stock offer for the watched model" : "cheapest in-stock offer on the page";
  } else if (candidates.length) {
    chosen = candidates[0];
    rule = match ? "watched model found, none in stock" : "offers found, none in stock";
  } else if (offers.length) {
    rule = "page has offers, none for the watched model";
  }

  let price = chosen?.price ?? null;
  let inStock = chosen ? chosen.inStock === true : null;
  let source = chosen ? "json-ld" : null;
  if (!chosen && !offers.length) {
    const meta = document.querySelector('meta[itemprop="price"],meta[property="product:price:amount"]');
    const m = meta?.getAttribute("content") ?? /(?:₹|Rs\.?|INR)\s?([\d,]+(?:\.\d+)?)/.exec(text)?.[1];
    if (m) {
      price = Number(String(m).replace(/,/g, ""));
      source = meta ? "meta" : "text";
      rule = meta ? "price meta tag" : "first rupee amount in the text, a guess";
    } else {
      rule = "no price on the page";
    }
  }
  if (inStock === null) inStock = !/out of stock|sold out|currently unavailable/i.test(text);

  return {
    price,
    inStock,
    source,
    text: text.slice(0, 20000),
    // Copies: page.evaluate drops an object that appears twice in the result.
    jsonLd: {
      offerCount: offers.length,
      matchedCount: candidates.length,
      inStockCount: purchasable.length,
      chosen: chosen ? { ...chosen } : null,
      first: offers[0] ? { ...offers[0] } : null,
      offers: offers.slice(0, 40).map((o) => ({ ...o })),
      rule,
    },
  };
}
