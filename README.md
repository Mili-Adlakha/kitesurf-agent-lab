# Notify Me with Kitesurf

Kitesurf is a web browser that runs on a server. [Cloudflare](https://github.com/cloudflare/kitesurf) built it. It opens the same websites a phone would open. Because it is not on the phone, it can keep checking a page after the person has closed it.

This repo tries one feature on top of that: **Notify me**. You set a price, you leave, and your phone hears about it only when the price has crossed the line. The check reads the price the shop already published. It does not send the page to an AI, so a routine watch spends no AI tokens. A token is the unit an AI is billed in for the text it reads.

```mermaid
flowchart LR
  tap["You tap Notify me"] --> close["You close the page"]
  close --> check["Kitesurf reads the price"]
  check --> phone["Your phone is told only if it changed"]
```

## What a check costs

There are three ways to answer “what does this cost?”

1. **Notify Me.** Read the price the page already publishes. No AI call.
2. **A short outline of the page.** Send the AI a compact description instead of the whole page.
3. **The whole page.** Send the AI the HTML. On a real phone product page, that text is enormous.

This is the Galaxy A37 buy page on Samsung’s site, opened once in Kitesurf at phone size.

![Notify Me uses 0 AI tokens. A short outline of the Galaxy A37 page is 2,396 tokens. The HTML is about 8.5 lakh tokens. The sample jacket at ₹1,399 trips a ₹1,500 watch.](report/notify-cost.svg)

The outline bar and the visible-text bar fit on a scale that ends at 4,000 tokens. The HTML does not. It is **8,54,664 tokens**, about **357 times** the outline. Chrome, opened on the same page for comparison, was in the same range: a few thousand tokens for the outline, and about 8.8 lakh for the HTML. Notify Me stayed at **0** in both.

The Galaxy page lists four prices. The first one is out of stock. The watch keeps the cheapest price that is actually in stock: **₹48,999**.

## The sample page

The jacket below is not a real product. It is a page we control, with one price and one button, so we can see the watch fire.

The price is **₹1,399**. The button asks to be told if it goes **below ₹1,500**. Because the price is already under that line, the first check alerts. Kitesurf did that in 88 milliseconds, with no AI call.

![Sample shop page: Monsoon Rain Jacket at ₹1,399, in stock, with a Notify me below ₹1,500 button and a note that the watch alerts on the first check](report/notify/kitesurf-demo-jacket.jpg)

Read the screen from top to bottom:

- **Sample product** tells you this is an example, not a shop.
- **₹1,399** is the price Kitesurf reads. ₹2,999 is the crossed-out original price.
- The green note says why the watch alerts immediately.
- The three boxes repeat the deal: price, alert line, and AI tokens used.

## What else a watch can do

The same checker can wait for other ordinary changes:

- the price falls under a number you choose
- an item comes back in stock
- a sale, or a particular phrase, shows up
- the page changes

It only works when the browser can open the page and the page states a real price. Myntra’s homepage opened. Some other sites refused the visit or came back almost blank.

![Myntra’s homepage, opened by Kitesurf on a phone-sized screen](report/shots/myntra-m.jpg)

## Run it

You need Node.js 20 and Docker.

```bash
docker run --rm -p 127.0.0.1:8787:8787 --add-host=host.docker.internal:host-gateway ghcr.io/cloudflare/kitesurf
```

```bash
npm install
export DEMO_HOST=host.docker.internal
node 02-notify-me.mjs --once
```

That checks the sample watches once. Install the ntfy app, subscribe to a private topic, and set `NTFY_TOPIC` if you want the alert on your phone.

Only point this at sites you trust. A Kitesurf running on your own machine is not a locked-down sandbox.

The full measurements, including the Chrome comparison, are in [RESULTS.md](RESULTS.md).
