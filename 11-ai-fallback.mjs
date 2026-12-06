// Experiment 11: what the AI fallback costs, measured.
// Kitesurf opens each page; Gemini reads the page outline and answers "what is the price of this
// model, and is it in stock?". The token counts are the ones Gemini reports, not estimates.
// The same pages are also read with the free label reader (lib/offer.mjs) for comparison.
// Usage: GEMINI_API_KEY=... node 11-ai-fallback.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { connect, openPage, goto, sleep } from "./lib/browser.mjs";
import { readPageFacts } from "./lib/offer.mjs";
import { snapshot, tokens } from "./lib/snapshot.mjs";
import { askJson, hasLlm } from "./lib/llm.mjs";

if (!hasLlm()) {
  console.error("Set GEMINI_API_KEY first.");
  process.exit(1);
}

const PAGES = [
  { id: "samsung-a37", shop: "Samsung.com", product: "Galaxy A37 5G, 8 GB RAM, 128 GB", url: "https://www.samsung.com/in/smartphones/galaxy-a37/buy/", match: { name: "A37 5G 8 GB | 128 GB" }, truth: "Label: ₹48,999, in stock" },
  { id: "amazon-a37", shop: "Amazon.in", product: "Samsung Galaxy A37 5G, 8 GB RAM, 128 GB", url: "https://www.amazon.in/dp/B0GS1DDQXH", match: { name: "128GB" }, truth: "No label on the page" },
  { id: "mi-redmi-17", shop: "Xiaomi India", product: "Redmi 17 5G", url: "https://www.mi.com/in/product/redmi-17-5g/buy/", truth: "Label (after JavaScript): ₹25,999, in stock" },
  { id: "oneplus-15", shop: "OnePlus India", product: "OnePlus 15", url: "https://www.oneplus.in/15", truth: "No label and no rupee price in the page text" },
];

const { browser, version } = await connect();
console.log(`Engine: ${version}\n`);
const results = [];
for (const p of PAGES) {
  const page = await openPage(browser, { mobile: true });
  const row = { ...p };
  try {
    const nav = await goto(page, p.url, 60_000);
    await sleep(3000);
    const facts = await page.evaluate(readPageFacts, p.match ?? null);
    row.label = { price: facts.source === "json-ld" ? facts.price : null, inStock: facts.source === "json-ld" ? facts.inStock : null, aiTokens: 0 };
    const outline = (await snapshot(page)).text;
    row.outlineEstimate = tokens(outline);
    const t0 = Date.now();
    const { json, usage } = await askJson(
      `You are checking a product page for a price alert.\nProduct: ${p.product}\n` +
        `Using only the page outline below, reply with JSON: {"found": boolean, "priceInr": number|null, "inStock": boolean|null, "evidence": "the exact words from the page you used, or why you could not tell"}.\n` +
        `If the page does not clearly state this product's current price, set found to false. Do not guess.\n\nPAGE OUTLINE:\n${outline}`,
    );
    row.ai = {
      ms: Date.now() - t0,
      answer: json,
      promptTokens: usage.promptTokenCount ?? null,
      outputTokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
      totalTokens: usage.totalTokenCount ?? null,
    };
    row.httpStatus = nav.status;
  } catch (e) {
    row.error = e.message.split("\n")[0];
  } finally {
    await page.close().catch(() => {});
  }
  results.push(row);
  const a = row.ai?.answer;
  console.log(
    `${p.shop.padEnd(14)} label: ${row.label?.price ? `₹${row.label.price}` : "none"}  AI: ${a ? (a.found ? `₹${a.priceInr} ${a.inStock === false ? "out of stock" : a.inStock ? "in stock" : ""}` : "not found") : row.error}  tokens ${row.ai?.totalTokens ?? "-"} (outline est. ${row.outlineEstimate ?? "-"})`,
  );
  if (a) console.log(`               evidence: ${String(a.evidence).slice(0, 140)}`);
}
await browser.disconnect();

await mkdir("report", { recursive: true });
await writeFile(
  "report/ai-fallback.json",
  JSON.stringify({ question: "What does asking an AI for the price cost, and is the answer right?", engine: version, model: process.env.GEMINI_MODEL ?? "gemini-2.5-flash", measuredAt: new Date().toISOString(), results }, null, 2),
);
console.log("\nWrote report/ai-fallback.json");
