// Experiment 7: can a Notify Me watch read real product pages without AI?
// One phone (Galaxy A37 5G, 8 GB / 128 GB) at several Indian shops, plus other Samsung India buy pages.
// For each page: did it open, what price and stock can be read from the page itself, where that
// price came from, and how many tokens an AI would have read instead.
// Usage: node 07-shop-prices.mjs [--only=samsung-a37,flipkart-a37]
import { mkdir, writeFile } from "node:fs/promises";
import { args, connect, openPage, goto, sleep, cdpOf, BLOCK_PATTERNS } from "./lib/browser.mjs";
import { snapshot, tokens } from "./lib/snapshot.mjs";
import { readPageFacts } from "./lib/offer.mjs";

// `match` is the model the shopper would have tapped Notify me on.
const PAGES = [
  { id: "samsung-a37", shop: "Samsung.com", product: "Galaxy A37 5G, 8 GB | 128 GB", group: "a37", match: { name: "A37 5G 8 GB | 128 GB" }, url: "https://www.samsung.com/in/smartphones/galaxy-a37/buy/" },
  { id: "flipkart-a37", shop: "Flipkart", product: "Galaxy A37 5G, 8 GB | 128 GB", group: "a37", match: { name: "128 GB" }, url: "https://www.flipkart.com/samsung-galaxy-a37-5g-awesome-graygreen-128-gb/p/itm793d1b5fe9bc5" },
  { id: "amazon-a37", shop: "Amazon.in", product: "Galaxy A37 5G, 8 GB | 128 GB", group: "a37", match: { name: "128GB" }, url: "https://www.amazon.in/dp/B0GS1DDQXH" },
  { id: "croma-a37", shop: "Croma", product: "Galaxy A37 5G, 8 GB | 128 GB", group: "a37", match: { name: "128GB" }, url: "https://www.croma.com/samsung-galaxy-a37-5g-8gb-ram-128gb-awesome-charcoal-/p/322130" },
  { id: "reliance-a37", shop: "Reliance Digital", product: "Galaxy A37 5G, 8 GB | 128 GB", group: "a37", match: { name: "128 GB" }, url: "https://www.reliancedigital.in/product/samsung-galaxy-a37-5g-128-gb-8-gb-ram-awesome-graygreen-mobile-phone-mnacdr-9995148" },
  { id: "samsung-a57", shop: "Samsung.com", product: "Galaxy A57 5G, 8 GB | 256 GB", group: "samsung", match: { name: "A57 5G 8 GB | 256 GB" }, url: "https://www.samsung.com/in/smartphones/galaxy-a57/buy/" },
  { id: "samsung-s26", shop: "Samsung.com", product: "Galaxy S26, 256 GB", group: "samsung", match: { name: "Galaxy S26 256 GB" }, url: "https://www.samsung.com/in/smartphones/galaxy-s26/buy/" },
  { id: "samsung-s26-ultra", shop: "Samsung.com", product: "Galaxy S26 Ultra, 256 GB", group: "samsung", match: { name: "S26 Ultra 256 GB" }, url: "https://www.samsung.com/in/smartphones/galaxy-s26-ultra/buy/" },
  { id: "samsung-z-flip8", shop: "Samsung.com", product: "Galaxy Z Flip8, 512 GB", group: "samsung", match: { name: "Z Flip8 512 GB" }, url: "https://www.samsung.com/in/smartphones/galaxy-z-flip8/buy/" },
  { id: "samsung-buds4-pro", shop: "Samsung.com", product: "Galaxy Buds4 Pro, White", group: "samsung", match: { sku: "SM-R640NZWA" }, url: "https://www.samsung.com/in/audio-sound/galaxy-buds4-pro/buy/" },
];

const opts = args();
const only = opts.only ? new Set(String(opts.only).split(",")) : null;
const pages = PAGES.filter((p) => !only || only.has(p.id));

await mkdir("report/shops", { recursive: true });
const { browser, endpoint, version } = await connect();
console.log(`Engine: ${version} at ${endpoint} — ${pages.length} product pages, mobile viewport\n`);

const results = [];
for (const target of pages) {
  const page = await openPage(browser, { mobile: true });
  const cdp = await cdpOf(page);
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true }).catch(() => {});
  const row = { ...target };
  try {
    const nav = await goto(page, target.url);
    await sleep(3000);
    const facts = await page.evaluate(readPageFacts, target.match);
    const naive = await page.evaluate(readPageFacts, null);
    const title = await page.title().catch(() => "");
    let snap = null;
    try {
      snap = await snapshot(page);
    } catch (e) {
      row.outlineError = e.message.split("\n")[0];
    }
    const blocked = [403, 429].includes(nav.status) || BLOCK_PATTERNS.test(`${title} ${facts.text.slice(0, 2000)}`);
    const reliable = facts.source === "json-ld" || facts.source === "meta";
    const wrongModel = facts.jsonLd.offerCount > 0 && facts.jsonLd.matchedCount === 0;
    Object.assign(row, {
      loadMs: nav.ms,
      httpStatus: nav.status,
      warning: nav.warning ?? null,
      title: title.slice(0, 120),
      textChars: facts.text.length,
      textTokens: tokens(facts.text),
      outlineTokens: snap ? tokens(snap.text) : null,
      interactive: snap?.stats.interactive ?? null,
      price: facts.price,
      inStock: facts.inStock,
      source: facts.source,
      chosen: facts.jsonLd.chosen,
      rule: facts.jsonLd.rule,
      offerCount: facts.jsonLd.offerCount,
      matchedCount: facts.jsonLd.matchedCount,
      offers: facts.jsonLd.offers,
      naive: { price: naive.price, source: naive.source, chosen: naive.jsonLd.chosen, rule: naive.jsonLd.rule },
      verdict: blocked ? "blocked"
        : wrongModel ? "wrong-model"
        : reliable ? "price"
        : facts.text.length < 200 ? "empty"
        : facts.price !== null ? "guess"
        : "no-price",
    });
    row.shot = `shops/${target.id}.jpg`;
    await page.screenshot({ path: `report/${row.shot}`, type: "jpeg", quality: 72 }).catch(() => {
      row.shot = null;
    });
  } catch (e) {
    row.verdict = "failed";
    row.error = e.message.split("\n")[0];
  }
  results.push(row);
  console.log(
    `${row.verdict.padEnd(9)} ${target.shop.padEnd(17)} ${target.product.padEnd(17)} ` +
    `${String(row.loadMs ?? "-").padStart(6)} ms  HTTP ${row.httpStatus ?? "-"}  ` +
    `price ${row.price ?? "-"} via ${row.source ?? "-"}  stock ${row.inStock ?? "-"}  ` +
    `offers ${row.matchedCount ?? "-"}/${row.offerCount ?? "-"}  naive ${row.naive?.price ?? "-"}  outline ~${row.outlineTokens ?? "-"}`,
  );
  await page.close().catch(() => {});
}
await browser.disconnect();

const doc = {
  question: "Can a Notify Me watch read the price on real product pages without sending the page to an AI?",
  engine: version,
  endpoint,
  viewport: "412x915 mobile",
  measuredAt: new Date().toISOString(),
  verdicts: {
    price: "price of the watched model read from the shop's structured data (schema.org JSON-LD or a price meta tag); no AI",
    "wrong-model": "the page publishes structured prices, but none for the model on the page that was opened",
    guess: "no structured price; the first rupee amount in the text was taken, which may be the wrong number",
    "no-price": "page opened but no price could be read",
    blocked: "the shop refused the visit (HTTP 403/429 or a bot page)",
    empty: "the page came back with almost no text",
    failed: "navigation failed",
  },
  tokenRule: "estimated tokens = characters / 4, rounded up",
  results,
};
await writeFile("report/shop-prices.json", JSON.stringify(doc, null, 2));
console.log("\nWrote report/shop-prices.json");
