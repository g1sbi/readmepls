// Tiny static server for the asset scripts: module scripts and fonts don't
// load from file://, so pages are served over http from dist/ and assets/.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

/** Serve `/assets/*` from assetsDir and everything else from distDir. */
export async function serve(distDir, assetsDir) {
  const server = createServer(async (req, res) => {
    const path = normalize(
      decodeURIComponent(new URL(req.url, "http://x").pathname),
    );
    const [base, rel] = path.startsWith("/assets/")
      ? [assetsDir, path.slice("/assets/".length)]
      : [distDir, path.slice(1)];
    try {
      const body = await readFile(join(base, rel));
      res.writeHead(200, {
        "content-type": TYPES[extname(rel)] ?? "application/octet-stream",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  return { origin: `http://127.0.0.1:${port}`, close: () => server.close() };
}
