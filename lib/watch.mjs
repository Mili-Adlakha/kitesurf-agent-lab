// The watcher's decision: does this check satisfy the condition, and should the phone hear about it?
// Shared by 02-notify-me.mjs and the experiments, so they measure the same behaviour.
import { createHash } from "node:crypto";

export function evaluate(w, data, prev = {}) {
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
      return { hit: !!prev.hash && prev.hash !== hash, value: hash, detail: "page text changed", hash };
    }
    default:
      throw new Error(`Unknown condition ${c.type}`);
  }
}

// Alert on the transition to true, not on every check while it stays true.
export const shouldAlert = (result, prev = {}) => result.hit && !prev.hit;

export const nextState = (result, prev = {}) => ({
  hit: result.hit,
  value: result.value,
  hash: result.hash ?? prev.hash,
  checkedAt: new Date().toISOString(),
});

export async function notify(w, result, shot) {
  const msg = `${w.name}: ${result.detail}`;
  console.log(`  ALERT ${msg}`);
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
