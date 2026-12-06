// Experiment 10: when do you need a browser at all?
//
// For each product page, the same price reader (lib/offer.mjs) runs twice:
//   1. on the HTML a plain download gets, with the page's scripts removed (what curl would see)
//   2. on the page after Kitesurf has run its JavaScript
// Samsung puts the price in the HTML it sends, so both work. Xiaomi India sends a product label
// with no price and fills it in with JavaScript, so only the browser can read it.
// Usage: node 10-js-pages.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { connect, openPage, goto, sleep } from "./lib/browser.mjs";
import { readPageFacts } from "./lib/offer.mjs";

const UA = "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const PAGES = [
  { id: "mi-redmi-17", shop: "Xiaomi India", product: "Redmi 17 5G", url: "https://www.mi.com/in/product/redmi-17-5g/buy/" },
  { id: "mi-redmi-a4", shop: "Xiaomi India", product: "Redmi A4 5G", url: "https://www.mi.com/in/product/redmi-a4-5g/buy/" },
  { id: "mi-note-14-pro-plus", shop: "Xiaomi India", product: "Redmi Note 14 Pro+ 5G", url: "https://www.mi.com/in/product/redmi-note-14-pro-plus-5g/buy/" },
  { id: "samsung-a37", shop: "Samsung.com", product: "Galaxy A37 5G, 8 GB | 128 GB", url: "https://www.samsung.com/in/smartphones/galaxy-a37/buy/", match: { name: "A37 5G 8 GB | 128 GB" } },
  { id: "samsung-s26", shop: "Samsung.com", product: "Galaxy S26, 256 GB", url: "https://www.samsung.com/in/smartphones/galaxy-s26/buy/", match: { name: "Galaxy S26 256 GB" } },
];

const summary = (f) => ({
  price: f.price,
  inStock: f.inStock,
  source: f.source,
  offerCount: f.jsonLd.offerCount,
  chosen: f.jsonLd.chosen,
  // Only a published offer counts. A rupee amount found in the text is a guess, not a price.
  readable: f.source === "json-ld" && f.price != null,
});

const { browser, version, endpoint } = await connect();
console.log(`Engine: ${version} at ${endpoint}\n`);
const results = [];
for (const p of PAGES) {
  const row = { ...p };
  try {
    const t0 = Date.now();
    const res = await fetch(p.url, { headers: { "user-agent": UA, "accept-language": "en-IN" }, signal: AbortSignal.timeout(30_000) });
    const html = await res.text();
    row.download = { ms: Date.now() - t0, httpStatus: res.status, bytes: html.length };
    const noScripts = html.replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi, "");
    const page = await openPage(browser, { mobile: true });
    await page.setContent(noScripts, { waitUntil: "domcontentloaded", timeout: 60_000 }).catch(() => {});
    Object.assign(row.download, summary(await page.evaluate(readPageFacts, p.match ?? null)));
    await page.close();
  } catch (e) {
    row.download = { error: e.message.split("\n")[0], readable: false };
  }
  try {
    const page = await openPage(browser, { mobile: true });
    const nav = await goto(page, p.url, 60_000);
    await sleep(3000);
    row.browser = { ms: nav.ms, httpStatus: nav.status, ...summary(await page.evaluate(readPageFacts, p.match ?? null)) };
    await mkdir("report/js-pages", { recursive: true });
    row.shot = `js-pages/${p.id}.jpg`;
    await page.screenshot({ path: `report/${row.shot}`, type: "jpeg", quality: 70 });
    await page.close();
  } catch (e) {
    row.browser = { error: e.message.split("\n")[0], readable: false };
  }
  const d = row.download, b = row.browser;
  row.verdict = d.readable ? "download-enough" : b.readable ? "needs-browser" : "neither";
  results.push(row);
  console.log(`${row.verdict.padEnd(16)} ${p.shop.padEnd(13)} ${p.product.padEnd(30)} download: ${d.readable ? `₹${d.price}` : d.price ? `guess ₹${d.price}` : "no price"}   Kitesurf: ${b.readable ? `₹${b.price} ${b.inStock ? "in stock" : "out of stock"}` : "no price"}`);
}
await browser.disconnect();

await mkdir("report", { recursive: true });
await writeFile(
  "report/js-pages.json",
  JSON.stringify(
    {
      question: "Can a plain download read the price, or does it take a browser that runs the page's JavaScript?",
      engine: version,
      measuredAt: new Date().toISOString(),
      method: "Same reader (lib/offer.mjs) on the downloaded HTML with scripts removed, and on the page after Kitesurf ran it. Only a published schema.org offer counts as readable.",
      results,
    },
    null,
    2,
  ),
);
console.log("\nWrote report/js-pages.json");
