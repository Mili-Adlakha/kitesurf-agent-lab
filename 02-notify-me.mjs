// Experiment 2: Notify Me as a cloud watcher. Checks pages on a schedule and pushes an alert
// when a condition becomes true: price-below, in-stock, text-appears, text-disappears, changed.
// Usage: node 02-notify-me.mjs [--once] [--interval=30] [--watches=watches.json]
// Phone alerts: set NTFY_TOPIC (install the ntfy app and subscribe to the same topic).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { args, connect, openPage, goto, sleep } from "./lib/browser.mjs";
import { readPageFacts } from "./lib/offer.mjs";
import { evaluate, shouldAlert, nextState, notify } from "./lib/watch.mjs";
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

async function runOnce() {
  const { browser, version } = await connect();
  console.log(`\n[${new Date().toLocaleTimeString()}] checking ${watches.length} watch(es) on ${version}`);
  for (const w of watches) {
    const page = await openPage(browser, { mobile: true });
    try {
      const nav = await goto(page, w.url);
      await sleep(1500);
      const data = await page.evaluate(readPageFacts, w.match ?? null);
      const prev = state[w.name] ?? {};
      const result = evaluate(w, data, prev);
      console.log(`  ${result.hit ? "HIT " : "—   "} ${w.name}: ${result.detail}  (${nav.ms} ms)`);
      if (shouldAlert(result, prev)) {
        const shot = `report/alerts/${w.name.replace(/[^\w-]+/g, "_")}-${Date.now()}.jpg`;
        await page.screenshot({ path: shot, type: "jpeg", quality: 70 }).catch(() => {});
        await notify(w, result, shot);
      }
      state[w.name] = nextState(result, prev);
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
