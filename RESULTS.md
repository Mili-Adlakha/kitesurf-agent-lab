# Notify Me, measured

The plain-language story is in [README.md](README.md). This page is the measurement log behind it.

Measured 6 Dec 2026 on a MacBook, with Kitesurf running locally in its Docker image. Phone-sized viewport (412×915), one visit per page, HTTP cache off. Token counts are estimates: characters divided by 4.

A note on the engine string. Kitesurf answers the DevTools `Browser.getVersion` call with `Chrome/145.0.0.0`, so the JSON files record that string. It is a compatibility label. There is no Chrome inside Kitesurf. The engine is Blitz, Stylo, Boa, Parley and Vello on Cloudflare Workers. Locally, the Docker image runs page JavaScript with V8 (`KITESURF_NATIVE_EVAL=1`). The comparison browser in experiment 4 is real headless Chrome 158.

## 1. Ten real product pages (`07-shop-prices.mjs`)

Each page was opened once. The watcher was told which model to look for, for example `Galaxy A37 5G 8 GB | 128 GB`. Raw data: [`report/shop-prices.json`](report/shop-prices.json). Screenshots: [`report/shops/`](report/shops).

| Page | Result | Price read | Stock | Outline tokens |
|---|---|---:|---|---:|
| Samsung.com, Galaxy A37 8/128 | Price, no AI | ₹48,999 | In stock (Lavender sold out) | 2,396 |
| Flipkart, Galaxy A37 8/128 | Wrong model | – | – | 32 |
| Amazon.in, Galaxy A37 8/128 | Guess only | ₹500 (wrong) | – | 4,015 |
| Croma, Galaxy A37 8/128 | Refused, HTTP 403 | – | – | – |
| Reliance Digital, Galaxy A37 8/128 | Refused, HTTP 403 | – | – | – |
| Samsung.com, Galaxy A57 8/256 | Price, no AI | ₹64,999 | In stock | 2,138 |
| Samsung.com, Galaxy S26 256 GB | Price, no AI | ₹97,999 | In stock | 2,853 |
| Samsung.com, Galaxy S26 Ultra 256 GB | Price, no AI | ₹1,46,999 | In stock | 2,894 |
| Samsung.com, Galaxy Z Flip8 512 GB | Price, no AI | ₹1,44,999 | In stock | 3,341 |
| Samsung.com, Galaxy Buds4 Pro White | Price, no AI | ₹22,999 | Out of stock | 2,633 |

What the rows mean:

- **Price, no AI.** The page publishes a schema.org offer for the exact model. All six Samsung.com pages did.
- **Wrong model.** Flipkart's page data describes the 256 GB A37 at ₹53,999, not the 128 GB the link was for, and the visible page came back nearly blank. A watcher without the model check would have reported ₹53,999.
- **Guess only.** Amazon published no offer data. The last-resort text fallback picked up "₹500", which is not the phone's price. A guess should never trigger an alert.
- **Refused.** Croma and Reliance Digital answered HTTP 403 before any content.

### The S26 page lists three phones

The Galaxy S26 buy page publishes 15 offers: 11 for the S26, 1 for the S26+ and 3 for the S26 FE. The cheapest in-stock offer on the page is the S26 FE at ₹79,999. The S26 256 GB the shopper picked is ₹97,999. That is an ₹18,000 error for any watcher that takes the page's lowest price, which is why `lib/offer.mjs` now takes a `match` (a model name or SKU prefix) and only considers offers for that model.

## 2. A week of checks (`08-watch-week.mjs`)

Raw data: [`report/watch-week.json`](report/watch-week.json).

**Part A, sample jacket.** The script set the price before each check: ₹1,899, ₹1,899, ₹1,749, ₹1,499, ₹1,399, ₹1,399, ₹1,599, ₹1,449. The watch was "₹1,500 or less".

| Day | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Price | ₹1,899 | ₹1,899 | ₹1,749 | ₹1,499 | ₹1,399 | ₹1,399 | ₹1,599 | ₹1,449 |
| Alert | – | – | – | **Sent** | quiet | quiet | reset | **Sent** |

8 checks, 2 alerts, no repeats, 0 AI tokens. The alerts went to a local webhook so their exact content could be saved: title `Sample jacket below ₹1,500`, body `price ₹1499 (target ₹1500, via json-ld)`.

**Part B, real Samsung.com watches.** Two watches, five rounds each, 20 seconds apart:

- Galaxy A37 8/128 under ₹45,000. Price stayed ₹48,999, so no alert.
- Galaxy Buds4 Pro White back in stock. Still out of stock, so no alert.

10 checks, 0 alerts, 0 AI tokens. Most page loads took 5 to 6 seconds; one took 11. Having an AI read the page outline on each check would have cost about 25,147 tokens to learn that nothing had changed.

## 3. Cost of one watch

Notify Me reads the offer the page publishes, so a check uses no AI. For comparison, reading the Galaxy A37 page outline once is ~2,396 tokens. Checked every 30 minutes for 30 days (1,440 checks), that is ~3.45 million tokens for one watch. This is calculated from the measured outline, not from a month-long run.

## 4. Kitesurf against headless Chrome, one page (`06-notify-cost.mjs`)

Raw data: [`report/notify-cost.json`](report/notify-cost.json).

| Galaxy A37 page | Kitesurf (local Docker) | Headless Chrome 158 |
|---|---:|---:|
| Load | 5.2 s | 1.8 s |
| Full HTML | 8,54,664 tokens | 8,81,119 tokens |
| Visible text | 3,071 tokens | 3,992 tokens |
| Accessibility outline | 2,396 tokens, 103 controls | 3,160 tokens, 117 controls |
| Price read | ₹48,999, in stock | ₹48,999, in stock |

On a laptop, Chrome loaded this page faster. That is one sample with different engine versions, not a benchmark. Kitesurf's case is elsewhere: no browser process to manage, one isolated worker per page, and it runs on Cloudflare Workers next to many other checks.

![Galaxy A37 buy page as Kitesurf rendered it](report/notify/kitesurf-galaxy-a37.jpg)

## 5. Earlier experiments

- **Homepages (`01-compat-scan.mjs`).** 15 Indian homepages on a phone-sized screen: 8 opened (including Samsung India, Myntra, Amazon.in, Swiggy), 2 nearly blank (Flipkart, Times of India), 4 refused (AJIO, Nykaa, IRCTC, NDTV), 1 failed (MakeMyTrip). See [`report/compat.html`](report/compat.html).
- **Page outline (`03-agent-snapshot.mjs`).** On the sample shop, the outline was 372 tokens against 2,578 for the HTML, with 26 clickable references.
- **WebMCP (`04-webmcp.mjs`).** The sample shop exposes tools through Kitesurf's WebMCP domain. A script added Cushioned Walking Shoes to the cart and stopped at ₹1,799 without reading the page.
- **Asking a page a question (`05-ask-page.mjs`).** Gemini answered "which in-stock footwear is cheapest?" from the outline in one step, 898 tokens.
