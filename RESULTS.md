# Notify Me, measured

The short version, written for someone new to Kitesurf, is in [README.md](README.md). This page is the measurements from the run.

Most Kitesurf repos will time a page load. This one asks a question Samsung Internet can ship: the phone closes the tab, a cloud browser reads the offer, and the phone hears about it only when the price or the stock actually changes.

Measured 6 Dec 2026. Mobile viewport 412×915, one navigation each, HTTP cache disabled. Token estimates are character counts divided by 4. Kitesurf reports Chrome/145 inside Docker. The comparison browser is headless Chrome/158 on the same Mac, a different version, so the load times are a sample.

![Notify Me used 0 model tokens. The Galaxy A37 outline is 2,396 tokens against 8,54,664 tokens of HTML.](report/notify-cost.svg)

## A watch spends no model tokens

The demo jacket was priced at ₹1,399 with one schema.org offer, in stock. The condition was “below ₹1,500”.

| | Kitesurf | Chrome 158 |
|---|---:|---:|
| Load | 88 ms | 34 ms |
| Price read | ₹1,399, JSON-LD | ₹1,399, JSON-LD |
| Watch | Hit | Hit |
| Model tokens | 0 | 0 |

The button on the product page is the phone’s half of the feature. The check itself is `lib/offer.mjs`, shared with the Notify Me watcher.

![Demo jacket at ₹1,399 with a Notify me below ₹1,500 button](report/notify/kitesurf-demo-jacket.jpg)

## The Galaxy A37 page will fool a naive reader

https://www.samsung.com/in/smartphones/galaxy-a37/buy/ publishes four schema.org offers. Both browsers saw the same structure:

| Offer order | Price | Availability |
|---|---:|---|
| First | ₹48,999 | Out of stock |
| Later offers | ₹48,999 and ₹56,499 | 3 of the 4 offers are in stock |

A reader that keeps the first offer reports the phone as unavailable. The watcher now takes the lowest in-stock offer: **₹48,999, in stock**. That rule is the part worth copying. The load-time chart is not.

| | Kitesurf | Chrome 158 |
|---|---:|---:|
| Load | 5.2 s | 1.8 s |
| HTML | 8,54,664 tokens | 8,81,119 tokens |
| Visible text | 3,071 tokens | 3,992 tokens |
| Accessibility outline | 2,396 tokens, 103 controls | 3,160 tokens, 117 controls |
| HTML ÷ outline | 357× | 279× |
| Price, after the rule | ₹48,999 in stock | ₹48,999 in stock |
| Model tokens | 0 | 0 |

On this sample Chrome finished the navigation sooner. Both already knew the price without a model. The efficiency that matters for an assistant is the middle of the table: sending the HTML is a few hundred times the outline, and the outline is still optional when the page publishes an offer.

![Galaxy A37 buy page as Kitesurf rendered it on a phone-sized viewport](report/notify/kitesurf-galaxy-a37.jpg)

The demo shop is the counterexample. It has no product JSON-LD, so the fallback takes the first rupee amount in the text, ₹2,499, which is one card in a grid. That page is not a watch target. A listing page needs a real offer, or the watch should refuse it.

## What the earlier experiments still showed

Eight of fifteen mobile homepages rendered, including Samsung India, Myntra, Amazon.in, and Swiggy. Ajio, Nykaa, IRCTC, and NDTV returned HTTP 403. Flipkart came back almost empty. MakeMyTrip refused the connection. Screenshots and the engine string are in [`report/compat.html`](report/compat.html).

On the demo shop the outline was 6.9× smaller than the HTML (372 tokens versus 2,578) and carried 26 clickable refs. WebMCP, which Chrome’s CDP endpoint does not expose, let a scripted shopper add Cushioned Walking Shoes and stop at a ₹1,799 cart without reading the page. Gemini answered “which in-stock footwear is cheapest?” from the outline in one step, 898 tokens.

Those are supporting results. The result to take from this repo is the watch: 0 model tokens on a clean product, and a deliberate choice among several offers on a real Samsung buy page.
