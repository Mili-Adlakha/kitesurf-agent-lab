// Experiment 6: the cost of Notify Me, not a page-load race.
// A watch reads the offer (JSON-LD, then a meta tag, then a ₹ amount) and spends
// no model tokens. An assistant that answers the same question has to be shown
// the page: raw HTML, visible text, or the accessibility outline.
//
// Run on Kitesurf, then again against Chrome to see that render time is not the gap:
//   DEMO_HOST=host.docker.internal node 06-notify-cost.mjs
//   DEMO_HOST=127.0.0.1 CDP_WS=ws://127.0.0.1:9222/devtools/browser/<id> node 06-notify-cost.mjs --merge
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { args, connect, openPage, goto, sleep, cdpOf } from "./lib/browser.mjs";
import { snapshot, tokens } from "./lib/snapshot.mjs";
import { readPageFacts } from "./lib/offer.mjs";
import { startDemoServer, demoUrl } from "./lib/demo-server.mjs";

const opts = args();
const OUT = "report/notify-cost.json";

const demo = await startDemoServer();
const targets = [
  {
    id: "demo-jacket",
    name: "Demo jacket",
    url: demoUrl("product.html?id=p3&price=1399"),
    watch: { type: "price-below", value: 1500 },
  },
  {
    id: "galaxy-a37",
    name: "Galaxy A37 buy page",
    url: "https://www.samsung.com/in/smartphones/galaxy-a37/buy/",
    watch: null,
  },
  {
    id: "demo-shop",
    name: "Demo shop",
    url: demoUrl("shop.html"),
    watch: null,
  },
];

const { browser, endpoint, version } = await connect();
const engineId = endpoint.includes("8787") ? "kitesurf" : "chrome";
console.log(`Engine: ${version}\nEndpoint: ${endpoint}\nId: ${engineId}\n`);

const pages = [];
for (const target of targets) {
  const page = await openPage(browser, { mobile: true });
  const cdp = await cdpOf(page);
  await cdp.send("Network.enable").catch(() => {});
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true }).catch(() => {});
  const row = { id: target.id, name: target.name, url: target.url };
  try {
    const nav = await goto(page, target.url);
    await sleep(target.id === "galaxy-a37" ? 3000 : 1200);
    const html = await page.content();
    const visible = await page.evaluate(() => document.body?.innerText ?? "").catch(() => "");
    let snap = null;
    try {
      snap = await snapshot(page);
    } catch (e) {
      row.outlineError = e.message.split("\n")[0];
    }
    const offer = await page.evaluate(readPageFacts);
    delete offer.text;
    const hit = target.watch?.type === "price-below" && offer.price !== null && offer.price <= target.watch.value;
    Object.assign(row, {
      loadMs: nav.ms,
      httpStatus: nav.status,
      warning: nav.warning ?? null,
      htmlChars: html.length,
      textChars: visible.length,
      htmlTokens: tokens(html),
      textTokens: tokens(visible),
      outlineChars: snap?.text.length ?? null,
      outlineTokens: snap ? tokens(snap.text) : null,
      interactive: snap?.stats.interactive ?? null,
      offer,
      watch: target.watch
        ? { ...target.watch, hit, modelTokens: 0 }
        : null,
    });
    await mkdir("report/notify", { recursive: true });
    row.shot = `notify/${engineId}-${target.id}.jpg`;
    await page.screenshot({ path: `report/${row.shot}`, type: "jpeg", quality: 70 }).catch((e) => {
      row.shot = null;
      row.shotError = e.message;
    });
  } catch (e) {
    row.error = e.message.split("\n")[0];
  }
  pages.push(row);
  const ratio = row.htmlTokens && row.outlineTokens ? (row.htmlTokens / row.outlineTokens).toFixed(1) : "-";
  console.log(
    `${target.name.padEnd(22)} ${String(row.loadMs ?? "-").padStart(6)} ms  ` +
    `html ~${row.htmlTokens ?? "-"}  text ~${row.textTokens ?? "-"}  outline ~${row.outlineTokens ?? "-"}  (${ratio}×)  ` +
    `price ${row.offer?.price ?? "-"} via ${row.offer?.source ?? "-"} (${row.offer?.jsonLd?.rule ?? "-"})`,
  );
  await page.close().catch(() => {});
}

await browser.disconnect();
demo.close();

let doc = {
  question: "What does it cost to learn a price: a Notify Me read, versus sending the page to a model?",
  viewport: "412x915 mobile",
  tokenRule: "estimated tokens = characters / 4, rounded up",
  engines: [],
};
if (opts.merge) doc = JSON.parse(await readFile(OUT, "utf8"));
doc.measuredAt = new Date().toISOString();
doc.engines = [...doc.engines.filter((e) => e.id !== engineId), { id: engineId, version, endpoint, pages }];
await mkdir("report", { recursive: true });
await writeFile(OUT, JSON.stringify(doc, null, 2));
console.log(`\nWrote ${OUT}`);
