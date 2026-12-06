// Experiment 4: a site that talks to agents. The demo store declares WebMCP tools; the agent
// discovers them through Kitesurf's WebMCP protocol domain and calls them, with no scraping.
// Usage: node 04-webmcp.mjs                       scripted shopping run
//        node 04-webmcp.mjs --ask="find running shoes under 3000 and add the cheapest to cart"
//        (--ask needs GEMINI_API_KEY)
import { args, connect, openPage, goto, sleep, cdpOf } from "./lib/browser.mjs";
import { startDemoServer, demoUrl } from "./lib/demo-server.mjs";
import { askJson } from "./lib/llm.mjs";

const opts = args();
const demo = await startDemoServer();
const url = opts.url ?? demoUrl("shop.html");

const { browser, version } = await connect();
const page = await openPage(browser);
const cdp = await cdpOf(page);

// Discover tools through the protocol (Kitesurf). Fall back to calling the page directly on
// engines without a WebMCP domain, so the demo still runs for comparison.
const tools = new Map();
const pending = new Map();
let mode = "webmcp";
cdp.on("WebMCP.toolsAdded", ({ tools: added }) => added.forEach((t) => tools.set(t.name, t)));
cdp.on("WebMCP.toolsRemoved", ({ tools: removed }) => removed.forEach((t) => tools.delete(t.name)));
cdp.on("WebMCP.toolResponded", (e) => pending.get(e.invocationId)?.(e));
try {
  await cdp.send("WebMCP.enable");
} catch {
  mode = "page-fallback";
}

await goto(page, url);
await page.evaluate("window.__ready").catch(() => {});
await sleep(1000);

if (mode === "page-fallback" || tools.size === 0) {
  mode = "page-fallback";
  const list = await page.evaluate(() =>
    (window.__demoTools ?? []).map(({ name, description, inputSchema, annotations }) => ({ name, description, inputSchema, annotations })),
  );
  list.forEach((t) => tools.set(t.name, t));
}
console.log(`Engine: ${version}\nDiscovery: ${mode === "webmcp" ? "WebMCP protocol domain" : "direct page call (no WebMCP domain on this engine)"}\n`);
console.log("Tools the page offers:");
for (const t of tools.values()) {
  const a = t.annotations ?? {};
  const flags = [a.readOnly || a.readOnlyHint ? "read-only" : null, a.consequential || a.consequentialHint ? "needs-consent" : null, a.autosubmit ? "form" : null].filter(Boolean);
  console.log(`  • ${t.name}${flags.length ? ` [${flags.join(", ")}]` : ""} — ${t.description}`);
}

async function call(name, input = {}) {
  const tool = tools.get(name);
  if (!tool) throw new Error(`No tool ${name}`);
  if (mode === "webmcp") {
    const { invocationId } = await cdp.send("WebMCP.invokeTool", { frameId: tool.frameId, toolName: name, input });
    const e = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${name} timed out`)), 20_000);
      pending.set(invocationId, (ev) => (clearTimeout(timer), resolve(ev)));
    });
    pending.delete(invocationId);
    if (e.status !== "Completed") throw new Error(e.errorText ?? e.status);
    return e.output?.content?.map((c) => c.text).join("\n") ?? JSON.stringify(e.output);
  }
  const out = await page.evaluate(
    async (n, i) => {
      const t = window.__demoTools.find((x) => x.name === n);
      const r = await t.execute(i, { signal: new AbortController().signal });
      return typeof r === "string" ? r : r.content.map((c) => c.text).join("\n");
    },
    name,
    input,
  );
  return out;
}

const show = (name, input, out) => console.log(`\n→ ${name}(${JSON.stringify(input)})\n  ${String(out).slice(0, 400)}`);

if (opts.ask) {
  // The LLM plans with the tool list only; it never sees the page's HTML.
  const goal = String(opts.ask);
  const history = [];
  const toolList = [...tools.values()].map(({ name, description, inputSchema, annotations }) => ({ name, description, inputSchema, annotations }));
  for (let step = 1; step <= 6; step++) {
    const { json, usage } = await askJson(
      `You are a shopping agent operating a website through its declared tools.\n` +
      `Goal: ${goal}\nTools: ${JSON.stringify(toolList)}\nSteps so far: ${JSON.stringify(history)}\n` +
      `Reply with JSON: {"tool": "<name>", "input": {...}, "why": "..."} for the next call, ` +
      `or {"done": true, "answer": "..."} when the goal is met. Prices are INR.`,
    );
    if (json.done) {
      console.log(`\nAgent: ${json.answer}\n(tokens used on last step: ${usage.totalTokenCount ?? "?"})`);
      break;
    }
    const out = await call(json.tool, json.input ?? {}).catch((e) => `ERROR: ${e.message}`);
    show(json.tool, json.input ?? {}, out);
    console.log(`  why: ${json.why ?? ""}`);
    history.push({ tool: json.tool, input: json.input, result: String(out).slice(0, 1500) });
  }
} else {
  // Scripted run: search, inspect, add the cheapest in-stock pair, alert on the out-of-stock one.
  const found = JSON.parse(await call("searchProducts", { category: "footwear", maxPrice: 3500 }));
  show("searchProducts", { category: "footwear", maxPrice: 3500 }, JSON.stringify(found));
  const cheapest = found.filter((p) => p.inStock).sort((a, b) => a.price - b.price)[0];
  show("getProductDetails", { productId: cheapest.id }, await call("getProductDetails", { productId: cheapest.id }));
  show("addToCart", { productId: cheapest.id }, await call("addToCart", { productId: cheapest.id }));
  const oos = found.find((p) => !p.inStock);
  if (oos) show("setPriceAlert", { productId: oos.id }, await call("setPriceAlert", { productId: oos.id }));
  show("viewCart", {}, await call("viewCart"));
}

await page.screenshot({ path: "report/webmcp-shop.png" }).catch(() => {});
console.log("\nScreenshot of the page after the agent's calls: report/webmcp-shop.png");
await page.close();
await browser.disconnect();
demo.close();
