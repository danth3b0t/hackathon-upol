import { createReadStream, existsSync, readdirSync, statSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import type { Plugin } from "vite-plus";

// Ported from closure-simulator/vite.config.ts. Brotli and gzip copies of the built text files and data, written at
// build time and served by `vp preview` (which otherwise skips .geojson and never uses brotli). The API can serve the
// same files. .pmtiles is never compressed (range requests).
const TYPES: Record<string, string> = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".geojson": "application/geo+json",
};
const ENCODINGS = [
  ["br", ".br"],
  ["gzip", ".gz"],
] as const;

export function precompressed(): Plugin {
  let dir = "";
  let base = "/";
  let building = false;
  return {
    name: "precompressed",
    configResolved(config) {
      dir = resolve(config.root, config.build.outDir);
      base = config.base;
      building = config.command === "build";
    },
    async closeBundle() {
      if (!building) return;
      const files = readdirSync(dir, { recursive: true, encoding: "utf8" })
        .map((name) => join(dir, name))
        .filter((file) => TYPES[extname(file)] && statSync(file).size >= 1024);
      await Promise.all(
        files.map(async (file) => {
          const body = await readFile(file);
          await Promise.all([
            promisify(brotliCompress)(body, {
              params: {
                [constants.BROTLI_PARAM_QUALITY]: 11,
                [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
              },
            }).then((out) => writeFile(file + ".br", out)),
            promisify(gzip)(body, { level: 9 }).then((out) => writeFile(file + ".gz", out)),
          ]);
        }),
      );
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        let path: string;
        try {
          path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
        } catch {
          return next();
        }
        const type = TYPES[extname(path)];
        if (!type || !path.startsWith(base) || (req.method !== "GET" && req.method !== "HEAD")) {
          return next();
        }
        const accept = String(req.headers["accept-encoding"] ?? "");
        for (const [encoding, suffix] of ENCODINGS) {
          const file = join(dir, path.slice(base.length) + suffix);
          if (!new RegExp(`\\b${encoding}\\b`).test(accept)) continue;
          if (!file.startsWith(dir + sep) || !existsSync(file)) continue;
          res.setHeader("Content-Type", type + (type.startsWith("text/") ? "; charset=utf-8" : ""));
          res.setHeader("Content-Encoding", encoding);
          res.setHeader("Content-Length", statSync(file).size);
          res.setHeader("Vary", "Accept-Encoding");
          if (req.method === "HEAD") return res.end();
          return void createReadStream(file).pipe(res);
        }
        next();
      });
    },
  };
}
