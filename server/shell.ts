import { SITE_URL } from "../src/lib/site.js";

const shells = new Map<string, string>(); // a deployment never changes its own pages

/** A built page (vite.config.ts) of this same deployment. The host header is only followed when Vercel says it is ours. */
export async function loadShell(req: Request, file: string): Promise<string> {
  const known = shells.get(file);
  if (known) return known;
  const { VERCEL, VERCEL_URL, VERCEL_BRANCH_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const ours = [VERCEL_URL, VERCEL_BRANCH_URL, VERCEL_PROJECT_PRODUCTION_URL, new URL(SITE_URL).host].includes(host);
  const origin = !VERCEL ? new URL(req.url).origin : ours ? `https://${host}` : SITE_URL;
  // Previews sit behind Vercel's own login, so the visitor's pass goes along to the same host.
  const cookie = ours && req.headers.get("cookie");
  const res = await fetch(`${origin}/${file}`, { headers: cookie ? { cookie } : {} });
  const html = await res.text();
  if (!res.ok || !html.includes("<!--page-->")) throw new Error(`${file} answered ${res.status}`);
  shells.set(file, html);
  return html;
}

export const answer = (html: string, status = 200, cache = "no-store") => new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cache } });
/** Drawn pages may be a minute old: the page itself asks for the newest stock when it opens. */
export const BRIEFLY = "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
export const leadTo = (path: string) => new Response(null, { status: 302, headers: { Location: path, "Cache-Control": "no-store" } });

/** Puts the first screen in the page, for React to take over. */
export const drawIn = (html: string, drawn: string) => html.replace('<div id="root"></div>', () => `<div id="root">${drawn}</div>`);
