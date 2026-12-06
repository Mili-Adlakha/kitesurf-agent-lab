// Experiment 5: a minimal browsing agent. Gemini reads the compact outline from experiment 3,
// answers the question or picks one action (click, type, scroll), and repeats for a few steps.
// Usage: node 05-ask-page.mjs <url> "<question or task>" [--act] [--steps=5] [--mobile]
//   Without --act the agent may only read and scroll; with --act it may click and type.
import { mkdir } from "node:fs/promises";
import { args, connect, openPage, goto, sleep } from "./lib/browser.mjs";
import { snapshot, clickRef, typeRef, tokens } from "./lib/snapshot.mjs";
import { askJson, hasLlm } from "./lib/llm.mjs";
import { startDemoServer, demoUrl } from "./lib/demo-server.mjs";

const opts = args();
if (!hasLlm()) {
  console.error("Set GEMINI_API_KEY first (Google AI Studio key).");
  process.exit(1);
}
const demo = opts._[0] ? null : await startDemoServer();
const url = opts._[0] || demoUrl("shop.html");
const task = opts._[1] ?? "Which in-stock footwear is cheapest, and what is its discount?";
const allowAct = !!opts.act;
const maxSteps = Number(opts.steps ?? 5);

const { browser, version } = await connect();
const page = await openPage(browser, { mobile: !!opts.mobile });
await goto(page, url);
await sleep(1500);
await mkdir("report", { recursive: true });
console.log(`Engine: ${version}\nTask: ${task}\n`);

const history = [];
let totalTokens = 0;
for (let step = 1; step <= maxSteps; step++) {
  const snap = await snapshot(page, { maxLines: 300 });
  if (process.env.DEBUG) console.log(snap.stats, page.url());
  const actions = allowAct ? `"click" {ref}, "type" {ref, text, submit}, "scroll", "answer" {answer}` : `"scroll", "answer" {answer}`;
  const { json, usage } = await askJson(
    `You are a browsing agent. Task: ${task}\nCurrent page: ${page.url()}\n` +
    `Page outline (numbers in [brackets] are element refs):\n${snap.text}\n\n` +
    `Previous steps: ${JSON.stringify(history)}\n` +
    `Allowed actions: ${actions}. Reply with JSON {"action": ..., "ref": number, "text": string, ` +
    `"submit": boolean, "answer": string, "why": string}. Answer as soon as the outline contains enough.`,
  );
  totalTokens += usage.totalTokenCount ?? 0;
  console.log(`Step ${step}: ${json.action}${json.ref ? ` [${json.ref}]` : ""}${json.text ? ` "${json.text}"` : ""} — ${json.why ?? ""}`);
  if (json.action === "answer") {
    console.log(`\nAnswer: ${json.answer}`);
    break;
  }
  try {
    if (json.action === "click" && allowAct) await clickRef(page, Number(json.ref));
    else if (json.action === "type" && allowAct) await typeRef(page, Number(json.ref), String(json.text ?? ""), { submit: !!json.submit });
    else if (json.action === "scroll") await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.9));
    else throw new Error(`action "${json.action}" not allowed`);
    history.push({ action: json.action, ref: json.ref, text: json.text, ok: true });
  } catch (e) {
    history.push({ action: json.action, ref: json.ref, error: e.message });
  }
  await sleep(1500);
  await page.screenshot({ path: `report/agent-step-${step}.jpg`, type: "jpeg", quality: 70 }).catch(() => {});
}
console.log(`\nLLM tokens used: ${totalTokens} · outline size now ~${tokens((await snapshot(page)).text)} tokens`);
await page.close();
await browser.disconnect();
demo?.close();
