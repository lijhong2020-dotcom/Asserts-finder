"use strict";

// Local-only preview for the static site and its Netlify function.
// This does not deploy or persist user API keys.
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { handler } = require("../netlify/functions/image-ocr.js");

const root = path.resolve(__dirname, "..");
const host = "127.0.0.1";
const port = Number(process.env.PORT || 8787);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".wasm": "application/wasm",
  ".gz": "application/gzip",
};

function send(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, { "cache-control": "no-store", ...headers });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4_000_000) throw new Error("Request too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, `http://${host}:${port}`).pathname);
    if (pathname === "/.netlify/functions/image-ocr") {
      if (req.method !== "POST") return send(res, 405, "Method not allowed");
      const body = await readBody(req);
      const result = await handler({ httpMethod: "POST", body });
      return send(res, result.statusCode, result.body, result.headers);
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed");
    const parts = pathname.split("/").filter(Boolean);
    if (parts.some((part) => part === ".." || part.startsWith(".") || part === "node_modules" || part === "dist" || part === "release")) {
      return send(res, 403, "Forbidden");
    }
    const relative = parts.length ? parts.join("/") : "index.html";
    const filename = path.resolve(root, relative);
    const type = types[path.extname(filename).toLowerCase()];
    if (!filename.startsWith(`${root}${path.sep}`) || !type) return send(res, 404, "Not found");
    const file = await fs.readFile(filename);
    return send(res, 200, req.method === "HEAD" ? "" : file, { "content-type": type });
  } catch (error) {
    const status = error?.code === "ENOENT" ? 404 : error?.message === "Request too large" ? 413 : 500;
    send(res, status, status === 500 ? "Local preview error" : error?.message || "Not found");
  }
}).listen(port, host, () => {
  process.stdout.write(`Asset Finder preview: http://${host}:${port}/#/images\n`);
});
