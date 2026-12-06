// Experiment 2: Notify Me as a cloud watcher. Checks pages on a schedule and pushes an alert
// when a condition becomes true: price-below, in-stock, text-appears, text-disappears, changed.
// Usage: node 02-notify-me.mjs [--once] [--interval=30] [--watches=watches.json]
// Phone alerts: set NTFY_TOPIC (install the ntfy app and subscribe to the same topic).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { args, connect, openPage, goto, sleep } from "./lib/browser.mjs";
import { startDemoServer, demoUrl } from "./lib/demo-server.mjs";

const opts = args();
const intervalMin = Number(opts.interval ?? 30);
const STATE_FILE = ".state/watch-state.json";

const raw = JSON.parse(await readFile(opts.watches ?? "watches.json", "utf8"));
const demoBase = demoUrl("").replace(/\/$/, "");
const watches = raw
  .filter((w) => w.enabled !== false && /^https?:|\{\{DEMO\}\}/.test(w.url))
  .map((w) => ({ ...w, url: w.url.replace("{{DEMO}}", demoBase) }));
if (!watches.length) {
  console.error("No enabled watches. Edit watches.json.");
  process.exit(1);
}
const demo = raw.some((w) => w.enabled !== false && w.url.includes("{{DEMO}}")) ? await startDemoServer() : null;

await mkdir(".state", { recursive: true });
await mkdir("report/alerts", { recursive: true });
const state = JSON.parse(await readFile(STATE_FILE, "utf8").catch(() => "{}"));

// Runs inside the page: reads price and stock the way most shops publish them.
const READ_PAGE = () => {
  const out = { price: null, inStock: null, source: null };
  const flat = (o, acc = []) => {
    if (Array.isArray(o)) o.forEach((x) => flat(x, acc));
    else if (o && typeof o === "object") {
      acc.push(o);
      Object.values(o).forEach((x) => flat(x, acc));
    }
    return acc;
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const offer = flat(JSON.parse(s.textContent)).find((o) => o.price !== undefined || o.lowPrice !== undefined);
      if (offer) {
        out.price = Number(String(offer.price ?? offer.lowPrice).replace(/[^\d.]/g, ""));
        if (offer.availability) out.inStock = /InStock|LimitedAvailability|PreOrder/i.test(offer.availability);
        out.source = "json-ld";
        break;
      }
    } catch {}
  }
  const text = document.body?.innerText ?? "";
  if (out.price === null) {
    const meta = document.querySelector('meta[itemprop="price"],meta[property="product:price:amount"]');
    const m = meta?.getAttribute("content") ?? /(?:₹|Rs\.?|INR)\s?([\d,]+(?:\.\d+)?)/.exec(text)?.[1];
    if (m) {
      out.price = Number(String(m).replace(/,/g, ""));
      out.source = meta ? "meta" : "text";
    }
  }
  if (out.inStock === null) out.inStock = !/out of stock|sold out|currently unavailable/i.test(text);
  out.text = text.slice(0, 20000);
  return out;
};

function evaluate(w, data) {
  const c = w.condition;
  switch (c.type) {
    case "price-below":
      return { hit: data.price !== null && data.price <= c.value, value: data.price, detail: `price ₹${data.price ?? "?"} (target ₹${c.value}, via ${data.source ?? "none"})` };
    case "in-stock":
      return { hit: data.inStock === true, value: data.inStock, detail: data.inStock ? "in stock" : "out of stock" };
    case "text-appears":
      return { hit: data.text.toLowerCase().includes(c.text.toLowerCase()), value: null, detail: `"${c.text}"` };
    case "text-disappears":
      return { hit: !data.text.toLowerCase().includes(c.text.toLowerCase()), value: null, detail: `"${c.text}" gone` };
    case "changed": {
      const hash = createHash("sha256").update(data.text).digest("hex").slice(0, 16);
      const prev = state[w.name]?.hash;
      return { hit: !!prev && prev !== hash, value: hash, detail: "page text changed", hash };
    }
    default:
      throw new Error(`Unknown condition ${c.type}`);
  }
}

async function notify(w, result, shot) {
  const msg = `${w.name}: ${result.detail}`;
  console.log(`  🔔 ALERT ${msg}`);
  if (process.env.NTFY_TOPIC) {
    const server = process.env.NTFY_SERVER ?? "https://ntfy.sh";
    await fetch(`${server}/${encodeURIComponent(process.env.NTFY_TOPIC)}`, {
      method: "POST",
      body: msg,
      headers: { Title: "Notify Me", Click: w.url, Tags: "bell" },
      signal: AbortSignal.timeout(15_000),
    }).catch((e) => console.log(`  (ntfy failed: ${e.message})`));
  }
  if (process.env.WEBHOOK_URL) {
    await fetch(process.env.WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ watch: w.name, url: w.url, ...result, screenshot: shot }),
      signal: AbortSignal.timeout(15_000),
    }).catch((e) => console.log(`  (webhook failed: ${e.message})`));
  }
}

async function runOnce() {
  const { browser, version } = await connect();
  console.log(`\n[${new Date().toLocaleTimeString()}] checking ${watches.length} watch(es) on ${version}`);
  for (const w of watches) {
    const page = await openPage(browser, { mobile: true });
    try {
      const nav = await goto(page, w.url);
      await sleep(1500);
      const data = await page.evaluate(READ_PAGE);
      const result = evaluate(w, data);
      const prev = state[w.name] ?? {};
      console.log(`  ${result.hit ? "HIT " : "—   "} ${w.name}: ${result.detail}  (${nav.ms} ms)`);
      // Alert on the transition to true, not on every check while it stays true.
      if (result.hit && !prev.hit) {
        const shot = `report/alerts/${w.name.replace(/[^\w-]+/g, "_")}-${Date.now()}.jpg`;
        await page.screenshot({ path: shot, type: "jpeg", quality: 70 }).catch(() => {});
        await notify(w, result, shot);
      }
      state[w.name] = { hit: result.hit, value: result.value, hash: result.hash ?? prev.hash, checkedAt: new Date().toISOString() };
    } catch (e) {
      console.log(`  ERR  ${w.name}: ${e.message.split("\n")[0]}`);
    } finally {
      await page.close().catch(() => {});
    }
  }
  await browser.disconnect();
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2));
}

await runOnce();
if (opts.once) {
  demo?.close();
} else {
  console.log(`\nWatching every ${intervalMin} min. Ctrl+C to stop.`);
  setInterval(() => runOnce().catch((e) => console.error(e.message)), intervalMin * 60_000);
}
