# Notify Me, powered by Kitesurf

**A price-drop and back-in-stock alert that keeps working after you close the page, tested on real Samsung India product pages.**

![Notify Me in three steps: you tap Notify me, Kitesurf checks the shop in the cloud, your phone buzzes once. 6 of 6 Samsung India pages gave the price with no AI. 2 alerts in 8 checks. 0 AI tokens per check.](docs/hero.svg)

**Contents:** [In one minute](#in-one-minute) · [What Kitesurf is](#what-kitesurf-is) · [Why it helps](#why-it-helps) · [What we built](#what-we-built-notify-me) · [Experiment 1: real pages](#experiment-1-can-it-read-real-prices) · [Experiment 2: a week of checks](#experiment-2-a-week-of-checks) · [Experiment 3: cost](#experiment-3-what-a-check-costs) · [Where it fails](#where-it-does-not-work-yet) · [What we learned](#what-we-learned) · [Try it](#try-it-yourself)

## In one minute

- **Kitesurf** is a new web browser from Cloudflare that runs in the cloud instead of on your phone or laptop. Programs can use it to open web pages the way a person would.
- **Notify Me** is the button you see on shopping sites: *"tell me when this gets cheaper"* or *"tell me when it's back in stock"*. For that button to work, something has to keep checking the page after you leave. Kitesurf can do that checking.
- **What we did:** we built a small Notify Me checker on Kitesurf and pointed it at 10 real product pages (Samsung.com, Flipkart, Amazon, Croma, Reliance Digital). We also ran a week of price checks on a sample page and watched the alerts fire.
- **What we found:** every Samsung.com page we tried told us the exact price and stock with **no AI involved**, so a check costs nothing in AI usage. Other shops blocked us or gave confusing data, and one Samsung page has a trap that would send you the wrong price (details below).

## What Kitesurf is

![Your code talks to Kitesurf over the Chrome DevTools Protocol. Kitesurf reads HTML, applies CSS, runs JavaScript and paints pages on Cloudflare Workers, without Chrome.](docs/kitesurf.svg)

A normal web browser, like Chrome or Samsung Internet, is a big program on your device. When companies want a computer to open web pages automatically (to test a site, take a screenshot, or check a price), they usually run Chrome on a server. That works, but each copy of Chrome is heavy: it needs its own machine or container, memory, updates, and someone to look after it.

[Kitesurf](https://github.com/cloudflare/kitesurf) takes a different approach. It is a browser engine that Cloudflare built to run directly on its global network (Cloudflare Workers). There is no Chrome inside it. It reads the page, applies the styling, runs the page's JavaScript and draws it, using open-source parts from the Rust and Servo world. Tools that already know how to control Chrome (Puppeteer, Playwright, and AI agents) can control Kitesurf the same way, because it speaks the same control language: the Chrome DevTools Protocol.

It is open source (Apache-2.0) and **experimental**. Cloudflare's own docs say it has no login protection and is not a hardened sandbox, so you should only point it at sites you trust.

## Why it helps

| | Running Chrome on a server | Kitesurf |
|---|---|---|
| What runs | A full Chrome per job, on a machine or container | A small engine on Cloudflare's network |
| Starting up | Seconds, plus a machine to keep warm | Under a second for the local Docker image |
| Isolation | You set it up | Every page gets its own isolated worker |
| Existing tools | Puppeteer, Playwright | The same tools, unchanged |
| Looking after it | Updates, crashes, scaling | Runs on Cloudflare's platform |

For **Notify Me**, that matters because the job is many small, boring checks: thousands of shoppers, each watching one product, each page opened every half hour, almost always to learn that nothing changed. A lightweight, isolated browser that runs next to the data and needs no fleet of Chrome machines suits that pattern.

Kitesurf is **not** faster than Chrome on a laptop. On our one side-by-side test, Chrome loaded the Galaxy A37 page in 1.8 seconds and Kitesurf in 5.2. Its advantages are the ones in the table above, not raw speed.

## What we built: Notify Me

The idea, from the shopper's side:

1. On a product page, tap **Notify me** and pick a line: *"below ₹45,000"*, or *"back in stock"*.
2. Close the page. Lock your phone.
3. Your phone buzzes **once**, when the price crosses the line or the item comes back. Not every half hour, and not again while it stays low.

Behind the scenes:

```mermaid
sequenceDiagram
    participant You as Your phone
    participant NM as Notify Me service
    participant K as Kitesurf (in the cloud)
    participant Shop as Shop's product page
    You->>NM: Notify me if Galaxy A37 8/128 drops below ₹45,000
    loop every 30 minutes
        NM->>K: Open this page
        K->>Shop: Load it like a phone would
        Shop-->>K: Page, including its published price data
        K-->>NM: ₹48,999, in stock, for the A37 8/128
        Note over NM: Above the line, so stay quiet
    end
    Note over NM: Days later the price drops to ₹44,999
    NM-->>You: Galaxy A37 8/128 is now ₹44,999
```

**How it reads the price without an AI.** Most good shop pages carry a hidden, machine-readable label describing the product: model, price, and whether it's in stock (this is called [schema.org](https://schema.org/Offer) product data, and search engines use it for shopping results). The checker reads that label. It only falls back to scanning the visible text if there's no label, and it marks that result as a **guess** that never triggers an alert on its own.

**It remembers the exact model.** One page often sells several models. The checker stores which model you tapped and ignores the rest. That turned out to matter a lot (see the S26 trap below).

**It alerts once.** It sends an alert only when the condition first becomes true. It stays quiet while the price stays low, and is ready again after the price goes back up.

The alert itself goes to your phone through [ntfy](https://ntfy.sh) (a free push-notification app) or to any web address you choose.

## Experiment 1: can it read real prices?

We opened 10 real product pages once each in Kitesurf, at phone size, on 6 December 2026. Five were the **same phone** (Galaxy A37 5G, 8 GB / 128 GB) at five Indian shops. The other five were Samsung India buy pages for different products.

![Results for 10 real product pages. Samsung.com: price with no AI on all six pages. Flipkart: data for the wrong model. Amazon: only a wrong text guess. Croma and Reliance Digital: refused the visit.](docs/real-pages.svg)

**Samsung.com was 6 for 6.** Every Samsung India page published a clean price and stock status for each model and colour. Notify Me could watch any of them with zero AI.

**The other shops were harder:**

- **Flipkart's** link was for the 128 GB phone, but the page's product data described the 256 GB version at ₹53,999, and the page itself came back nearly blank. A careless checker would have reported the wrong phone's price.
- **Amazon** published no product data. The only rupee figure the text fallback found was "₹500", which is not the price of a phone. That's why text guesses never trigger alerts.
- **Croma** and **Reliance Digital** refused the visit outright (HTTP 403, "forbidden"), as they would for most automated browsers.

### The S26 trap

![The Galaxy S26 page lists 15 prices across three phones. The cheapest is the S26 FE at ₹79,999. The S26 256 GB the shopper picked is ₹97,999.](docs/s26-trap.svg)

Samsung's Galaxy S26 page sells three phones on one page: the S26, the S26+, and the S26 FE. If a checker just takes "the cheapest price on the page", it reports **₹79,999**. That's the S26 FE, a different phone. The S26 the shopper actually tapped costs **₹97,999**. If the watch was set to "below ₹90,000", the shopper would get an alert for the wrong phone, ₹18,000 off.

Our first version of the checker made exactly this mistake. The fix is the "remembers the exact model" rule above. Any real Notify Me needs it.

<table>
<tr>
<td align="center"><img src="report/shops/samsung-a37.jpg" width="220" alt="Samsung.com Galaxy A37 buy page in Kitesurf"><br><sub>Galaxy A37: ₹48,999, read from the page data</sub></td>
<td align="center"><img src="report/shops/samsung-s26.jpg" width="220" alt="Samsung.com Galaxy S26 buy page in Kitesurf"><br><sub>Galaxy S26 page: three phones on one page</sub></td>
<td align="center"><img src="report/shops/flipkart-a37.jpg" width="220" alt="Flipkart product page, nearly blank in Kitesurf"><br><sub>Flipkart: nearly blank page</sub></td>
</tr>
</table>

<sub>Screenshots are what Kitesurf itself drew, at phone size.</sub>

## Experiment 2: a week of checks

Real prices rarely move during a test, so we also used a **sample product page** that we control: a rain jacket on a made-up shop. Before each check, a script set that day's price. The watch was *"tell me if it's ₹1,500 or less"*.

![A week of price checks: the price goes 1,899, 1,899, 1,749, 1,499 (alert), 1,399, 1,399, 1,599, 1,449 (alert). Two alerts in eight checks, no repeats, zero AI tokens.](docs/week.svg)

- **Day 4** the price dropped to ₹1,499: **alert sent**.
- **Days 5 and 6** it stayed low: **no repeat alerts**. Nobody wants the same alert every half hour.
- **Day 7** it went back up to ₹1,599, so the watch reset.
- **Day 8** it dropped again to ₹1,449: **alert sent**.

Instead of pushing to a phone, we captured the alerts so we could show exactly what was sent:

![The notification the phone receives: Sample jacket below ₹1,500, price ₹1,499.](docs/alert.svg)

<table>
<tr>
<td width="250"><img src="report/notify/kitesurf-demo-jacket.jpg" width="240" alt="Sample shop page: Monsoon Rain Jacket at ₹1,399 with a Notify me below ₹1,500 button"></td>
<td>

**The sample page, as Kitesurf saw it.** It's labelled as a sample so nobody mistakes it for a shop. From top to bottom:

- **₹1,399** is the price the watch reads (₹2,999 is the crossed-out original).
- **Notify me below ₹1,500** is the button a shopper taps.
- The **green note** explains that the price is already under the line, so a new watch would alert on the first check.
- The three boxes at the bottom are the whole idea: the price, the alert line, and **0 AI tokens** used to check it.

</td>
</tr>
</table>

We also ran **two real watches on Samsung.com**, five checks each: *"Galaxy A37 8/128 under ₹45,000"* and *"Galaxy Buds4 Pro (White) back in stock"*. The A37 stayed at ₹48,999 and the Buds stayed sold out, so both watches correctly stayed silent: 10 checks, 0 false alarms, 0 AI tokens.

## Experiment 3: what a check costs

AI services charge by the **token**, roughly four characters of text. If an AI agent had to read a product page to find the price, every check would cost tokens. Notify Me doesn't ask an AI. It reads the price label the page already publishes.

![AI tokens to read one Samsung page: 2,138 to 3,341. Notify Me: 0. One watch checked every 30 minutes for a month: 0 tokens with Notify Me, about 3.45 million if an AI read the Galaxy A37 page each time.](docs/cost.svg)

Those AI figures use a **short outline** of each page, which is already the cheap option. Sending the full page code instead is far worse: the Galaxy A37 page's HTML is about **8.5 lakh tokens**, around 357 times the outline.

Scale it up: one shopper watching one phone for a month is ~3.45 million tokens if an AI does the reading. Millions of shoppers make that unaffordable. With Notify Me reading the published price, the AI cost stays at zero however many people tap the button. An AI is only worth calling for the rare page with no price label.

## Where it does not work yet

Before trying product pages, we opened 15 popular Indian homepages in Kitesurf at phone size:

![15 Indian homepages: 8 opened, 2 nearly blank, 4 refused, 1 failed.](docs/sites.svg)

A watch can only run where the browser is allowed in and the page states a real price. Today that rules out sites that block automated visitors (AJIO, Nykaa, IRCTC, NDTV, Croma, Reliance Digital) and sites that render almost nothing in Kitesurf yet (Flipkart). Kitesurf is experimental, so the rendering side of this list may improve; the blocking side is up to each shop.

## What we learned

1. **Use the price the shop publishes.** When a page carries proper product data, as all of Samsung.com does, a price watch needs no AI at all.
2. **Always pin the exact model.** Product pages sell several models and sizes. "Cheapest price on the page" gave an answer ₹18,000 off on the Galaxy S26 page.
3. **Never alert on a guess.** A rupee figure scraped from text ("₹500" on Amazon) is not a price.
4. **Alert once per crossing.** Repeating an alert while the price stays low trains people to ignore it.
5. **Many shops block automated browsers.** Notify Me works best on sites that cooperate, such as a brand's own store. For a browser maker, that's the place to start.
6. **Kitesurf's strength is scale and simplicity, not speed.** It was slower than Chrome on a laptop, but needs no Chrome fleet and isolates every page.

## Try it yourself

You need [Node.js](https://nodejs.org) 20 or newer and [Docker](https://www.docker.com/products/docker-desktop/).

```bash
# 1. Start Kitesurf on your machine
docker run --rm -p 127.0.0.1:8787:8787 --add-host=host.docker.internal:host-gateway ghcr.io/cloudflare/kitesurf

# 2. In another terminal, in this folder
npm install
export DEMO_HOST=host.docker.internal

npm run prices                      # Experiment 1: read 10 real product pages
npm run week                        # Experiment 2: the sample week, then real Samsung watches
npm run watch -- --once             # check the watches in watches.json once
npm run charts                      # redraw the images in docs/ from your results
```

To get alerts on your phone, install the [ntfy app](https://ntfy.sh), subscribe to a hard-to-guess topic name, then run `NTFY_TOPIC=your-topic npm run watch`. It checks every 30 minutes. To watch a real product, copy one of the Samsung examples in [`watches.json`](watches.json), set `"enabled": true`, and set the model name and price you want.

Only point this at sites you trust. Kitesurf running on your own machine is not a locked-down sandbox.

## What's in this repo

| File | What it does |
|---|---|
| [`02-notify-me.mjs`](02-notify-me.mjs) | The Notify Me watcher: checks each watch, alerts once, remembers state |
| [`lib/offer.mjs`](lib/offer.mjs) | Reads price and stock from the page's product data, for the exact model |
| [`lib/watch.mjs`](lib/watch.mjs) | Decides when to alert, and sends the alert (ntfy or webhook) |
| [`07-shop-prices.mjs`](07-shop-prices.mjs) | Experiment 1: 10 real product pages |
| [`08-watch-week.mjs`](08-watch-week.mjs) | Experiment 2: the sample week and the real Samsung watches |
| [`06-notify-cost.mjs`](06-notify-cost.mjs) | One page in Kitesurf vs Chrome: load time and token sizes |
| [`demo/product.html`](demo/product.html) | The sample jacket page |
| [`scripts/charts.mjs`](scripts/charts.mjs) | Draws every image in `docs/` from the measured results |
| [`report/`](report) | Raw results (JSON) and screenshots |
| `01`, `03`, `04`, `05` | Earlier experiments: opening homepages, page outlines, WebMCP shopping, asking Gemini about a page |

Every number on this page comes from the JSON files in [`report/`](report). The detailed tables are in [RESULTS.md](RESULTS.md).

<sub>Kitesurf is a Cloudflare project ([github.com/cloudflare/kitesurf](https://github.com/cloudflare/kitesurf)). This repo is an independent experiment and is not affiliated with Cloudflare, Samsung, or the shops tested. Prices are what the shops published on 6 December 2026 and will have changed.</sub>
