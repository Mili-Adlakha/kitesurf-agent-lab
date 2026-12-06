# Notify Me, powered by Kitesurf

**A price-drop and back-in-stock alert that keeps working after you close the page, tested on real product pages from Samsung, Xiaomi, Amazon, Flipkart and others.**

![A week of the sample jacket's price, opened by Kitesurf each day. The watch alerts on day 4 at ₹1,499 and day 8 at ₹1,449, and stays quiet otherwise.](docs/notify-demo.gif)

<sub>Every frame above was rendered by Kitesurf: the product page, and the storyboard around it.</sub>

![Notify Me in three steps: you tap Notify me, Kitesurf checks the shop in the cloud, your phone buzzes once.](docs/hero.svg)

**Contents:** [In one minute](#in-one-minute) · [For Samsung Internet](#what-this-means-for-a-browser-like-samsung-internet) · [What Kitesurf is](#what-kitesurf-is) · [How it uses zero AI](#how-can-a-check-use-zero-ai) · [When a browser is needed](#when-do-you-need-a-browser) · [Real pages](#experiment-real-product-pages) · [AI instead?](#experiment-what-if-you-ask-an-ai) · [Cost](#what-a-check-costs) · [Watching for real](#experiment-watching-for-real) · [What we learned](#what-we-learned) · [FAQ](#faq) · [Try it](#try-it-yourself)

## In one minute

- **Kitesurf** is a new, experimental web browser from Cloudflare that runs in the cloud instead of on your phone. Programs can use it to open web pages the way a person would.
- **Notify Me** is the button on shopping sites that says *"tell me when this gets cheaper"* or *"tell me when it's back in stock"*. For it to work, something has to keep checking the page after you leave. We built that checker on Kitesurf.
- **How it can be free:** most big shops hide a machine-readable price label inside each product page. The checker reads that label and compares two numbers. No AI is involved, so a check costs **0 AI tokens**.
- **What we tested, for real:** 14 product pages across 7 shops, a week of price changes, an AI comparison using real Gemini token counts, and repeated real watches on Samsung.com.
- **The honest results:**
  - The price label was right every time it existed.
  - Some shops block automated browsers.
  - Some pages only show the price after their JavaScript runs, and that is where Kitesurf is needed.
  - Asking an AI costs 2,000 to 6,600 tokens a check and got one of four answers wrong.

> ### What this means for a browser like Samsung Internet
> - **Alerts that don't need the tab open.** The shopper taps once; checking happens in the cloud, and the phone only wakes up for a real change.
> - **Nearly free at scale.** Reading a page's price label costs no AI. Asking an AI to read the page instead would be about 5.3 million tokens per watch per month.
> - **Start where the data is clean.** Samsung.com and Xiaomi India published accurate labels on every page we tried (OnePlus did not). Marketplaces were harder: some blocked us, and some gave wrong-model data.
> - **Keep AI as a fallback**, for the few pages that have no label.

## What Kitesurf is

![Your code talks to Kitesurf over the Chrome DevTools Protocol. Kitesurf reads HTML, applies CSS, runs JavaScript and paints pages on Cloudflare Workers, without Chrome.](docs/kitesurf.svg)

A normal browser like Chrome or Samsung Internet is a big program on your device. When companies want a computer to open web pages automatically (to test a site, take a screenshot, or check a price), they usually run copies of Chrome on servers. Each copy is heavy: it needs a machine or container, memory, updates, and someone to keep it running.

[Kitesurf](https://github.com/cloudflare/kitesurf) is a browser engine Cloudflare built to run directly on its network (Cloudflare Workers), with **no Chrome inside**. It reads the page, applies the styling, runs the page's JavaScript and draws it, using open-source parts from the Rust and Servo world. Existing tools that control Chrome (Puppeteer, Playwright, AI agents) can control Kitesurf the same way, because it speaks the same control language, the Chrome DevTools Protocol.

| | Running Chrome on servers | Kitesurf |
|---|---|---|
| What runs | A full Chrome per job, on a machine or container | A small engine on Cloudflare's network |
| Starting up | Seconds, plus machines kept warm | Under a second for the local Docker image |
| Isolation | You set it up | Every page gets its own isolated worker |
| Existing tools | Puppeteer, Playwright | The same tools, unchanged |
| Looking after it | Updates, crashes, scaling | Runs on Cloudflare's platform |

Kitesurf is open source (Apache-2.0) and **experimental**. Cloudflare's docs say it has no built-in login protection and the local version is not a hardened sandbox. It is also **not faster than Chrome on a laptop**: in our one side-by-side test, Chrome loaded the Galaxy A37 page in 1.8 s and Kitesurf in 5.2 s. Its advantages are the ones in the table above, not raw speed.

## How can a check use zero AI?

![The Galaxy A37 page shows ₹48,999 in stock. Hidden in the same page is a label with price 48999 and availability InStock. The watch compares 48,999 with 45,000 and stays quiet, using no AI.](docs/how-it-works.svg)

Besides what you see, most big shop pages carry a small label written for computers. Search engines use it to show prices in shopping results. It follows a public standard, [schema.org](https://schema.org/Offer), so the field names are always the same: `price`, `priceCurrency`, `availability`. The label above is copied from Samsung's real Galaxy A37 page.

So each check is ordinary code, not AI:

1. Kitesurf opens the page.
2. The code finds the label for the exact model you chose.
3. It reads the price and stock.
4. It compares them with your condition: *is 48,999 below 45,000?*
5. When the answer flips from no to yes, it sends one alert.

AI is useful when a computer has to *understand* messy content. A labelled price has nothing to understand; it's like reading a barcode instead of asking someone to describe the shelf. When a page has **no** label, the checker refuses to guess, and that is the job for an AI fallback ([tested below](#experiment-what-if-you-ask-an-ai)).

## When do you need a browser?

If the label is in the page the shop sends, a plain download (no browser at all) could read it. So we tested that directly: the same price reader, run on a plain download of each page and on the page after Kitesurf ran its JavaScript.

![Xiaomi India: plain download finds no price, Kitesurf finds ₹25,999, ₹10,999 and ₹28,999. Samsung.com: both find ₹48,999 and ₹97,999.](docs/js-pages.svg)

**Xiaomi India sends a product label with no price in it, then fills the price in with JavaScript.** A plain download sees nothing; Kitesurf runs the page and reads ₹25,999 from the finished label, still with no AI. Samsung.com puts the price straight into the page, so a download works there too.

That is Kitesurf's real job in Notify Me: one checker that works on both kinds of page, plus screenshots and pages that AI agents need to operate.

<table>
<tr>
<td align="center"><img src="report/js-pages/mi-redmi-17.jpg" width="220" alt="Xiaomi Redmi 17 5G buy page rendered by Kitesurf, price ₹25,999 at the bottom"><br><sub>Redmi 17 5G: the ₹25,999 only exists after JavaScript runs</sub></td>
<td align="center"><img src="report/js-pages/mi-redmi-a4.jpg" width="220" alt="Xiaomi Redmi A4 5G page rendered by Kitesurf, with Xiaomi's own Notify Me button"><br><sub>Redmi A4: out of stock, and Xiaomi's own page shows a <b>Notify Me</b> button</sub></td>
<td align="center"><img src="report/shops/samsung-a37.jpg" width="220" alt="Samsung Galaxy A37 buy page rendered by Kitesurf"><br><sub>Galaxy A37: price is in the page Samsung sends</sub></td>
</tr>
</table>

## Experiment: real product pages

We opened 10 real product pages once each, at phone size, on 6 December 2026. Five were the **same phone** (Galaxy A37 5G, 8 GB / 128 GB) at five Indian shops; five were Samsung India buy pages.

![Results for 10 real product pages. Samsung.com: price with no AI on all six pages. Flipkart: wrong model. Amazon: only a wrong text guess. Croma and Reliance Digital: refused the visit.](docs/real-pages.svg)

- **Samsung.com was 6 for 6**: a clean price and stock status for every model and colour.
- **Flipkart's** link was for the 128 GB phone, but its label described the 256 GB version at ₹53,999, and the page came back nearly blank.
- **Amazon** has no label. The only rupee figure the text fallback found was "₹500", which is why text guesses never trigger alerts.
- **Croma** and **Reliance Digital** refused the visit (HTTP 403).

### The S26 trap

![The Galaxy S26 page lists 15 prices across three phones. The cheapest is the S26 FE at ₹79,999. The S26 256 GB the shopper picked is ₹97,999.](docs/s26-trap.svg)

Samsung's Galaxy S26 page sells three phones on one page. Taking "the cheapest price on the page" gives **₹79,999**, but that's the S26 FE. The S26 the shopper tapped is **₹97,999**. A watch set to "below ₹90,000" would fire for the wrong phone. Our first version made exactly this mistake. Now every watch stores the exact model and ignores the rest.

## Experiment: what if you ask an AI?

To see what the AI route really costs, Kitesurf opened four pages and Google's Gemini (`gemini-2.5-flash`) read each page's outline and answered *"what is the price of this product, and is it in stock?"* The token counts are the ones Gemini's API reported, not estimates.

![Price label against Gemini on four pages. Samsung: label ₹48,999 in stock, AI said ₹45,999 out of stock (wrong), 3,688 tokens. Amazon: no label, AI ₹39,990 in stock (right), 6,573 tokens. Xiaomi: both ₹25,999, 2,122 tokens. OnePlus: no label, AI said not found, 4,732 tokens.](docs/ai-fallback.svg)

- On **Samsung**, the AI picked up a "starting at ₹45,999 with bank discount" banner and said the phone was out of stock. Both were wrong; the label was right.
- On **Amazon**, where there's no label, the AI found the right price (₹39,990, checked against the page text). Here AI is genuinely useful.
- On **OnePlus**, the page shows no price at all, and the AI correctly said so instead of guessing.

So the sensible design is **label first, AI only as a fallback**: free and accurate where a label exists, and an AI call only for the pages that need one.

## What a check costs

![Measured Gemini tokens per page: Samsung 3,688, Amazon 6,573, Xiaomi 2,122, OnePlus 4,732. The price label: 0. One watch every 30 minutes for a month: 0 tokens with the label, 5.31 million if an AI read the Galaxy A37 page each time.](docs/cost.svg)

AI services bill by the **token**, roughly four characters of text. Reading the label costs nothing; asking Gemini to read the Galaxy A37 page cost 3,688 tokens. Checked every 30 minutes for a month, that's about **5.3 million tokens for one shopper watching one phone**. Millions of shoppers make the AI-only approach unaffordable, while the label approach stays at zero.

## Experiment: watching for real

**A sample week.** Real prices rarely move during a test, so we used a sample product page we control and changed its price before each check. The watch fired exactly twice, once per drop below ₹1,500, and never repeated itself while the price stayed low. That's the animation at the top of this page.

![A week of price checks: 1,899, 1,899, 1,749, 1,499 (alert), 1,399, 1,399, 1,599, 1,449 (alert).](docs/week.svg)

<details>
<summary><b>What the phone receives, and the sample page explained</b></summary>

![The notification: Sample jacket below ₹1,500, price ₹1,499.](docs/alert.svg)

<table>
<tr>
<td width="250"><img src="report/notify/kitesurf-demo-jacket.jpg" width="240" alt="Sample shop page: Monsoon Rain Jacket at ₹1,399 with a Notify me below ₹1,500 button"></td>
<td>

The sample page is labelled as a sample so nobody mistakes it for a shop.

- **₹1,399** is the price the watch reads (₹2,999 is the crossed-out original).
- **Notify me below ₹1,500** is the button a shopper taps.
- The **green note** explains that the price is already under the line, so a new watch alerts on its first check.
- The three boxes are the whole idea: the price, the alert line, and **0 AI tokens**.

</td>
</tr>
</table>
</details>

**Real watches on Samsung.com.** We ran two real watches, *Galaxy A37 8/128 under ₹45,000* and *Galaxy Buds4 Pro (White) back in stock*, for 10 checks. The A37 stayed at ₹48,999 and the Buds stayed sold out, so both correctly stayed silent: 0 false alarms and 0 AI tokens. A third watch, *Galaxy S26 256 GB under ₹90,000*, read ₹97,999 and also stayed quiet.

We also started a 24-hour run with checks every 30 minutes, but stopped it after the first round, so it adds no evidence about long-term behaviour yet. The script is included ([`09-real-watch.mjs`](09-real-watch.mjs), `npm run day`) for anyone who wants to run the full day.

## Where it does not work yet

<details>
<summary><b>15 popular Indian homepages in Kitesurf: 8 opened, 2 nearly blank, 4 refused, 1 failed</b></summary>

![15 Indian homepages: 8 opened, 2 nearly blank, 4 refused, 1 failed.](docs/sites.svg)

A watch can only run where the browser is allowed in and the page states a price. Today that rules out sites that block automated visitors (AJIO, Nykaa, IRCTC, NDTV, Croma, Reliance Digital) and pages that render almost nothing in Kitesurf yet (Flipkart).
</details>

## What we learned

1. **Read the label the shop publishes.** Where a label existed, it was right every time, and it costs no AI.
2. **Always pin the exact model.** "Cheapest price on the page" was ₹18,000 off on the Galaxy S26 page.
3. **Never alert on a guess.** A rupee figure scraped from text ("₹500" on Amazon) is not a price.
4. **Alert once per crossing.** Repeating alerts while the price stays low teaches people to ignore them.
5. **Some pages need a real browser.** Xiaomi India only fills in its price with JavaScript; a plain download misses it.
6. **AI is a fallback, not the engine.** It cost 2,122 to 6,573 tokens per check and was wrong on one of four pages.
7. **Many shops block automated browsers.** Brand stores cooperated best. For a browser maker, that's the place to start.

## FAQ

<details>
<summary><b>Is Kitesurf just Chrome?</b></summary>

No. It identifies itself as `Kitesurf/0.0.1`. For compatibility it reports a Chrome-like version string to tools, but there is no Chrome inside: it's built from Blitz, Stylo, Boa, Parley and Vello, and runs on Cloudflare Workers. Locally, the Docker image runs page JavaScript with V8 for speed.
</details>

<details>
<summary><b>If there's no AI, how does it know the price?</b></summary>

The page carries a schema.org label with `price` and `availability` fields. The checker reads those fields and does a plain number comparison. See [How can a check use zero AI?](#how-can-a-check-use-zero-ai)
</details>

<details>
<summary><b>Why use a browser if a download can read Samsung's price?</b></summary>

Because not every shop is like Samsung. Xiaomi India's price only appears after JavaScript runs, and a download misses it. A browser handles both kinds of page with one checker, and can also take screenshots for the alert.
</details>

<details>
<summary><b>Why did Flipkart, Croma and others fail?</b></summary>

Croma, Reliance Digital, AJIO, Nykaa, IRCTC and NDTV refused automated visits (HTTP 403). Flipkart rendered almost nothing in Kitesurf and its label described a different model. These are site policies and engine maturity, not something the checker can fix.
</details>

<details>
<summary><b>Are these numbers real?</b></summary>

Yes. Every number comes from the JSON files in [`report/`](report), written by the scripts in this repo. We re-ran the product-page experiment and got identical prices, and cross-checked Samsung's prices with a plain download. AI token counts are Gemini's own usage reports. Prices are what the shops published on 6 December 2026 and will change.
</details>

<details>
<summary><b>Is it safe to run?</b></summary>

Only point a local Kitesurf at sites you trust. Its docs say the local version is not a hardened sandbox and has no login protection, so don't expose its port to a network.
</details>

## Try it yourself

You need [Node.js](https://nodejs.org) 20 or newer and [Docker](https://www.docker.com/products/docker-desktop/).

```bash
# 1. Start Kitesurf on your machine
docker run --rm -p 127.0.0.1:8787:8787 --add-host=host.docker.internal:host-gateway ghcr.io/cloudflare/kitesurf

# 2. In another terminal, in this folder
npm install
export DEMO_HOST=host.docker.internal

npm run prices                        # 10 real product pages
npm run js                            # plain download vs Kitesurf
GEMINI_API_KEY=... npm run ai         # label vs AI, with real token counts
npm run week                          # the sample week, plus real Samsung watches
npm run day -- --hours=24             # half-hourly real watches (leave it running)
npm run watch -- --once               # check the watches in watches.json once
npm run charts && npm run gif         # redraw docs/ from your own results
```

To get alerts on your phone, install the [ntfy app](https://ntfy.sh), subscribe to a hard-to-guess topic name, and run `NTFY_TOPIC=your-topic npm run watch` (it checks every 30 minutes). To watch a real product, copy a Samsung example in [`watches.json`](watches.json), set `"enabled": true`, and set your model and price.

<details>
<summary><b>What's in this repo</b></summary>

| File | What it does |
|---|---|
| [`02-notify-me.mjs`](02-notify-me.mjs) | The Notify Me watcher: checks each watch, alerts once, remembers state |
| [`lib/offer.mjs`](lib/offer.mjs) | Reads price and stock from the page's label, for the exact model |
| [`lib/watch.mjs`](lib/watch.mjs) | Decides when to alert, and sends the alert (ntfy or webhook) |
| [`07-shop-prices.mjs`](07-shop-prices.mjs) | 10 real product pages |
| [`08-watch-week.mjs`](08-watch-week.mjs) | The sample week and short real watches |
| [`09-real-watch.mjs`](09-real-watch.mjs) | Half-hourly real watches over a day |
| [`10-js-pages.mjs`](10-js-pages.mjs) | Plain download vs Kitesurf on the same pages |
| [`11-ai-fallback.mjs`](11-ai-fallback.mjs) | Label vs Gemini, with Gemini's reported token counts |
| [`06-notify-cost.mjs`](06-notify-cost.mjs) | One page in Kitesurf vs Chrome: load time and page sizes |
| [`demo/product.html`](demo/product.html) | The sample jacket page |
| [`scripts/charts.mjs`](scripts/charts.mjs), [`scripts/demo-gif.mjs`](scripts/demo-gif.mjs) | Draw every image in `docs/` from the measured results |
| [`report/`](report) | Raw results (JSON) and screenshots |
| `01`, `03`, `04`, `05` | Earlier experiments: homepages, page outlines, WebMCP shopping, asking Gemini about a page |

Detailed tables are in [RESULTS.md](RESULTS.md).
</details>

<sub>Kitesurf is a Cloudflare project ([github.com/cloudflare/kitesurf](https://github.com/cloudflare/kitesurf)). This repo is an independent experiment, not affiliated with Cloudflare, Samsung, Xiaomi, or the shops tested.</sub>
