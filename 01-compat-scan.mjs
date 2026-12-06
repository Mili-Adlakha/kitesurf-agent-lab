// Experiment 1: how much of the real (Indian) web does Kitesurf handle?
// Usage: node 01-compat-scan.mjs [--mobile] [--only=myntra,flipkart] [--sites=sites.json]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { args, connect, openPage, goto, sleep, BLOCK_PATTERNS } from "./lib/browser.mjs";
import { snapshot, tokens } from "./lib/snapshot.mjs";

const opts = args();
const only = opts.only ? new Set(String(opts.only).split(",")) : null;
const sites = JSON.parse(await readFile(opts.sites ?? "sites.json", "utf8")).filter((s) => !only || only.has(s.name));
const mobile = !!opts.mobile;
const settle = Number(opts.settle ?? 2000);

await mkdir("report/shots", { recursive: true });
const { browser, endpoint, version } = await connect();
console.log(`Engine: ${version} at ${endpoint} — ${sites.length} sites, ${mobile ? "mobile" : "desktop"} viewport\n`);

const results = [];
for (const site of sites) {
  const page = await openPage(browser, { mobile });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message ?? e).slice(0, 200)));
  const r = { ...site, ok: false };
  try {
    const nav = await goto(page, site.url);
    await sleep(settle);
    Object.assign(r, { loadMs: nav.ms, httpStatus: nav.status, warning: nav.warning });
    r.title = await page.title().catch(() => "");
    const bodyText = await page.evaluate(() => document.body?.innerText ?? "").catch(() => "");
    r.textChars = bodyText.length;
    try {
      const snap = await snapshot(page);
      Object.assign(r, { axNodes: snap.stats.axNodes, interactive: snap.stats.interactive, outlineTokens: tokens(snap.text) });
    } catch (e) {
      r.axError = e.message;
    }
    r.shot = `shots/${site.name}${mobile ? "-m" : ""}.jpg`;
    await page.screenshot({ path: `report/${r.shot}`, type: "jpeg", quality: 70 }).catch((e) => {
      r.shot = null;
      r.shotError = e.message;
    });
    const blocked = BLOCK_PATTERNS.test(`${r.title} ${bodyText.slice(0, 2000)}`) || [403, 429].includes(r.httpStatus);
    const netFail = /net::ERR|ERR_|ECONNREFUSED/i.test(r.warning ?? "");
    r.verdict = blocked ? "blocked" : netFail ? "failed" : r.httpStatus >= 400 ? "http-error"
      : r.textChars < 200 ? "empty" : r.warning ? "partial" : "ok";
    r.ok = r.verdict === "ok";
  } catch (e) {
    r.verdict = "failed";
    r.error = e.message.split("\n")[0];
  }
  r.jsErrors = errors.slice(0, 5);
  results.push(r);
  console.log(`${r.verdict.padEnd(8)} ${site.name.padEnd(14)} ${String(r.loadMs ?? "-").padStart(6)} ms  ` +
    `${String(r.interactive ?? "-").padStart(4)} controls  ${(r.title ?? r.error ?? "").slice(0, 60)}`);
  await page.close().catch(() => {});
}
await browser.disconnect();

const counts = results.reduce((m, r) => ((m[r.verdict] = (m[r.verdict] ?? 0) + 1), m), {});
const meta = { engine: version, endpoint, mobile, at: new Date().toISOString(), counts };
await writeFile("report/compat.json", JSON.stringify({ meta, results }, null, 2));
await writeFile("report/compat.html", html(meta, results));
console.log(`\n${JSON.stringify(counts)}\nReport: report/compat.html`);

function html(meta, rows) {
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const color = { ok: "#1b7a3d", partial: "#9a6700", empty: "#9a6700", blocked: "#b3261e", failed: "#b3261e", "http-error": "#b3261e" };
  return `<!doctype html><meta charset="utf-8"><title>Compatibility scan</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;color:#1d2433}table{border-collapse:collapse;width:100%}
td,th{border-bottom:1px solid #e3e7f0;padding:8px;text-align:left;vertical-align:top;font-size:14px}
img{width:240px;border:1px solid #e3e7f0}.v{font-weight:600}small{color:#5c6578}</style>
<h1>Compatibility scan</h1>
<p><small>${esc(meta.engine)} · ${meta.mobile ? "mobile" : "desktop"} viewport · ${esc(meta.at)} · ${esc(JSON.stringify(meta.counts))}</small></p>
<table><tr><th>Site</th><th>Verdict</th><th>Load</th><th>Agent view</th><th>Notes</th><th>Screenshot</th></tr>
${rows.map((r) => `<tr><td><b>${esc(r.name)}</b><br><small>${esc(r.group)}</small><br><a href="${esc(r.url)}">${esc(r.url)}</a></td>
<td class="v" style="color:${color[r.verdict] ?? "#000"}">${esc(r.verdict)}</td>
<td>${r.loadMs ?? "-"} ms<br><small>HTTP ${r.httpStatus ?? "-"}</small></td>
<td>${r.interactive ?? "-"} controls<br><small>${r.axNodes ?? "-"} AX nodes · ~${r.outlineTokens ?? "-"} tokens</small></td>
<td><small>${esc(r.title)}<br>${esc(r.warning ?? r.error ?? r.axError ?? "")}${r.jsErrors?.length ? "<br>JS: " + esc(r.jsErrors.join(" | ")) : ""}</small></td>
<td>${r.shot ? `<a href="${r.shot}"><img src="${r.shot}" loading="lazy"></a>` : "-"}</td></tr>`).join("\n")}
</table>`;
}
