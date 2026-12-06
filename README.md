# Kitesurf agent lab

Weekend experiments on an AI-agent-ready browser, using Cloudflare's open-source
[Kitesurf](https://github.com/cloudflare/kitesurf) engine over the Chrome DevTools Protocol (CDP).

The point of this lab is Notify Me for a phone browser. A cloud Kitesurf check reads the offer and spends no model tokens. The picture from the 6 Dec 2026 run:

<p>
  <img src="report/notify-cost.svg" width="960" alt="Notify Me used 0 model tokens. The Galaxy A37 outline is 2,396 tokens against 8,54,664 tokens of HTML. The first offer is out of stock; the watch uses the lowest in-stock offer at ₹48,999.">
</p>

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="report/notify/kitesurf-demo-jacket.jpg" width="260" alt="Monsoon Rain Jacket at ₹1,399 with a Notify me below ₹1,500 button">
      <br>Demo jacket. ₹1,399 from JSON-LD. The below-₹1,500 watch hit. 0 model tokens.
    </td>
    <td width="33%" valign="top">
      <img src="report/notify/kitesurf-galaxy-a37.jpg" width="260" alt="Galaxy A37 5G buy page in a phone-sized Kitesurf viewport, starting at ₹45,999">
      <br>Galaxy A37 buy page in Kitesurf. Four schema.org offers. The first is out of stock. The watch keeps ₹48,999, in stock.
    </td>
    <td width="34%" valign="top">
      <img src="report/webmcp-shop.png" width="260" alt="Demo Threads shop after an agent added Cushioned Walking Shoes, cart count 1">
      <br>WebMCP shopper. It called tools instead of reading HTML. Cart total ₹1,799.
    </td>
  </tr>
</table>

The same mobile browser on real homepages. Myntra rendered. Flipkart came back almost empty. Ajio refused the session.

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="report/shots/myntra-m.jpg" width="220" alt="Myntra mobile homepage rendered in Kitesurf">
      <br>Myntra, loaded. 169 controls.
    </td>
    <td width="33%" valign="top">
      <img src="report/shots/flipkart-m.jpg" width="220" alt="Flipkart mobile page with almost no visible content">
      <br>Flipkart, HTTP 200, 125 characters of text.
    </td>
    <td width="34%" valign="top">
      <img src="report/shots/ajio-m.jpg" width="220" alt="Ajio access denied page">
      <br>Ajio, HTTP 403.
    </td>
  </tr>
</table>

Full counts, the Chrome comparison, and the offer rule are in [RESULTS.md](RESULTS.md).

| # | Experiment | Question it answers |
|---|------------|---------------------|
| 1 | `01-compat-scan.mjs` | How much of the real Indian web (Myntra, Flipkart, IRCTC…) does Kitesurf load? |
| 2 | `02-notify-me.mjs` | Can a cloud browser run Notify Me watches (price drop, back in stock) and push to a phone? |
| 3 | `03-agent-snapshot.mjs` | What should an agent "see"? Accessibility outline vs HTML, with token cost |
| 4 | `04-webmcp.mjs` | What if sites declared tools (WebMCP) so agents call them instead of scraping? |
| 5 | `05-ask-page.mjs` | A minimal Gemini browsing agent that reads the outline and clicks/types |
| 6 | `06-notify-cost.mjs` | What a price check costs: a JSON-LD watch versus sending HTML, text, or the outline. Run again with `CDP_WS` to compare Chrome |

## Setup (10 minutes)

Needs Node.js 20+ and Docker.

```bash
# 1. Start Kitesurf (no Cloudflare account needed)
docker run --rm -p 127.0.0.1:8787:8787 --add-host=host.docker.internal:host-gateway ghcr.io/cloudflare/kitesurf

# 2. In this folder
npm install
export DEMO_HOST=host.docker.internal   # lets Kitesurf in Docker reach the demo store on your machine
```

Check http://127.0.0.1:8787/health. Opening http://127.0.0.1:8787/ in Chrome gives a DevTools view
of what Kitesurf renders, which is handy for debugging any experiment.

Do not open untrusted sites with a local Kitesurf: local workerd is not a hardened sandbox.

## Run

```bash
node 01-compat-scan.mjs --mobile                 # all sites in sites.json → report/compat.html
node 01-compat-scan.mjs --only=myntra,flipkart

node 02-notify-me.mjs --once                     # one check of watches.json
NTFY_TOPIC=my-secret-topic node 02-notify-me.mjs --interval=30   # keep watching, push to phone

node 03-agent-snapshot.mjs                       # demo store
node 03-agent-snapshot.mjs https://www.myntra.com/ --mobile

node 04-webmcp.mjs                               # scripted: search, add to cart, set alert
GEMINI_API_KEY=... node 04-webmcp.mjs --ask="find running shoes under 3000 and add the cheapest to cart"

GEMINI_API_KEY=... node 05-ask-page.mjs                          # demo store, read-only
GEMINI_API_KEY=... node 05-ask-page.mjs https://en.wikipedia.org/wiki/Noida "What is the population?"
GEMINI_API_KEY=... node 05-ask-page.mjs <url> "<task>" --act --steps=6   # may click and type

node 06-notify-cost.mjs                                # Kitesurf: jacket, Galaxy A37, demo shop
# then the same pages on Chrome, merged into report/notify-cost.json
CDP_WS=ws://127.0.0.1:9222/devtools/browser/<id> DEMO_HOST=127.0.0.1 node 06-notify-cost.mjs --merge
```

Outputs land in `report/` (screenshots, outlines, compatibility report) and `.state/` (watch state).

### Phone alerts for Notify Me

Install the ntfy app (Android/iOS), subscribe to a hard-to-guess topic name, and run the watcher
with `NTFY_TOPIC` set to that name. `WEBHOOK_URL` posts the same alert as JSON instead.

Watch conditions in `watches.json`: `price-below` (value), `in-stock`, `text-appears` (text),
`text-disappears` (text), `changed`. Price and stock come from the page's schema.org JSON-LD
first, then meta tags, then the first ₹ amount on the page. To watch a Myntra product, paste its
URL into the disabled entry and set `"enabled": true`.

The demo product page has test knobs: `product.html?id=p3&price=1399&stock=0`.

## Compare with Chrome

Every script also runs against Chrome, so you can tell Kitesurf gaps from site problems:

```bash
google-chrome --headless=new --remote-debugging-port=9222 &
export CDP_WS=$(curl -s http://127.0.0.1:9222/json/version | node -pe 'JSON.parse(require("fs").readFileSync(0)).webSocketDebuggerUrl')
node 01-compat-scan.mjs --mobile
unset CDP_WS
```

On Chrome, experiment 4 calls the demo store's tools directly because Chrome exposes no WebMCP
protocol domain; on Kitesurf it uses the `WebMCP.*` domain (`enable`, `toolsAdded`, `invokeTool`,
`toolResponded`).

## Environment variables

| Variable | Default | Use |
|----------|---------|-----|
| `KITESURF_WS` | `ws://127.0.0.1:8787/devtools/browser` | Kitesurf endpoint |
| `CDP_WS` | — | Any other CDP endpoint (overrides `KITESURF_WS`) |
| `DEMO_HOST` / `DEMO_PORT` | `127.0.0.1` / `8790` | How the browser reaches the demo store |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | — / `gemini-2.5-flash` | Experiments 4 (`--ask`) and 5 |
| `NTFY_TOPIC` / `NTFY_SERVER` / `WEBHOOK_URL` | — | Notify Me alerts |

## Layout

```
lib/browser.mjs      connect, viewports, navigation helpers
lib/offer.mjs        which schema.org offer a Notify Me watch should trust
lib/snapshot.mjs     accessibility tree → numbered outline; click/type by ref with real input events
lib/llm.mjs          Gemini REST client (JSON replies)
lib/demo-server.mjs  serves demo/ ; `npm run demo` to browse it yourself
demo/                fictional "Demo Threads" store with WebMCP tools, and a product page
sites.json           sites for experiment 1
watches.json         watches for experiment 2
```
