// Connects to Kitesurf (default) or any CDP endpoint, e.g. a local Chrome for comparison.
import puppeteer from "puppeteer-core";

export const KITESURF_WS = process.env.KITESURF_WS ?? "ws://127.0.0.1:8787/devtools/browser";

// Mobile profile close to a typical Galaxy phone viewport.
export const MOBILE = { width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
export const DESKTOP = { width: 1280, height: 800, deviceScaleFactor: 1 };

export function args(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (m) out[m[1]] = m[2] ?? true;
    else out._.push(a);
  }
  return out;
}

export async function connect() {
  const endpoint = process.env.CDP_WS ?? KITESURF_WS;
  try {
    const browser = await puppeteer.connect({
      browserWSEndpoint: endpoint,
      protocolTimeout: 120_000,
      defaultViewport: null,
    });
    // Kitesurf answers the CDP version call with a Chrome-compatible string; /json/version
    // has its own name (e.g. "Kitesurf/0.0.1").
    const http = endpoint.replace(/^ws(s?):\/\/([^/]+).*$/, "http$1://$2/json/version");
    const version =
      (await fetch(http).then((r) => r.json()).then((j) => j.Browser).catch(() => null)) ??
      (await browser.version().catch(() => "unknown"));
    return { browser, endpoint, version };
  } catch (err) {
    console.error(`Could not connect to ${endpoint}: ${err.message}`);
    console.error("Start Kitesurf first:  docker run --rm -p 127.0.0.1:8787:8787 ghcr.io/cloudflare/kitesurf");
    process.exit(1);
  }
}

export async function openPage(browser, { mobile = false, userAgent } = {}) {
  const page = await browser.newPage();
  await page.setViewport(mobile ? MOBILE : DESKTOP);
  if (userAgent) await page.setUserAgent(userAgent);
  return page;
}

// One raw CDP session per page, reused for AX tree, input and WebMCP calls.
const sessions = new WeakMap();
export async function cdpOf(page) {
  let s = sessions.get(page);
  if (!s) {
    s = await page.createCDPSession();
    sessions.set(page, s);
  }
  return s;
}

// Navigate with a load timeout, falling back to whatever has rendered so far.
export async function goto(page, url, timeout = 45_000) {
  const t0 = Date.now();
  let response = null;
  let warning;
  try {
    response = await page.goto(url, { waitUntil: "load", timeout });
  } catch (err) {
    warning = err.message.split("\n")[0];
  }
  return { ms: Date.now() - t0, status: response?.status() ?? null, warning };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const BLOCK_PATTERNS =
  /access denied|captcha|are you a robot|verify you are human|unusual traffic|request blocked|bot detection|pardon our interruption/i;
