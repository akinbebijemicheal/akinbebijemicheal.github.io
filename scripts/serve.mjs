// Serve site/ on http://127.0.0.1:4173 for local preview. No dependencies.
// Module scripts do not run from file:// URLs, so open the page through this.
//
//   npm run serve            (PORT=5000 npm run serve to change the port)

import { createServer } from "node:http";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const root = realpathSync(resolve(fileURLToPath(new URL("../site", import.meta.url))));
const port = Number(process.env.PORT) || 4173;
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
};

// Resolve a request path to a file inside site/, or null.
export function resolveFile(urlPath) {
  let path;
  try {
    path = decodeURIComponent(new URL(urlPath, "http://local").pathname);
  } catch {
    return null;
  }
  let target = join(root, path);
  if (existsSync(target) && statSync(target).isDirectory()) target = join(target, "index.html");
  if (!existsSync(target)) return null;
  const real = realpathSync(target);
  const rel = relative(root, real);
  if (rel === "" || rel.startsWith(`..${sep}`) || rel === ".." || isAbsolute(rel)) return null;
  return statSync(real).isFile() ? real : null;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createServer((req, res) => {
    const file = resolveFile(req.url);
    if (!file) {
      res.writeHead(404, { "content-type": types[".html"] });
      return res.end(readFileSync(join(root, "404.html")));
    }
    res.writeHead(200, { "content-type": types[extname(file).toLowerCase()] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  }).listen(port, "127.0.0.1", () => console.log(`serving site/ on http://127.0.0.1:${port}`));
}
