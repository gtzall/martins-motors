/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { withHead } from "./server/head";
import { drawIn } from "./server/shell";
import { NOT_FOUND, PAGES, UNKNOWN_CAR } from "./src/lib/pages";

/** The closed door of the panel, in the marks of Gate in Admin.tsx. */
const { src, set, sizes } = PAGES["/admin"].picture;
const GATE = `<div class="gate"><div class="gate__floor"><img src="${src}" srcset="${set}" sizes="${sizes}" alt="" width="1200" height="900" fetchpriority="high" /></div><div class="gate__door"></div></div>`;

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
  /** What each page of src/pages needs besides the entry, asked for with the HTML instead of after the script runs. */
  const needs = new Map<string, string[]>();
  const ahead = (html: string, page: string, stock: boolean) =>
    html.replace(
      "</head>",
      () => `${(needs.get(page) ?? []).map((f) => `  <link rel="modulepreload" crossorigin href="/${f}" />\n`).join("")}${stock ? '  <link rel="preload" as="fetch" href="/api/vehicles" crossorigin />\n' : ""}  </head>`,
    );
  return {
    name: "page-files",
    apply: "build",
    configResolved: (config) => void (out = config.build.outDir),
    transformIndexHtml: {
      order: "post",
      // The font of the first screen loads with the page, so text does not change width later.
      handler: (_html, { bundle }) =>
        Object.keys(bundle ?? {})
          .filter((f) => /host-grotesk-latin-wght-normal.*\.woff2$/.test(f))
          .map((f) => ({ tag: "link", attrs: { rel: "preload", href: `/${f}`, as: "font", type: "font/woff2", crossorigin: "" }, injectTo: "head" as const })),
    },
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).filter((c) => c.type === "chunk");
      const entry = chunks.find((c) => c.isEntry)?.fileName;
      const reach = (file: string, seen = new Set<string>()): Set<string> => {
        if (file === entry || seen.has(file)) return seen;
        seen.add(file);
        chunks.find((c) => c.fileName === file)?.imports.forEach((f) => reach(f, seen));
        return seen;
      };
      for (const c of chunks) {
        const page = c.facadeModuleId?.match(/src\/pages\/(\w+)\.tsx$/)?.[1];
        if (page) needs.set(page, [...reach(c.fileName)]);
      }
    },
    closeBundle() {
      const file = join(out, "index.html");
      const shell = readFileSync(file, "utf8");
      const write = (file: string, html: string) => {
        mkdirSync(dirname(join(out, file)), { recursive: true });
        writeFileSync(join(out, file), html);
      };
      write("index.html", ahead(shell, "Home", true));
      const DRAWN = ["/estoque", "/favoritos"];
      const STOCK = ["/estoque", "/comparar", "/favoritos", "/financiamento"];
      for (const [path, meta] of Object.entries(PAGES)) {
        if (path === "/") continue;
        const page = path[1].toUpperCase() + path.slice(2);
        if (!needs.has(page)) throw new Error(`no page file for ${path}`);
        const html = ahead(withHead(shell, { ...meta, path }), page, STOCK.includes(path));
        // The two that a function completes keep a name of their own, or Vercel would serve the file and never ask it.
        write(DRAWN.includes(path) ? `${path.slice(1)}.html` : `${path.slice(1)}/index.html`, path === "/admin" ? drawIn(html, GATE) : html);
      }
      write("404.html", ahead(withHead(shell, NOT_FOUND), "NotFound", false));
      write("veiculo.html", ahead(withHead(shell, { ...UNKNOWN_CAR, noindex: true }), "Veiculo", true)); // api/car.ts fills in each car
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
