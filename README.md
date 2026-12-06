# Notify Me with Kitesurf

Kitesurf is a web browser that runs on a server. [Cloudflare](https://github.com/cloudflare/kitesurf) built it. It opens ordinary websites, the same ones you open on your phone. Because it is not running on the phone, it can keep an eye on a page after you have closed it.

## What Notify Me is

You are on a product page. You tap **Notify me**. You leave.

Later, your phone gets a message: the price dropped, or the item is back in stock. You do not leave the shop open, and you do not keep checking it yourself.

Kitesurf is what does the checking. It opens the page in the background, reads the price the shop has already put on the page, and stays quiet until something you asked about has changed.

Doing this with an AI usually means sending the whole page to the AI on every check. That spends a lot of the AI's reading budget, called tokens. A routine Notify Me check does not need to send the page to an AI at all.

## What is possible

The same idea works for a few everyday asks:

- Tell me if the price falls below a number I choose
- Tell me when an item is back in stock
- Tell me when a sale, or a particular phrase, shows up
- Tell me when the page has changed

The check is only useful on a page the browser can actually open, and on a page that states a real price.

## What we did

We built a small demo shop and a watcher that checks it.

![A demo jacket priced at ₹1,399, with a button that says Notify me below ₹1,500](report/notify/kitesurf-demo-jacket.jpg)

The jacket was ₹1,399. The watch was “tell me if it is below ₹1,500.” Kitesurf read the price and raised the alert. That check did not call an AI.

We also tried a real product page, Samsung’s Galaxy A37. That page lists more than one price. The watcher uses a price that is in stock, rather than whatever price appears first.

Kitesurf can open real shops as well. This is Myntra, on a phone-sized screen.

![The Myntra homepage opened by Kitesurf](report/shots/myntra-m.jpg)

Some sites refuse the visit, or come back almost blank. Those pages are not ready to be watched yet.

```mermaid
flowchart LR
  tap["You tap Notify me"] --> close["You close the page"]
  close --> check["Kitesurf reads the price"]
  check --> phone["Your phone is told only if it changed"]
```

## Run the demo

You need Node.js 20 and Docker.

Start Kitesurf:

```bash
docker run --rm -p 127.0.0.1:8787:8787 --add-host=host.docker.internal:host-gateway ghcr.io/cloudflare/kitesurf
```

Then, in this folder:

```bash
npm install
export DEMO_HOST=host.docker.internal
node 02-notify-me.mjs --once
```

That checks the demo watches once. To get the alert on your phone, install the ntfy app, subscribe to a private topic, and run the same command with `NTFY_TOPIC` set to that topic.

Only point this at sites you trust. A Kitesurf running on your own machine is not a locked-down sandbox.

The measurements behind this page are in [RESULTS.md](RESULTS.md).
