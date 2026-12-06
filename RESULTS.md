# What the 6 Dec 2026 run showed

Kitesurf 2026.12.3, mobile viewport 412×915, local container at `ws://127.0.0.1:8787`. Fifteen sites from `sites.json`, then four agent experiments on the demo store. Scan time: 6 Dec 2026, 14:17 UTC.

## 8 of 15 sites loaded

| Verdict | Count | Sites |
|---|---:|---|
| Loaded | 8 | example, Wikipedia, Myntra, Amazon.in, Samsung, BookMyShow, Swiggy, Moneycontrol |
| Empty | 2 | Flipkart (HTTP 200, 125 characters of text), Times of India (page engine crashed) |
| Blocked | 4 | Ajio, Nykaa, IRCTC, NDTV (HTTP 403) |
| Failed | 1 | MakeMyTrip (`net::ERR_CONNECTION_REFUSED`) |

Moneycontrol was the slowest page that still rendered, at 28.8 seconds. Swiggy loaded in 378 ms with 121 controls. The full table, screenshots, and engine string are in [`report/compat.html`](report/compat.html).

Myntra loaded. Flipkart returned a page with almost no text. Ajio refused the browser.

<p>
<img src="report/shots/myntra-m.jpg" width="220" alt="Myntra mobile screenshot, verdict loaded">
<img src="report/shots/flipkart-m.jpg" width="220" alt="Flipkart mobile screenshot, verdict empty">
<img src="report/shots/ajio-m.jpg" width="220" alt="Ajio mobile screenshot, verdict blocked">
</p>

## The agent outline is 6.9× smaller than the HTML

On the demo shop, the same page was measured three ways. Token estimates are character counts divided by 4.

| View | Characters | Estimated tokens |
|---|---:|---:|
| Raw HTML | 10,309 | 2,578 |
| Visible text | 774 | 194 |
| Agent outline | 1,488 | 372 |

The outline is the accessibility tree with numbered refs an agent can click. It contained 26 actionable controls. Saved at `report/snapshot-host.docker.internal.txt`.

## A shopper that never scraped the page

Experiment 4 discovered six tools through Kitesurf’s `WebMCP` protocol domain: `searchProducts`, `getProductDetails`, `addToCart`, `viewCart`, `setPriceAlert`, and the form tool `filterByCategory`.

The scripted run searched footwear under ₹3,500, added Cushioned Walking Shoes (₹1,799, 31% off ₹2,599), set a back-in-stock alert on Trail Grip Sneakers, and left a cart total of ₹1,799.

<img src="report/webmcp-shop.png" width="640" alt="Demo Threads after the WebMCP shopper added Cushioned Walking Shoes">

## Alerts and a one-step answer

Notify Me read the demo jacket price from schema.org JSON-LD and alerted: ₹1,399 against a ₹1,500 target. The sneakers watch stayed out of stock, so it did not alert. No phone push was configured.

Gemini (`gemini-2.5-flash`) read the outline and answered on the first step, without clicking: the cheapest in-stock footwear is Cushioned Walking Shoes at ₹1,799, discounted ₹800 from ₹2,599. That call used 898 tokens.
