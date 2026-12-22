/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { withHead } from "./server/head";
import { NOT_FOUND, PAGES } from "./src/lib/pages";

type FetchHandler = { default: { fetch: (req: Request) => Promise<Response> } };

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

// Runs the same /api/*.ts fetch handlers Vercel runs, so `npm run dev` has a working backend.
function devApi(): Plugin {
  let server: ViteDevServer;
  return {
    name: "dev-api",
    apply: "serve",
    configureServer(s) {
      server = s;
      s.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        let name = url.pathname.startsWith("/api/") ? url.pathname.slice(5) : "";
        if (url.pathname === "/sitemap.xml") name = "sitemap";
        if (!name) return next();
        if (!/^[a-z]+$/.test(name)) {
          res.statusCode = 404;
          return res.end();
        }
        try {
          const mod = (await server.ssrLoadModule(`/api/${name}.ts`)) as FetchHandler;
          const method = req.method ?? "GET";
          const body = method === "GET" || method === "HEAD" ? undefined : await readBody(req);
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === "string") headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(", "));
          }
          const response = await mod.default.fetch(
            new Request(`http://${req.headers.host}${req.url}`, { method, headers, body: body ? new Uint8Array(body) : undefined }),
          );
          res.statusCode = response.status;
          response.headers.forEach((value, key) => {
            if (key !== "set-cookie") res.setHeader(key, value);
          });
          const cookies = response.headers.getSetCookie();
          if (cookies.length) res.setHeader("set-cookie", cookies);
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (err) {
          server.ssrFixStacktrace(err as Error);
          console.error(err);
          res.statusCode = 500;
          res.end("dev api error");
        }
      });
    },
  };
}

/** One real file per fixed page, each with its own head, and a 404.html that Vercel serves with status 404. */
function pageFiles(): Plugin {
  let out = "dist";
  return {
    name: "page-files",
    apply: "build",
    configResolved: (config) => void (out = config.build.outDir),
    transformIndexHtml: {
      order: "post",
      // The two fonts of the first screen load with the page, so text does not change width later.
      handler: (_html, { bundle }) =>
        Object.keys(bundle ?? {})
          .filter((f) => /(archivo-latin-wdth|public-sans-latin-wght)-normal.*\.woff2$/.test(f))
          .map((f) => ({ tag: "link", attrs: { rel: "preload", href: `/${f}`, as: "font", type: "font/woff2", crossorigin: "" }, injectTo: "head" as const })),
    },
    closeBundle() {
      const shell = readFileSync(join(out, "index.html"), "utf8");
      const write = (file: string, html: string) => {
        mkdirSync(dirname(join(out, file)), { recursive: true });
        writeFileSync(join(out, file), html);
      };
      for (const [path, meta] of Object.entries(PAGES)) if (path !== "/") write(`${path.slice(1)}/index.html`, withHead(shell, { ...meta, path }));
      write("404.html", withHead(shell, NOT_FOUND));
    },
  };
}

export default defineConfig(({ mode }) => {
  // Server code reads process.env, so expose .env values to it during dev.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [react(), devApi(), pageFiles()],
    server: { port: 5182 },
    build: { chunkSizeWarningLimit: 700 },
    test: { environment: "node", include: ["tests/**/*.test.ts"], setupFiles: ["tests/setup.ts"] },
  };
});
