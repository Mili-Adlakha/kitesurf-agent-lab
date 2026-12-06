// Draws the README infographics in docs/ from the measured results in report/.
// Usage: node scripts/charts.mjs   (after 01, 07 and 08 have written their JSON)
import { mkdir, readFile, writeFile } from "node:fs/promises";

const read = async (f) => JSON.parse(await readFile(f, "utf8"));
const compat = await read("report/compat.json");
const shops = await read("report/shop-prices.json");
const week = await read("report/watch-week.json");
const jsPagesData = await read("report/js-pages.json");
const aiData = await read("report/ai-fallback.json");
const dayData = await read("report/real-watch.json").catch(() => null);

const C = {
  bg: "#f5f7fb",
  card: "#ffffff",
  line: "#e2e7f0",
  ink: "#1b2333",
  muted: "#5b6578",
  faint: "#8a93a6",
  navy: "#1f3b73",
  navySoft: "#e6edf8",
  green: "#1b7a3d",
  greenSoft: "#e5f3ea",
  amber: "#9a6200",
  amberSoft: "#fbf0dc",
  red: "#b3261e",
  redSoft: "#fbe7e5",
  grey: "#6b7385",
  greySoft: "#eceff4",
};
const FONT = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rupees = (n) => "₹" + Number(n).toLocaleString("en-IN");
const num = (n) => Number(n).toLocaleString("en-IN");
const T = (x, y, s, { size = 14, weight = 400, fill = C.ink, anchor = "start" } = {}) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
const R = (x, y, w, h, { fill = C.card, stroke = C.line, r = 10 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ""}/>`;
const svg = (w, h, title, desc, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d">\n` +
  `<title id="t">${esc(title)}</title>\n<desc id="d">${esc(desc)}</desc>\n` +
  `<rect width="${w}" height="${h}" rx="14" fill="${C.bg}"/>\n${body}\n</svg>\n`;

const pill = (x, y, label, tone) => {
  const tones = {
    good: [C.greenSoft, C.green],
    warn: [C.amberSoft, C.amber],
    bad: [C.redSoft, C.red],
    neutral: [C.greySoft, C.grey],
  };
  const [bg, fg] = tones[tone];
  const w = Math.round(label.length * 7.4 + 22);
  return { w, s: `${R(x, y, w, 24, { fill: bg, stroke: null, r: 12 })}${T(x + w / 2, y + 16.5, label, { size: 12.5, weight: 600, fill: fg, anchor: "middle" })}` };
};

const results = shops.results;
const byId = Object.fromEntries(results.map((r) => [r.id, r]));
const samsung = results.filter((r) => r.shop === "Samsung.com");
const priced = results.filter((r) => r.verdict === "price");
const A = week.partA;
const B = week.partB;
const realChecks = B.watches.reduce((n, w) => n + w.totals.checks, 0);
const realAlerts = B.watches.reduce((n, w) => n + w.totals.alerts, 0);
const realOutline = B.watches.reduce((n, w) => n + w.totals.outlineTokens, 0);
const outlineRange = [Math.min(...samsung.map((r) => r.outlineTokens)), Math.max(...samsung.map((r) => r.outlineTokens))];
const a37 = byId["samsung-a37"];
const perMonth = 48 * 30;
const aiTotals = aiData.results.filter((r) => r.ai).map((r) => r.ai.totalTokens);
const aiRange = [Math.min(...aiTotals), Math.max(...aiTotals)];

// 1. Hero: the idea in three steps, with the headline numbers.
function hero() {
  const step = (x, n, title, lines, icon) => {
    let s = R(x, 120, 280, 128);
    s += `<circle cx="${x + 36}" cy="${156}" r="16" fill="${C.navy}"/>` + T(x + 36, 161.5, String(n), { size: 15, weight: 700, fill: "#fff", anchor: "middle" });
    s += icon(x + 250, 156);
    s += T(x + 64, 162, title, { size: 17, weight: 650 });
    lines.forEach((l, i) => (s += T(x + 24, 200 + i * 22, l, { size: 14.5, fill: C.muted })));
    return s;
  };
  const phone = (cx, cy) => `<rect x="${cx - 11}" y="${cy - 18}" width="22" height="36" rx="5" fill="none" stroke="${C.navy}" stroke-width="2.5"/><line x1="${cx - 4}" y1="${cy + 12}" x2="${cx + 4}" y2="${cy + 12}" stroke="${C.navy}" stroke-width="2.5" stroke-linecap="round"/>`;
  const cloud = (cx, cy) => `<path d="M${cx - 20} ${cy + 10} h36 a10 10 0 0 0 0 -20 a14 14 0 0 0 -27 -3 a11 11 0 0 0 -9 23 z" fill="none" stroke="${C.navy}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const bell = (cx, cy) => `<path d="M${cx - 13} ${cy + 8} h26 l-3 -4 v-9 a10 10 0 0 0 -20 0 v9 z" fill="none" stroke="${C.green}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${cx}" cy="${cy + 13}" r="3" fill="${C.green}"/>`;
  let b = T(40, 56, "Notify Me, powered by Kitesurf", { size: 28, weight: 700 });
  b += T(40, 88, "Tap once, close the page. A browser in the cloud keeps checking. Your phone hears about it only when something changes.", { size: 15.5, fill: C.muted });
  b += step(40, 1, "You tap Notify me", ["on a product page,", "then close it."], phone);
  b += step(340, 2, "Kitesurf checks", ["the shop in the cloud, reading", "the price the shop publishes."], cloud);
  b += step(640, 3, "Your phone buzzes", ["once, when the price drops", "or the item is back in stock."], bell);
  b += `<path d="M322 184 l12 0 m-5 -5 l5 5 l-5 5" stroke="${C.faint}" stroke-width="2" fill="none"/><path d="M622 184 l12 0 m-5 -5 l5 5 l-5 5" stroke="${C.faint}" stroke-width="2" fill="none"/>`;
  const stats = [
    [`${samsung.filter((r) => r.verdict === "price").length} of ${samsung.length}`, "Samsung India pages gave the", "price with no AI"],
    [`${A.totals.alerts} alerts`, `in ${A.totals.checks} checks of a price-drop week,`, "never a repeat"],
    ["0 tokens", "of AI per check. Asking Gemini instead:", `${num(aiRange[0])}–${num(aiRange[1])} tokens, measured`],
  ];
  stats.forEach(([big, l1, l2], i) => {
    const x = 40 + i * 300;
    b += R(x, 268, 280, 96, { fill: C.navySoft, stroke: null });
    b += T(x + 20, 304, big, { size: 24, weight: 700, fill: i === 2 ? C.green : C.navy });
    b += T(x + 20, 328, l1, { size: 13.5, fill: C.muted });
    b += T(x + 20, 347, l2, { size: 13.5, fill: C.muted });
  });
  return svg(960, 388, "Notify Me, powered by Kitesurf", "Three steps: tap Notify me, Kitesurf checks the shop in the cloud, your phone buzzes once when something changes.", b);
}

// 2. What Kitesurf is.
function kitesurf() {
  let b = T(40, 52, "What Kitesurf is", { size: 24, weight: 700 });
  b += T(40, 80, "An experimental browser engine from Cloudflare that runs on Cloudflare Workers. No Chrome, no container behind it.", { size: 15, fill: C.muted });
  // Left: who drives it.
  b += R(40, 112, 230, 236);
  b += T(60, 142, "Your code drives it", { size: 15.5, weight: 650 });
  ["Puppeteer", "Playwright", "AI agents through", "chrome-devtools-mcp", "This repo's watcher"].forEach((s, i) => {
    const indent = i === 3 ? 14 : 0;
    b += T(60 + indent, 174 + i * 30, s, { size: 14.5, fill: i === 4 ? C.navy : C.ink, weight: i === 4 ? 650 : 400 });
  });
  // Arrow with protocol label.
  b += `<line x1="278" y1="230" x2="372" y2="230" stroke="${C.navy}" stroke-width="2.5"/><path d="M366 224 l8 6 l-8 6" fill="none" stroke="${C.navy}" stroke-width="2.5"/>`;
  b += T(325, 200, "Chrome", { size: 12, fill: C.muted, anchor: "middle" }) + T(325, 216, "DevTools", { size: 12, fill: C.muted, anchor: "middle" });
  b += T(325, 252, "Protocol", { size: 12, fill: C.muted, anchor: "middle" });
  // Middle: the engine.
  b += R(380, 112, 300, 236, { fill: C.navy, stroke: null });
  b += T(400, 142, "Kitesurf engine", { size: 16, weight: 700, fill: "#fff" });
  b += T(400, 162, "on Cloudflare Workers", { size: 13, fill: "#c9d5ec" });
  const parts = [["Reads HTML", "Blitz"], ["Applies CSS", "Stylo, from Servo"], ["Runs page JavaScript", "Boa"], ["Lays out and paints", "Blitz, Parley, Vello"]];
  parts.forEach(([a, z], i) => {
    const y = 180 + i * 38;
    b += R(400, y, 260, 30, { fill: "#2c4a86", stroke: null, r: 7 });
    b += T(414, y + 20, a, { size: 13.5, weight: 600, fill: "#fff" });
    b += T(648, y + 20, z, { size: 12, fill: "#c9d5ec", anchor: "end" });
  });
  b += `<line x1="686" y1="230" x2="756" y2="230" stroke="${C.navy}" stroke-width="2.5"/><path d="M750 224 l8 6 l-8 6" fill="none" stroke="${C.navy}" stroke-width="2.5"/>`;
  // Right: what you get.
  b += R(764, 112, 156, 236);
  b += T(784, 142, "You get back", { size: 15.5, weight: 650 });
  ["The page itself", "Prices, stock", "Screenshots", "PDFs"].forEach((s, i) => {
    b += T(784, 174 + i * 30, s, { size: 14.5 });
  });
  // Bottom facts.
  const facts = [
    ["Each page runs alone", "in its own isolated", "worker"],
    ["Starts in under a second", "in the local Docker", "image"],
    ["Open source", "Apache-2.0 licence"],
    ["Still experimental", "No login built in. Not a", "hardened sandbox."],
  ];
  facts.forEach(([a, ...z], i) => {
    const x = 40 + i * 222;
    b += R(x, 368, 210, 84, { fill: i === 3 ? C.amberSoft : C.card, stroke: i === 3 ? null : C.line });
    b += T(x + 16, 396, a, { size: 14.5, weight: 650, fill: i === 3 ? C.amber : C.ink });
    z.forEach((l, j) => (b += T(x + 16, 420 + j * 18, l, { size: 13, fill: C.muted })));
  });
  b += T(40, 480, "Source: github.com/cloudflare/kitesurf and kitesurf.dev, read 6 Dec 2026.", { size: 12, fill: C.faint });
  return svg(960, 500, "What Kitesurf is", "Your code talks to Kitesurf over the Chrome DevTools Protocol. Kitesurf reads HTML, applies CSS, runs JavaScript and paints pages on Cloudflare Workers, without Chrome.", b);
}

// 3. Real product pages.
function shopsChart() {
  const tone = { price: "good", "wrong-model": "warn", guess: "warn", blocked: "bad", empty: "neutral", "no-price": "neutral", failed: "bad" };
  const label = { price: "Price, no AI", "wrong-model": "Wrong model", guess: "Guess only", blocked: "Refused", empty: "Blank page", "no-price": "No price", failed: "Failed" };
  const what = (r) => {
    if (r.verdict === "blocked") return `The shop refused the visit (HTTP ${r.httpStatus}).`;
    if (r.verdict === "wrong-model") {
      const o = r.offers?.[0];
      const size = /(\d+\s?GB)\)?$/.exec(o?.name ?? "")?.[1] ?? "another";
      return `Lists ${rupees(o.price)}, but for the ${size} model.`;
    }
    if (r.verdict === "guess") return `No listed price. Text guess: “${rupees(r.price)}”. Wrong.`;
    if (r.verdict === "price") {
      const sold = (r.offers ?? []).filter((o) => o.inStock === false && r.match?.name && o.name?.toLowerCase().includes(r.match.name.toLowerCase())).length;
      let s = `${rupees(r.price)} · ${r.inStock ? "in stock" : "out of stock"}`;
      if (r.id === "samsung-a37" && sold) s += ` · 1 colour sold out`;
      if (r.naive?.price && r.naive.price !== r.price) s += ` · page's cheapest is a different phone`;
      return s;
    }
    return r.error ?? "";
  };
  const groups = [
    ["One phone, five shops: Galaxy A37 5G, 8 GB | 128 GB", results.filter((r) => r.group === "a37")],
    ["Samsung India buy pages", results.filter((r) => r.group === "samsung")],
  ];
  let y = 104;
  let b = T(40, 50, "Can the watcher read the price without AI?", { size: 24, weight: 700 });
  b += T(40, 78, `${results.length} real product pages, each opened once in Kitesurf on a phone-sized screen.`, { size: 15, fill: C.muted });
  for (const [title, rows] of groups) {
    b += T(40, y + 18, title, { size: 15.5, weight: 650, fill: C.navy });
    y += 30;
    b += R(40, y, 880, rows.length * 40 + 8);
    rows.forEach((r, i) => {
      const ry = y + 4 + i * 40;
      if (i) b += `<line x1="56" y1="${ry}" x2="904" y2="${ry}" stroke="${C.line}"/>`;
      const name = r.group === "a37" ? r.shop : r.product;
      b += T(60, ry + 26, name, { size: 14.5, weight: 600 });
      const p = pill(312, ry + 9, label[r.verdict], tone[r.verdict]);
      b += p.s;
      b += T(452, ry + 26, what(r), { size: 14, fill: r.verdict === "price" ? C.ink : C.muted });
    });
    y += rows.length * 40 + 8 + 22;
  }
  const counts = results.reduce((m, r) => ((m[r.verdict] = (m[r.verdict] ?? 0) + 1), m), {});
  const order = ["price", "wrong-model", "guess", "blocked", "empty", "no-price", "failed"].filter((k) => counts[k]);
  const toneFill = { good: C.green, warn: C.amber, bad: C.red, neutral: C.grey };
  let x = 40;
  for (const r of order.flatMap((k) => results.filter((r) => r.verdict === k))) {
    b += `<rect x="${x}" y="${y}" width="84" height="14" rx="4" fill="${toneFill[tone[r.verdict]]}"/>`;
    x += 88;
  }
  y += 40;
  x = 40;
  for (const k of order) {
    b += `<rect x="${x}" y="${y - 11}" width="12" height="12" rx="3" fill="${toneFill[tone[k]]}"/>`;
    const t = `${counts[k]} ${label[k].replace("AI", "AI").toLowerCase().replace("no ai", "no AI")}`;
    b += T(x + 18, y, t, { size: 13.5, weight: 600, fill: C.ink });
    x += 18 + t.length * 7.6 + 26;
  }
  y += 34;
  b += T(40, y, `Measured ${shops.measuredAt.slice(0, 10)}. Prices change; they are what the shops published at that moment.`, { size: 12, fill: C.faint });
  return svg(960, y + 22, "Can the watcher read the price without AI?", `${priced.length} of ${results.length} real product pages gave the watched model's price with no AI. All were Samsung India pages.`, b);
}

// 4. The S26 trap.
function trap() {
  const r = byId["samsung-s26"];
  const naive = r.naive.chosen;
  const offers = r.offers;
  const models = [
    ["Galaxy S26", offers.filter((o) => /Galaxy S26 \d/.test(o.name ?? "")).length],
    ["Galaxy S26+", offers.filter((o) => /S26\+/.test(o.name ?? "")).length],
    ["Galaxy S26 FE", offers.filter((o) => /S26 FE/.test(o.name ?? "")).length],
  ];
  let b = T(40, 50, "The cheapest price on the page is not always your price", { size: 22, weight: 700 });
  b += T(40, 78, `Samsung's Galaxy S26 buy page publishes ${r.offerCount} prices, for three different phones.`, { size: 15, fill: C.muted });
  // Offer strip.
  let x = 40;
  const total = models.reduce((n, [, c]) => n + c, 0);
  models.forEach(([m, c], i) => {
    const w = (c / total) * 880;
    const fill = [C.navy, "#5b77ad", "#9fb3d6"][i];
    b += `<rect x="${x}" y="100" width="${w - 4}" height="28" rx="7" fill="${fill}"/>`;
    if (c) b += T(x + 2, 150, `${w > 190 ? m : m.replace("Galaxy ", "")} · ${c}`, { size: 13.5, weight: 650, fill: C.ink });
    x += w;
  });
  // Two answers.
  b += R(40, 172, 430, 128, { fill: C.redSoft, stroke: null });
  b += T(60, 202, "Take the cheapest price on the page", { size: 15, weight: 650, fill: C.red });
  b += T(60, 246, rupees(naive.price), { size: 32, weight: 700, fill: C.red });
  b += T(60, 278, `That is the ${naive.name.replace(/\s\d+ GB.*$/, "")}. A different phone.`, { size: 14, fill: C.ink });
  b += R(490, 172, 430, 128, { fill: C.greenSoft, stroke: null });
  b += T(510, 202, "Match the model the shopper tapped", { size: 15, weight: 650, fill: C.green });
  b += T(510, 246, rupees(r.price), { size: 32, weight: 700, fill: C.green });
  b += T(510, 278, `${r.chosen.name.replace(/\s+[A-Z][a-z]+(\s[A-Z][a-z]+)?$/, "")}, in stock.`, { size: 14, fill: C.ink });
  b += T(40, 328, `A watch that skipped this check would be wrong by ${rupees(r.price - naive.price)}. This repo's watcher stores the model and matches it every time.`, { size: 14, fill: C.muted });
  return svg(960, 350, "The cheapest price on the page is not always your price", `The Galaxy S26 page lists ${r.offerCount} prices across three phones. The cheapest is the S26 FE at ${rupees(naive.price)}. The S26 256 GB is ${rupees(r.price)}.`, b);
}

// 5. A week of checks.
function weekChart() {
  const checks = A.checks;
  const target = A.watch.condition.value;
  const x0 = 96, x1 = 900, y0 = 300, y1 = 120;
  const lo = 1300, hi = 2100;
  const X = (i) => x0 + (i * (x1 - x0)) / (checks.length - 1);
  const Y = (v) => y0 - ((v - lo) * (y0 - y1)) / (hi - lo);
  let b = T(40, 50, "A week of price checks, one alert per drop", { size: 24, weight: 700 });
  b += T(40, 78, `The script changed the sample jacket's price before each check. Watch: tell me if it is ${rupees(target)} or less.`, { size: 15, fill: C.muted });
  for (const v of [1400, 1600, 1800]) {
    b += `<line x1="${x0}" y1="${Y(v)}" x2="${x1}" y2="${Y(v)}" stroke="${C.line}"/>`;
    b += T(x0 - 12, Y(v) + 4, rupees(v), { size: 12, fill: C.faint, anchor: "end" });
  }
  b += `<rect x="${x0}" y="${Y(target)}" width="${x1 - x0}" height="${y0 - Y(target)}" fill="${C.greenSoft}" opacity="0.7"/>`;
  b += `<line x1="${x0}" y1="${Y(target)}" x2="${x1}" y2="${Y(target)}" stroke="${C.green}" stroke-width="2" stroke-dasharray="6 5"/>`;
  b += T(x0 + 8, Y(target) + 18, `Alert line ${rupees(target)}`, { size: 12.5, weight: 650, fill: C.green });
  b += `<polyline points="${checks.map((c, i) => `${X(i)},${Y(c.price)}`).join(" ")}" fill="none" stroke="${C.navy}" stroke-width="3" stroke-linejoin="round"/>`;
  checks.forEach((c, i) => {
    const cx = X(i), cy = Y(c.price);
    if (c.alert) {
      b += `<circle cx="${cx}" cy="${cy}" r="12" fill="${C.green}"/>`;
      b += `<path d="M${cx - 5} ${cy + 3} h10 l-1.5 -2 v-3.5 a3.5 3.5 0 0 0 -7 0 v3.5 z" fill="#fff"/><circle cx="${cx}" cy="${cy + 5.5}" r="1.4" fill="#fff"/>`;
    } else {
      b += `<circle cx="${cx}" cy="${cy}" r="6" fill="${C.card}" stroke="${c.hit ? C.green : C.navy}" stroke-width="2.5"/>`;
    }
    b += T(cx, c.hit && !c.alert ? cy + 24 : cy - (c.alert ? 20 : 14), rupees(c.price), { size: 12.5, weight: 600, fill: c.alert ? C.green : C.ink, anchor: "middle" });
    b += T(cx, y0 + 24, `Day ${c.day}`, { size: 12.5, fill: C.muted, anchor: "middle" });
    const note = c.alert ? "Alert sent" : c.hit ? "Quiet, still low" : "Quiet";
    b += T(cx, y0 + 44, note, { size: 12, weight: c.alert ? 650 : 400, fill: c.alert ? C.green : C.faint, anchor: "middle" });
  });
  const stats = [
    [String(A.totals.checks), "checks"],
    [String(A.totals.alerts), "alerts, no repeats"],
    ["0", "AI tokens used"],
  ];
  stats.forEach(([v, l], i) => {
    const x = 40 + i * 296;
    b += R(x, 372, 284, 60, { fill: C.navySoft, stroke: null });
    b += T(x + 20, 410, v, { size: 24, weight: 700, fill: i === 2 ? C.green : C.navy });
    b += T(x + 20 + v.length * 15 + 12, 409, l, { size: 14.5, fill: C.muted });
  });
  return svg(960, 456, "A week of price checks, one alert per drop", `${A.totals.checks} checks, ${A.totals.alerts} alerts. The watch alerted on day 4 and day 8 when the price crossed under ${rupees(target)}, and stayed quiet while it remained low.`, b);
}

// 6. What it costs, with the token counts Gemini reported.
function cost() {
  const ai = aiData.results.filter((r) => r.ai);
  const samsungAi = ai.find((r) => r.id === "samsung-a37");
  const monthly = samsungAi.ai.totalTokens * perMonth;
  const max = Math.max(...ai.map((r) => r.ai.totalTokens)) * 1.15;
  let b = T(40, 50, "What each check costs", { size: 24, weight: 700 });
  b += T(40, 78, "Notify Me reads the price label the page publishes. Asking an AI means sending it the page every time.", { size: 15, fill: C.muted });
  b += R(40, 100, 520, 300);
  b += T(60, 130, "AI tokens to read one page once", { size: 15, weight: 650 });
  b += T(60, 150, `Measured: what ${aiData.model} reported for each page`, { size: 12.5, fill: C.faint });
  ai.forEach((r, i) => {
    const y = 176 + i * 46;
    b += T(60, y + 16, r.shop, { size: 13.5 });
    const w = (r.ai.totalTokens / max) * 210;
    b += `<rect x="190" y="${y + 2}" width="${w}" height="22" rx="4" fill="${C.navy}"/>`;
    b += T(190 + w + 8, y + 18, num(r.ai.totalTokens), { size: 13, weight: 600 });
    b += `<rect x="460" y="${y + 2}" width="4" height="22" rx="2" fill="${C.green}"/>`;
    b += T(470, y + 18, r.label.price ? "0" : "n/a", { size: 13, weight: 700, fill: r.label.price ? C.green : C.faint });
  });
  b += T(190, 382, "AI reads the page", { size: 12, fill: C.navy, weight: 600 });
  b += T(452, 382, "Price label", { size: 12, fill: C.green, weight: 600 });
  b += R(580, 100, 340, 300, { fill: C.navySoft, stroke: null });
  b += T(600, 130, "One watch for a month", { size: 15, weight: 650 });
  b += T(600, 150, `Galaxy A37, checked every 30 minutes: ${num(perMonth)} checks`, { size: 12.5, fill: C.muted });
  b += T(600, 196, "Reading the price label", { size: 13.5, weight: 600, fill: C.green });
  b += T(600, 232, "0 tokens", { size: 30, weight: 700, fill: C.green });
  b += T(600, 278, "Asking an AI each time", { size: 13.5, weight: 600, fill: C.navy });
  b += T(600, 314, `${(monthly / 1e6).toFixed(2)} million tokens`, { size: 30, weight: 700, fill: C.navy });
  b += T(600, 340, `${num(samsungAi.ai.totalTokens)} measured tokens × ${num(perMonth)} checks`, { size: 12.5, fill: C.muted });
  b += T(600, 360, "Per watch. Millions of shoppers multiply it.", { size: 12.5, fill: C.muted });
  b += R(40, 418, 880, 58, { fill: C.greenSoft, stroke: null });
  b += T(60, 445, "n/a: Amazon and OnePlus publish no price label, so only an AI (or nothing) can read them.", { size: 14, weight: 650, fill: C.green });
  b += T(60, 465, "That is where an AI fallback earns its cost. Everywhere else, the label is free and was more accurate.", { size: 13, fill: C.ink });
  b += T(40, 500, `Token counts from the Gemini API's usage report, measured ${aiData.measuredAt.slice(0, 10)}.`, { size: 12, fill: C.faint });
  return svg(960, 520, "What each check costs", `Reading the price label costs 0 AI tokens. Asking Gemini to read a page cost ${ai.map((r) => num(r.ai.totalTokens)).join(", ")} tokens. One half-hourly watch on the Galaxy A37 for a month would be ${(monthly / 1e6).toFixed(2)} million tokens.`, b);
}

// How a check works without AI, using the real Galaxy A37 label.
function how() {
  let b = T(40, 50, "How can a check use zero AI?", { size: 24, weight: 700 });
  b += T(40, 78, "Shop pages carry a hidden price label for search engines. The watch reads that label, the way a till reads a barcode.", { size: 15, fill: C.muted });
  // 1. What you see.
  b += R(40, 100, 250, 290);
  b += T(60, 128, "1. What you see", { size: 15, weight: 650 });
  b += R(60, 144, 210, 228, { fill: C.greySoft, stroke: null, r: 14 });
  b += T(78, 176, "Galaxy A37 5G", { size: 16, weight: 700 });
  b += T(78, 196, "8 GB | 128 GB · Awesome Charcoal", { size: 11.5, fill: C.muted });
  b += T(78, 240, "₹48,999", { size: 30, weight: 700 });
  b += T(78, 266, "In stock", { size: 13, weight: 650, fill: C.green });
  b += R(78, 290, 174, 34, { fill: C.navy, stroke: null, r: 8 }) + T(165, 312, "Buy now", { size: 13.5, weight: 650, fill: "#fff", anchor: "middle" });
  b += T(78, 352, "samsung.com/in", { size: 11.5, fill: C.faint });
  // 2. What's hidden.
  b += R(310, 100, 330, 290, { fill: C.ink, stroke: null });
  b += T(330, 128, "2. What is hidden in the same page", { size: 15, weight: 650, fill: "#fff" });
  const code = [
    ['"@type": ', '"Product",', null],
    ['"name": ', '"Galaxy A37 5G 8 GB | 128 GB', null],
    ["", '         Awesome Charcoal",', null],
    ['"offers": {', "", null],
    ['  "price": ', '"48999",', "hi"],
    ['  "priceCurrency": ', '"INR",', null],
    ['  "availability": ', '"InStock"', "hi"],
    ["}", "", null],
  ];
  code.forEach(([k, v, hi], i) => {
    const y = 166 + i * 25;
    if (hi) b += R(322, y - 17, 306, 24, { fill: "#2f5d3f", stroke: null, r: 5 });
    b += `<text x="334" y="${y}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" fill="#9fb3d6">${esc(k)}<tspan fill="${hi ? "#b9f3c9" : "#f0d9a8"}">${esc(v)}</tspan></text>`;
  });
  b += T(330, 374, "schema.org label, copied from the real page", { size: 11.5, fill: "#9fb3d6" });
  // 3. What the watch does.
  b += R(660, 100, 260, 290);
  b += T(680, 128, "3. What the watch does", { size: 15, weight: 650 });
  b += T(680, 162, "Your watch: below ₹45,000", { size: 13.5, fill: C.muted });
  b += R(680, 176, 220, 58, { fill: C.navySoft, stroke: null });
  b += T(790, 212, "48,999 < 45,000 ?", { size: 18, weight: 700, fill: C.navy, anchor: "middle" });
  b += T(680, 262, "No, so it stays quiet.", { size: 14.5, weight: 650 });
  b += T(680, 286, "The day it says yes, the", { size: 13.5, fill: C.muted });
  b += T(680, 304, "phone gets one alert.", { size: 13.5, fill: C.muted });
  b += R(680, 324, 220, 46, { fill: C.greenSoft, stroke: null });
  b += T(790, 353, "AI tokens used: 0", { size: 15, weight: 700, fill: C.green, anchor: "middle" });
  b += `<path d="M292 245 l14 0 m-5 -5 l5 5 l-5 5" stroke="${C.faint}" stroke-width="2" fill="none"/><path d="M642 245 l14 0 m-5 -5 l5 5 l-5 5" stroke="${C.faint}" stroke-width="2" fill="none"/>`;
  b += T(40, 418, "Pages without a label (Amazon, OnePlus in our tests) are where an AI is needed. See the AI test below.", { size: 13.5, fill: C.muted });
  return svg(960, 440, "How can a check use zero AI?", "The Galaxy A37 page shows ₹48,999 in stock. Hidden in the page is a schema.org label with price 48999 and availability InStock. The watch compares 48,999 with 45,000 and stays quiet, using no AI.", b);
}

// When is a browser needed? Plain download against Kitesurf.
function jsPages() {
  const rows = jsPagesData.results;
  let b = T(40, 50, "When do you need a browser at all?", { size: 24, weight: 700 });
  b += T(40, 78, "The same price reader, run on a plain download of the page and on the page after Kitesurf ran its JavaScript.", { size: 15, fill: C.muted });
  b += R(40, 100, 880, 46 + rows.length * 50);
  b += T(60, 130, "Product page", { size: 13, weight: 650, fill: C.muted });
  b += T(400, 130, "Plain download", { size: 13, weight: 650, fill: C.muted });
  b += T(600, 130, "Kitesurf", { size: 13, weight: 650, fill: C.muted });
  b += T(740, 130, "Verdict", { size: 13, weight: 650, fill: C.muted });
  rows.forEach((r, i) => {
    const y = 146 + i * 50;
    b += `<line x1="56" y1="${y}" x2="904" y2="${y}" stroke="${C.line}"/>`;
    b += T(60, y + 22, r.product, { size: 14.5, weight: 600 });
    b += T(60, y + 40, r.shop, { size: 12, fill: C.faint });
    const d = r.download, k = r.browser;
    b += T(400, y + 30, d.readable ? rupees(d.price) : "No price", { size: 15, weight: 650, fill: d.readable ? C.ink : C.red });
    b += T(600, y + 30, k.readable ? rupees(k.price) : "No price", { size: 15, weight: 650, fill: k.readable ? C.ink : C.red });
    const p = r.verdict === "needs-browser" ? pill(740, y + 13, "Needs a browser", "good") : pill(740, y + 13, "Download is enough", "neutral");
    b += p.s;
  });
  const yb = 146 + rows.length * 50 + 24;
  const need = rows.filter((r) => r.verdict === "needs-browser").length;
  b += R(40, yb, 880, 62, { fill: C.navySoft, stroke: null });
  b += T(60, yb + 26, `Xiaomi India sends a product label with no price, then fills it in with JavaScript. ${need} of ${rows.length} pages needed a browser.`, { size: 14, weight: 650, fill: C.navy });
  b += T(60, yb + 46, "Samsung puts the price in the page it sends, so a download works there. Kitesurf covers both kinds, with no AI.", { size: 13, fill: C.ink });
  b += T(40, yb + 88, `Measured ${jsPagesData.measuredAt.slice(0, 10)}. Only a published price label counts; text guesses do not.`, { size: 12, fill: C.faint });
  return svg(960, yb + 108, "When do you need a browser at all?", `${need} of ${rows.length} product pages only had a readable price after Kitesurf ran the page's JavaScript.`, b);
}

// AI fallback, measured.
function aiChart() {
  const rows = aiData.results.filter((r) => r.ai);
  const verdict = {
    "samsung-a37": ["Wrong", "bad", "Took a bank-offer price and said out of stock"],
    "amazon-a37": ["Right", "good", "Found ₹39,990 in the page text"],
    "mi-redmi-17": ["Right", "good", "Found “Current Price ₹25999.00”"],
    "oneplus-15": ["Said not found", "neutral", "The page shows no price, and it did not guess"],
  };
  let b = T(40, 50, "What happens if you ask an AI instead?", { size: 24, weight: 700 });
  b += T(40, 78, `Kitesurf opened each page, then ${aiData.model} read the page outline and answered "what is the price, and is it in stock?"`, { size: 15, fill: C.muted });
  b += R(40, 100, 880, 46 + rows.length * 62);
  b += T(60, 130, "Page", { size: 13, weight: 650, fill: C.muted });
  b += T(250, 130, "Price label (free)", { size: 13, weight: 650, fill: C.muted });
  b += T(440, 130, "AI answer", { size: 13, weight: 650, fill: C.muted });
  b += T(810, 130, "AI tokens", { size: 13, weight: 650, fill: C.muted });
  rows.forEach((r, i) => {
    const y = 146 + i * 62;
    b += `<line x1="56" y1="${y}" x2="904" y2="${y}" stroke="${C.line}"/>`;
    b += T(60, y + 28, r.shop, { size: 14.5, weight: 600 });
    b += T(60, y + 46, r.id.includes("a37") ? "Galaxy A37 8/128" : r.product, { size: 12, fill: C.faint });
    b += T(250, y + 28, r.label.price ? rupees(r.label.price) : "No label", { size: 15, weight: 650, fill: r.label.price ? C.green : C.faint });
    if (r.label.price) b += T(250, y + 46, r.label.inStock ? "in stock" : "out of stock", { size: 12, fill: C.muted });
    const a = r.ai.answer;
    const [v, tone, why] = verdict[r.id] ?? ["", "neutral", ""];
    b += T(440, y + 28, a.found ? `${rupees(a.priceInr)}${a.inStock === false ? ", out of stock" : a.inStock ? ", in stock" : ""}` : "Not found", { size: 15, weight: 650 });
    const p = pill(440 + (a.found ? 200 : 90), y + 11, v, tone);
    b += p.s;
    b += T(440, y + 46, why, { size: 12, fill: C.muted });
    b += T(904, y + 34, num(r.ai.totalTokens), { size: 15, weight: 700, fill: C.navy, anchor: "end" });
  });
  const yb = 146 + rows.length * 62 + 24;
  b += R(40, yb, 880, 62, { fill: C.greenSoft, stroke: null });
  b += T(60, yb + 26, "Use the free label first. Ask an AI only when a page has no label.", { size: 15, weight: 700, fill: C.green });
  b += T(60, yb + 46, "Where the label existed it was right every time. The AI was right twice, wrong once, and honest once.", { size: 13, fill: C.ink });
  b += T(40, yb + 88, `Measured ${aiData.measuredAt.slice(0, 10)}. Amazon's ₹39,990 was checked against the page text ("Without Exchange ₹39,990.00").`, { size: 12, fill: C.faint });
  return svg(960, yb + 108, "What happens if you ask an AI instead?", "Price label against Gemini on four pages. The label was right where it existed. Gemini was wrong on Samsung, right on Amazon and Xiaomi, and said not found on OnePlus.", b);
}

// A day of real watches.
function dayWatch() {
  const ws = dayData.watches;
  const all = ws.flatMap((w) => w.checks);
  const okChecks = all.filter((c) => c.ok);
  const first = new Date(dayData.startedAt);
  const last = new Date(Math.max(...all.map((c) => +new Date(c.at))));
  const hrs = Math.max(0, (last - first) / 36e5);
  const rounds = Math.max(...ws.map((w) => w.checks.length));
  const x0 = 290, x1 = 900;
  const X = (i) => x0 + (rounds <= 1 ? 0 : (i * (x1 - x0)) / (rounds - 1));
  let b = T(40, 50, "A real watch, every 30 minutes", { size: 24, weight: 700 });
  b += T(40, 78, `Three watches on Samsung India, checked by Kitesurf for ${hrs >= 1 ? `${hrs.toFixed(1)} hours` : "under an hour"} (${rounds} round${rounds === 1 ? "" : "s"}). Each dot is one check.`, { size: 15, fill: C.muted });
  ws.forEach((w, wi) => {
    const y = 110 + wi * 96;
    b += R(40, y, 880, 84);
    b += T(60, y + 30, w.name, { size: 14.5, weight: 650 });
    const t = w.totals;
    const priceText = t.prices.length === 1 ? `${rupees(t.prices[0])} every time` : `${t.prices.map(rupees).join(", ")}`;
    const stockText = t.stock.length === 1 ? (t.stock[0] ? "in stock" : "out of stock") : "stock changed";
    b += T(60, y + 52, `${priceText}, ${stockText}`, { size: 13, fill: C.muted });
    b += T(60, y + 70, `${t.alerts} alert${t.alerts === 1 ? "" : "s"}${t.failed ? `, ${t.failed} failed check${t.failed === 1 ? "" : "s"}` : ""}`, { size: 13, weight: 650, fill: t.alerts ? C.green : C.ink });
    b += `<line x1="${x0}" y1="${y + 42}" x2="${x1}" y2="${y + 42}" stroke="${C.line}" stroke-width="2"/>`;
    w.checks.forEach((c, i) => {
      const fill = !c.ok ? C.red : c.alert ? C.green : c.hit ? "#7cc49a" : C.navy;
      b += `<circle cx="${X(i)}" cy="${y + 42}" r="${rounds > 30 ? 4 : 6}" fill="${fill}"/>`;
    });
  });
  const yb = 110 + ws.length * 96 + 8;
  const tok = okChecks.reduce((n, c) => n + (c.outlineTokens ?? 0), 0);
  b += R(40, yb, 880, 56, { fill: C.navySoft, stroke: null });
  b += T(60, yb + 24, `${okChecks.length} checks, ${dayData.alertsReceived.length} alerts, 0 AI tokens.`, { size: 14.5, weight: 650, fill: C.navy });
  b += T(60, yb + 43, `An AI reading these pages each time would have read ~${num(tok)} tokens of outline (estimated).`, { size: 13, fill: C.ink });
  const legend = [[C.navy, "checked, condition not met"], [C.green, "alert sent"], [C.red, "check failed"]];
  let lx = 40;
  for (const [c, l] of legend) {
    b += `<circle cx="${lx + 6}" cy="${yb + 82}" r="5" fill="${c}"/>` + T(lx + 16, yb + 87, l, { size: 12.5, fill: C.muted });
    lx += 26 + l.length * 7;
  }
  b += T(920, yb + 87, `${first.toISOString().slice(0, 16).replace("T", " ")} to ${last.toISOString().slice(11, 16)} UTC`, { size: 12, fill: C.faint, anchor: "end" });
  return svg(960, yb + 106, "A real watch, every 30 minutes", `${okChecks.length} real checks on Samsung India over ${hrs.toFixed(1)} hours, ${dayData.alertsReceived.length} alerts, 0 AI tokens.`, b);
}

// 7. The phone message, from the alert that was actually sent.
function alertCard() {
  const a = week.alertsReceived[0];
  let b = T(40, 50, "What the phone receives", { size: 24, weight: 700 });
  b += T(40, 78, "The exact message from the sample week, captured instead of being pushed to a phone.", { size: 15, fill: C.muted });
  b += R(40, 100, 210, 220, { fill: C.ink, stroke: null, r: 26 });
  b += R(52, 112, 186, 196, { fill: "#2a3347", stroke: null, r: 18 });
  b += T(145, 152, "8:42", { size: 30, weight: 300, fill: "#fff", anchor: "middle" });
  b += R(62, 176, 166, 66, { fill: "#f4f6fb", stroke: null, r: 12 });
  b += T(74, 196, "NOTIFY ME", { size: 9.5, weight: 700, fill: C.navy });
  b += T(74, 214, "Sample jacket", { size: 12, weight: 650 });
  b += T(74, 231, `now ${rupees(a.value)}`, { size: 11.5, fill: C.muted });
  b += R(280, 100, 640, 220);
  b += T(304, 134, "Notify Me", { size: 13, weight: 700, fill: C.navy });
  b += T(304, 166, a.watch, { size: 20, weight: 650 });
  b += T(304, 196, `${a.detail.replace(/₹(\d+)/g, (_, n) => rupees(n))}`, { size: 15, fill: C.ink });
  b += `<line x1="304" y1="220" x2="896" y2="220" stroke="${C.line}"/>`;
  b += T(304, 248, "Sent when the price crossed the line on day 4.", { size: 14, fill: C.muted });
  b += T(304, 272, "Not sent on days 5 and 6, while it stayed low.", { size: 14, fill: C.muted });
  b += T(304, 296, "Tapping it opens the product page.", { size: 14, fill: C.muted });
  return svg(960, 344, "What the phone receives", `Notification: ${a.watch}. ${a.detail}.`, b);
}

// 8. Which homepages opened.
function sites() {
  const tone = { ok: [C.greenSoft, C.green, "Opened"], empty: [C.greySoft, C.grey, "Nearly blank"], blocked: [C.redSoft, C.red, "Refused"], failed: [C.redSoft, C.red, "Failed"], partial: [C.amberSoft, C.amber, "Partial"], "http-error": [C.redSoft, C.red, "Error"] };
  const pretty = { example: "example.com", wikipedia: "Wikipedia", myntra: "Myntra", flipkart: "Flipkart", "amazon-in": "Amazon.in", ajio: "AJIO", nykaa: "Nykaa", "samsung-in": "Samsung India", irctc: "IRCTC", makemytrip: "MakeMyTrip", bookmyshow: "BookMyShow", swiggy: "Swiggy", timesofindia: "Times of India", ndtv: "NDTV", moneycontrol: "Moneycontrol" };
  const rs = compat.results;
  const c = compat.meta.counts;
  let b = T(40, 50, "Can Kitesurf open the sites people use?", { size: 24, weight: 700 });
  b += T(40, 78, `${rs.length} Indian homepages on a phone-sized screen: ${c.ok ?? 0} opened, ${c.empty ?? 0} nearly blank, ${c.blocked ?? 0} refused, ${c.failed ?? 0} failed.`, { size: 15, fill: C.muted });
  rs.forEach((r, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    const x = 40 + col * 178, y = 100 + row * 76;
    const [bg, fg, word] = tone[r.verdict] ?? tone.failed;
    b += R(x, y, 166, 64, { fill: bg, stroke: null });
    b += T(x + 14, y + 27, pretty[r.name] ?? r.name, { size: 14.5, weight: 650 });
    b += T(x + 14, y + 49, word, { size: 13, weight: 600, fill: fg });
  });
  b += T(40, 344, `Measured ${compat.meta.at.slice(0, 10)}. A watch can only run where the browser is let in.`, { size: 12, fill: C.faint });
  return svg(960, 364, "Can Kitesurf open the sites people use?", `${c.ok} of ${rs.length} homepages opened in Kitesurf.`, b);
}

await mkdir("docs", { recursive: true });
const out = {
  "docs/hero.svg": hero(),
  "docs/kitesurf.svg": kitesurf(),
  "docs/real-pages.svg": shopsChart(),
  "docs/s26-trap.svg": trap(),
  "docs/week.svg": weekChart(),
  "docs/cost.svg": cost(),
  "docs/alert.svg": alertCard(),
  "docs/sites.svg": sites(),
  "docs/how-it-works.svg": how(),
  "docs/js-pages.svg": jsPages(),
  "docs/ai-fallback.svg": aiChart(),
  // Only worth a chart once the run has covered more than one round.
  ...(dayData && Math.max(...dayData.watches.map((w) => w.checks.length)) > 1 ? { "docs/day-watch.svg": dayWatch() } : {}),
};
for (const [f, s] of Object.entries(out)) {
  await writeFile(f, s);
  console.log(`wrote ${f}`);
}
