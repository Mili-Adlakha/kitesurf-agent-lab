// Experiment 3: what should an AI agent "see"? Compares raw HTML, visible text and a compact
// accessibility outline with clickable refs, and estimates the tokens each would cost.
// Usage: node 03-agent-snapshot.mjs <url> [--mobile] [--lines=400]   (no url = demo store)
import { mkdir, writeFile } from "node:fs/promises";
import { args, connect, openPage, goto, sleep } from "./lib/browser.mjs";
import { snapshot, tokens } from "./lib/snapshot.mjs";
import { startDemoServer, demoUrl } from "./lib/demo-server.mjs";

const opts = args();
const demo = opts._[0] ? null : await startDemoServer();
const url = opts._[0] || demoUrl("shop.html");

const { browser, version } = await connect();
const page = await openPage(browser, { mobile: !!opts.mobile });
const nav = await goto(page, url);
await sleep(1500);

const html = await page.content();
const visible = await page.evaluate(() => document.body?.innerText ?? "");
const snap = await snapshot(page, { maxLines: Number(opts.lines ?? 400) });

console.log(snap.text.split("\n").slice(0, 60).join("\n"));
if (snap.stats.lines > 60) console.log(`… (${snap.stats.lines - 60} more lines in the saved file)`);

const row = (label, s) => `${label.padEnd(22)} ${String(s.length).padStart(9)} chars  ~${String(tokens(s)).padStart(7)} tokens`;
console.log(`\n${version} · ${url} · loaded in ${nav.ms} ms`);
console.log(row("Raw HTML", html));
console.log(row("Visible text", visible));
console.log(row("Agent outline", snap.text));
console.log(`Outline is ${(html.length / Math.max(snap.text.length, 1)).toFixed(1)}x smaller than HTML, ` +
  `with ${snap.stats.interactive} actionable refs${snap.stats.truncated ? " (truncated)" : ""}.`);

await mkdir("report", { recursive: true });
const file = `report/snapshot-${new URL(url).hostname}.txt`;
await writeFile(file, `# ${url}\n# ${version}\n\n${snap.text}\n`);
console.log(`Saved ${file}`);

await page.close();
await browser.disconnect();
demo?.close();
