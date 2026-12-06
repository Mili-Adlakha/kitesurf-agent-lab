// Serves demo/ (the fictional WebMCP shop and product page) on DEMO_PORT, default 8790.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../demo/", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

export function startDemoServer(port = Number(process.env.DEMO_PORT ?? 8790)) {
  const server = createServer(async (req, res) => {
    const path = normalize(new URL(req.url, "http://x").pathname).replace(/^(\.\.[/\\])+/, "");
    const file = join(ROOT, path === "/" ? "shop.html" : path);
    if (!file.startsWith(ROOT)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  });
  // Close also drops the browser's keep-alive sockets, so scripts exit promptly.
  const close = server.close.bind(server);
  server.close = (cb) => {
    close(cb);
    server.closeAllConnections();
    return server;
  };
  return new Promise((resolve) => server.listen(port, "0.0.0.0", () => resolve(server)));
}

// The browser's view of the demo host. Kitesurf in Docker reaches the host as host.docker.internal.
export function demoUrl(path = "shop.html") {
  const host = process.env.DEMO_HOST ?? "127.0.0.1";
  return `http://${host}:${process.env.DEMO_PORT ?? 8790}/${path}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await startDemoServer();
  console.log(`Demo store on ${demoUrl()}  (product page: ${demoUrl("product.html?id=p3")})`);
}
