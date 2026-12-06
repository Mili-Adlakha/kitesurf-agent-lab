// Experiment 9: real Notify Me watches on Samsung India, every 30 minutes for a day.
// Same decision code as 02-notify-me.mjs. Alerts go to a local receiver so each message is
// recorded (set NTFY_TOPIC as well to get them on a phone). Results are saved after every round,
// so a run that is stopped early still leaves a usable report.
// Usage: node 09-real-watch.mjs [--hours=24] [--every=30]
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { args, connect, openPage, goto, sleep, cdpOf } from "./lib/browser.mjs";
import { readPageFacts } from "./lib/offer.mjs";
import { snapshot, tokens } from "./lib/snapshot.mjs";
import { evaluate, shouldAlert, nextState, notify } from "./lib/watch.mjs";

const opts = args();
const hours = Number(opts.hours ?? 24);
const everyMin = Number(opts.every ?? 30);
const rounds = Math.max(1, Math.round((hours * 60) / everyMin));

const watches = [
  {
    id: "a37-under-45k",
    name: "Galaxy A37 8 GB | 128 GB under ₹45,000",
    url: "https://www.samsung.com/in/smartphones/galaxy-a37/buy/",
    match: { name: "A37 5G 8 GB | 128 GB" },
    condition: { type: "price-below", value: 45000 },
  },
  {
    id: "s26-under-90k",
    name: "Galaxy S26 256 GB under ₹90,000",
    url: "https://www.samsung.com/in/smartphones/galaxy-s26/buy/",
    match: { name: "Galaxy S26 256 GB" },
    condition: { type: "price-below", value: 90000 },
  },
  {
    id: "buds4-pro-white",
    name: "Galaxy Buds4 Pro White back in stock",
    url: "https://www.samsung.com/in/audio-sound/galaxy-buds4-pro/buy/",
    match: { sku: "SM-R640NZWA" },
    condition: { type: "in-stock" },
  },
];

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
await new Promise((r) => receiver.listen(8793, "127.0.0.1", r));
process.env.WEBHOOK_URL = "http://127.0.0.1:8793/alert";

const { browser, version, endpoint } = await connect();
const startedAt = new Date().toISOString();
console.log(`Engine: ${version} at ${endpoint}\n${watches.length} watches, ${rounds} rounds, every ${everyMin} min\n`);

const log = Object.fromEntries(watches.map((w) => [w.id, []]));
const state = {};

async function check(w) {
  const page = await openPage(browser, { mobile: true });
  const cdp = await cdpOf(page);
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true }).catch(() => {});
  try {
    const nav = await goto(page, w.url);
    await sleep(3000);
    const facts = await page.evaluate(readPageFacts, w.match);
    let outlineTokens = null;
    try {
      outlineTokens = tokens((await snapshot(page)).text);
    } catch {}
    const prev = state[w.id] ?? {};
    const result = evaluate(w, facts, prev);
    const alert = shouldAlert(result, prev);
    if (alert) await notify(w, result, null);
    state[w.id] = nextState(result, prev);
    return { ok: true, loadMs: nav.ms, httpStatus: nav.status, price: facts.price, inStock: facts.inStock, hit: result.hit, alert, aiTokens: 0, outlineTokens };
  } catch (e) {
    return { ok: false, error: e.message.split("\n")[0], alert: false };
  } finally {
    await page.close().catch(() => {});
  }
}

const sum = (xs) => xs.reduce((a, b) => a + (b ?? 0), 0);
async function save(done) {
  const doc = {
    question: "Over a day of half-hourly checks on real pages, does each watch stay correct and quiet unless something changes?",
    engine: version,
    startedAt,
    updatedAt: new Date().toISOString(),
    finished: done,
    plan: { hours, everyMin, rounds },
    tokenRule: "estimated tokens = characters / 4, rounded up",
    watches: watches.map((w) => {
      const checks = log[w.id];
      const ok = checks.filter((c) => c.ok);
      return {
        id: w.id,
        name: w.name,
        url: w.url,
        match: w.match,
        condition: w.condition,
        checks,
        totals: {
          checks: checks.length,
          failed: checks.length - ok.length,
          alerts: checks.filter((c) => c.alert).length,
          aiTokens: 0,
          outlineTokens: sum(ok.map((c) => c.outlineTokens)),
          prices: [...new Set(ok.map((c) => c.price))],
          stock: [...new Set(ok.map((c) => c.inStock))],
        },
      };
    }),
    alertsReceived: received,
  };
  await mkdir("report", { recursive: true });
  await writeFile("report/real-watch.json", JSON.stringify(doc, null, 2));
}

for (let round = 1; round <= rounds; round++) {
  const t0 = Date.now();
  for (const w of watches) {
    const r = await check(w);
    log[w.id].push({ round, at: new Date().toISOString(), ...r });
    console.log(`${new Date().toISOString().slice(11, 16)} round ${round}/${rounds} ${w.id}: ${r.ok ? `₹${r.price} ${r.inStock ? "in stock" : "out of stock"} ${r.alert ? "ALERT" : "quiet"}` : r.error}`);
  }
  await save(round === rounds);
  if (round < rounds) await sleep(Math.max(0, everyMin * 60_000 - (Date.now() - t0)));
}

await browser.disconnect();
receiver.close();
console.log(`\nAlerts received: ${received.length}\nWrote report/real-watch.json`);
