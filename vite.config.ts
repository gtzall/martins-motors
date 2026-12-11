/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";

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

export default defineConfig(({ mode }) => {
  // Server code reads process.env, so expose .env values to it during dev.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [react(), devApi()],
    server: { port: 5182 },
    build: { chunkSizeWarningLimit: 1200 },
    test: { environment: "node", include: ["tests/**/*.test.ts"], setupFiles: ["tests/setup.ts"] },
  };
});
