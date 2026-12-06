// Experiment 8: Notify Me over repeated checks, using the same decision code as 02-notify-me.mjs.
//
// Part A, a sample week. The sample jacket's price is changed by this script between checks
// (₹1,899 down to ₹1,399 and back up), and a "below ₹1,500" watch checks it once per "day".
// The point is the alert rule: the phone hears about a drop once, not on every check.
//
// Part B, real pages. Two watches on Samsung India are checked several times in a row:
// "Galaxy A37 8 GB | 128 GB under ₹45,000" and "Galaxy Buds4 Pro White back in stock".
//
// Alerts are sent to a local receiver instead of a phone, so the exact message is recorded.
// Every check also measures the page outline an AI would have had to read instead.
// Usage: DEMO_HOST=host.docker.internal node 08-watch-week.mjs [--rounds=5] [--gap=20]
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { args, connect, openPage, goto, sleep, cdpOf } from "./lib/browser.mjs";
import { readPageFacts } from "./lib/offer.mjs";
import { snapshot, tokens } from "./lib/snapshot.mjs";
import { evaluate, shouldAlert, nextState, notify } from "./lib/watch.mjs";
import { startDemoServer, demoUrl } from "./lib/demo-server.mjs";

const opts = args();
const rounds = Number(opts.rounds ?? 5);
const gapSec = Number(opts.gap ?? 20);

const received = [];
const receiver = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    try {
      received.push({ at: new Date().toISOString(), ...JSON.parse(body) });
    } catch {}
    res.writeHead(204).end();
  });
});
await new Promise((r) => receiver.listen(8792, "127.0.0.1", r));
process.env.WEBHOOK_URL = "http://127.0.0.1:8792/alert";
delete process.env.NTFY_TOPIC;

const live = { p3: { price: 1899 } };
const demo = await startDemoServer(undefined, { live });
const { browser, version, endpoint } = await connect();
console.log(`Engine: ${version} at ${endpoint}\n`);

async function check(w, prev) {
  const page = await openPage(browser, { mobile: true });
  const cdp = await cdpOf(page);
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true }).catch(() => {});
  const t0 = Date.now();
  try {
    const nav = await goto(page, w.url);
    await sleep(w.settle ?? 1500);
    const facts = await page.evaluate(readPageFacts, w.match ?? null);
    const checkMs = Date.now() - t0;
    let outlineTokens = null;
    try {
      outlineTokens = tokens((await snapshot(page)).text);
    } catch {}
    const result = evaluate(w, facts, prev);
    const alert = shouldAlert(result, prev);
    if (alert) await notify(w, result, null);
    return {
      ok: true,
      loadMs: nav.ms,
      checkMs,
      httpStatus: nav.status,
      price: facts.price,
      inStock: facts.inStock,
      chosen: facts.jsonLd.chosen,
      hit: result.hit,
      alert,
      detail: result.detail,
      aiTokens: 0,
      outlineTokens,
      state: nextState(result, prev),
    };
  } catch (e) {
    return { ok: false, error: e.message.split("\n")[0], alert: false, state: prev };
  } finally {
    await page.close().catch(() => {});
  }
}

// Part A
const week = [1899, 1899, 1749, 1499, 1399, 1399, 1599, 1449];
const jacket = {
  name: "Sample jacket below ₹1,500",
  url: demoUrl("product.html?id=p3"),
  condition: { type: "price-below", value: 1500 },
  settle: 600,
};
const partA = [];
let prev = {};
console.log("Part A: sample week, watch = below ₹1,500");
for (let i = 0; i < week.length; i++) {
  live.p3 = { price: week[i] };
  const r = await check(jacket, prev);
  prev = r.state;
  partA.push({ day: i + 1, setPrice: week[i], ...r, state: undefined });
  console.log(`  day ${i + 1}: set ₹${week[i]}  read ₹${r.price}  ${r.hit ? "below" : "above"}  ${r.alert ? "ALERT" : "quiet"}  outline ~${r.outlineTokens}`);
}

// Part B
const realWatches = [
  {
    id: "a37-under-45k",
    name: "Galaxy A37 8 GB | 128 GB under ₹45,000",
    url: "https://www.samsung.com/in/smartphones/galaxy-a37/buy/",
    match: { name: "A37 5G 8 GB | 128 GB" },
    condition: { type: "price-below", value: 45000 },
    settle: 3000,
  },
  {
    id: "buds4-pro-white",
    name: "Galaxy Buds4 Pro White back in stock",
    url: "https://www.samsung.com/in/audio-sound/galaxy-buds4-pro/buy/",
    match: { sku: "SM-R640NZWA" },
    condition: { type: "in-stock" },
    settle: 3000,
  },
];
const partB = Object.fromEntries(realWatches.map((w) => [w.id, { ...w, checks: [] }]));
const prevB = {};
console.log(`\nPart B: real pages, ${rounds} rounds, ${gapSec} s apart`);
for (let round = 1; round <= rounds; round++) {
  for (const w of realWatches) {
    const r = await check(w, prevB[w.id] ?? {});
    prevB[w.id] = r.state;
    partB[w.id].checks.push({ round, at: new Date().toISOString(), ...r, state: undefined });
    console.log(`  round ${round} ${w.id}: ${r.ok ? `₹${r.price} ${r.inStock ? "in stock" : "out of stock"} ${r.alert ? "ALERT" : "quiet"} outline ~${r.outlineTokens} (${r.checkMs} ms)` : r.error}`);
  }
  if (round < rounds) await sleep(gapSec * 1000);
}

await browser.disconnect();
demo.close();
await sleep(300);
receiver.close();

const sum = (xs) => xs.reduce((a, b) => a + (b ?? 0), 0);
const doc = {
  question: "Does a Notify Me watch alert once when a condition flips, stay quiet otherwise, and spend no AI tokens?",
  engine: version,
  endpoint,
  viewport: "412x915 mobile",
  measuredAt: new Date().toISOString(),
  tokenRule: "estimated tokens = characters / 4, rounded up",
  partA: {
    note: "The script changed the sample jacket's price between checks. Each check opened the page fresh in Kitesurf.",
    watch: { name: jacket.name, condition: jacket.condition },
    checks: partA,
    totals: {
      checks: partA.length,
      alerts: partA.filter((c) => c.alert).length,
      aiTokens: 0,
      outlineTokens: sum(partA.map((c) => c.outlineTokens)),
    },
  },
  partB: {
    note: `Real Samsung India pages, ${rounds} rounds about ${gapSec} s apart. Prices were not changed by us.`,
    watches: Object.values(partB).map((w) => ({
      id: w.id,
      name: w.name,
      url: w.url,
      match: w.match,
      condition: w.condition,
      checks: w.checks,
      totals: {
        checks: w.checks.length,
        alerts: w.checks.filter((c) => c.alert).length,
        aiTokens: 0,
        outlineTokens: sum(w.checks.map((c) => c.outlineTokens)),
        prices: [...new Set(w.checks.map((c) => c.price))],
      },
    })),
  },
  alertsReceived: received,
};
await mkdir("report", { recursive: true });
await writeFile("report/watch-week.json", JSON.stringify(doc, null, 2));
console.log(`\nAlerts received: ${received.length}`);
for (const a of received) console.log(`  ${a.watch}: ${a.detail}`);
console.log("Wrote report/watch-week.json");
