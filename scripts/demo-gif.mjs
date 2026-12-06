// Makes docs/notify-demo.gif: a week of the sample jacket's price, with the watch's decision each day.
// Kitesurf renders both the product page and each storyboard frame; gifenc writes the GIF.
// Usage: DEMO_HOST=host.docker.internal node scripts/demo-gif.mjs
import { writeFile } from "node:fs/promises";
import gifenc from "gifenc";
import { PNG } from "pngjs";
import { connect, openPage, goto, sleep } from "../lib/browser.mjs";
import { readPageFacts } from "../lib/offer.mjs";
import { evaluate, shouldAlert, nextState } from "../lib/watch.mjs";
import { startDemoServer, demoUrl } from "../lib/demo-server.mjs";

const { GIFEncoder, quantize, applyPalette } = gifenc;
const W = 760, H = 500;
const week = [1899, 1899, 1749, 1499, 1399, 1399, 1599, 1449];
const watch = { name: "Sample jacket below ₹1,500", condition: { type: "price-below", value: 1500 } };
const rupees = (n) => "₹" + Number(n).toLocaleString("en-IN");

const live = { p3: { price: week[0] } };
const demo = await startDemoServer(undefined, { live });
const { browser } = await connect();

const shots = [];
let prev = {};
for (let i = 0; i < week.length; i++) {
  live.p3 = { price: week[i] };
  const page = await openPage(browser, { mobile: true });
  await goto(page, demoUrl("product.html?id=p3"));
  await sleep(500);
  const facts = await page.evaluate(readPageFacts, null);
  const result = evaluate(watch, facts, prev);
  const alert = shouldAlert(result, prev);
  const wasLow = !!prev.hit;
  prev = nextState(result, prev);
  const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: 412, height: 480 } });
  shots.push({ day: i + 1, price: facts.price, hit: result.hit, alert, wasLow, img: `data:image/png;base64,${Buffer.from(png).toString("base64")}` });
  await page.close();
  console.log(`day ${i + 1}: read ${rupees(facts.price)} ${alert ? "ALERT" : "quiet"}`);
}

const frameHtml = (s) => {
  const status = s.alert
    ? ["Crossed under ₹1,500", "Alert sent to the phone", "#1b7a3d"]
    : s.hit
      ? ["Still under ₹1,500", "No repeat alert", "#5b6578"]
      : s.wasLow
        ? ["Back above ₹1,500", "Watch resets, stays quiet", "#5b6578"]
        : ["Above ₹1,500", "Stays quiet", "#5b6578"];
  const dots = week
    .map((p, i) => {
      const d = shots[i];
      const bg = i + 1 === s.day ? (d.alert ? "#1b7a3d" : "#1f3b73") : i + 1 < s.day ? (d.alert ? "#bfe3cb" : "#c9d5ec") : "#e2e7f0";
      return `<div style="width:44px;margin-right:6px;text-align:center"><div style="height:10px;border-radius:5px;background:${bg}"></div><div style="font-size:11px;color:#8a93a6;margin-top:4px">Day ${i + 1}</div></div>`;
    })
    .join("");
  const banner = s.alert
    ? `<div style="position:absolute;left:52px;top:44px;width:216px;background:#ffffff;border-radius:12px;padding:10px 12px;box-shadow:0 4px 14px rgba(0,0,0,0.35)">
        <div style="font-size:10px;font-weight:700;color:#1f3b73;letter-spacing:1px">NOTIFY ME</div>
        <div style="font-size:13px;font-weight:700;color:#1b2333;margin-top:2px">Sample jacket below ₹1,500</div>
        <div style="font-size:12px;color:#5b6578">now ${rupees(s.price)}</div></div>`
    : "";
  return `<html><body style="margin:0"><div style="position:relative;width:${W}px;height:${H}px;background:#f5f7fb;font-family:system-ui,-apple-system,sans-serif;overflow:hidden">
  <div style="position:absolute;left:36px;top:30px;width:248px;height:440px;background:#1b2333;border-radius:30px"></div>
  <div style="position:absolute;left:48px;top:42px;width:224px;height:416px;border-radius:20px;overflow:hidden;background:#fff">
    <img src="${s.img}" style="width:224px;height:261px;display:block">
    <div style="padding:10px 12px;font-size:11px;color:#8a93a6">Kitesurf opened this page and read the price label.</div>
  </div>
  ${banner}
  <div style="position:absolute;left:320px;top:38px;width:410px">
    <div style="font-size:14px;color:#5b6578">Watch: tell me if the jacket is ₹1,500 or less</div>
    <div style="font-size:24px;font-weight:700;color:#1b2333;margin-top:6px">Day ${s.day} of a price week</div>
    <div style="display:flex;margin-top:18px">${dots}</div>
    <div style="font-size:13px;color:#5b6578;margin-top:28px">Price Kitesurf read</div>
    <div style="font-size:52px;font-weight:700;color:${s.hit ? "#1b7a3d" : "#1b2333"}">${rupees(s.price)}</div>
    <div style="margin-top:16px;padding:14px 16px;border-radius:12px;background:${s.alert ? "#e5f3ea" : "#ffffff"};border:1px solid ${s.alert ? "#e5f3ea" : "#e2e7f0"}">
      <div style="font-size:18px;font-weight:700;color:${status[2]}">${status[0]}</div>
      <div style="font-size:15px;color:#1b2333;margin-top:4px">${status[1]}</div>
    </div>
    <div style="font-size:13px;color:#8a93a6;margin-top:22px">AI tokens used for this check: 0</div>
  </div></div></body></html>`;
};

const gif = GIFEncoder();
for (const s of shots) {
  // A fresh page per frame: reusing one page left the previous frame's text on screen.
  const page = await openPage(browser);
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await page.setContent(frameHtml(s), { waitUntil: "load" });
  await sleep(300);
  const png = PNG.sync.read(Buffer.from(await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: W, height: H } })));
  const palette = quantize(png.data, 256);
  gif.writeFrame(applyPalette(png.data, palette), png.width, png.height, { palette, delay: s.alert ? 2600 : 1300 });
  if (s.day === 4 || s.day === 6) await writeFile(`/tmp/gif-frame-${s.day}.png`, PNG.sync.write(png));
  await page.close();
}
gif.finish();
await browser.disconnect();
demo.close();
await writeFile("docs/notify-demo.gif", gif.bytes());
console.log("Wrote docs/notify-demo.gif");
