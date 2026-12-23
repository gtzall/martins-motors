import { carData, carImage, withHead } from "../server/head.js";
import { listVehicles } from "../server/vehicles.js";
import { carMeta, NOT_FOUND, UNKNOWN_CAR } from "../src/lib/pages.js";
import { SITE_URL } from "../src/lib/site.js";
import { CAR_SIZES, cutSet, idFromParam } from "../src/lib/vehicle.js";

let shell: string | undefined; // a deployment never changes its own index.html

/** The built page for cars (vite.config.ts) of this same deployment. The host header is only followed when Vercel says it is ours. */
async function loadShell(req: Request): Promise<string> {
  if (shell) return shell;
  const { VERCEL, VERCEL_URL, VERCEL_BRANCH_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  const ours = [VERCEL_URL, VERCEL_BRANCH_URL, VERCEL_PROJECT_PRODUCTION_URL, new URL(SITE_URL).host].includes(host);
  const origin = !VERCEL ? new URL(req.url).origin : ours ? `https://${host}` : SITE_URL;
  // Previews sit behind Vercel's own login, so the visitor's pass goes along to the same host.
  const cookie = ours && req.headers.get("cookie");
  const res = await fetch(`${origin}/veiculo.html`, { headers: cookie ? { cookie } : {} });
  const html = await res.text();
  if (!res.ok || !html.includes("<!--page-->")) throw new Error(`veiculo.html answered ${res.status}`);
  return (shell = html);
}

/** /veiculo/:slug with the car's own title, description, image and data, for shared links and search engines. */
export default {
  async fetch(req: Request): Promise<Response> {
    const id = idFromParam(new URL(req.url).searchParams.get("slug") ?? "");
    const answer = (html: string, status: number, cache = "no-store") =>
      new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cache } });

    const html = await loadShell(req).catch((err) => void console.error(err));
    // Without the page itself, the stock still leads to the car.
    if (!html) return new Response(null, { status: 302, headers: { Location: "/estoque", "Cache-Control": "no-store" } });
    const vehicles = await listVehicles().catch((err) => void console.error(err));
    // The app opens and offers to try again; 503 keeps search engines from forgetting the car.
    if (!vehicles) return answer(withHead(html, UNKNOWN_CAR), 503);
    const car = vehicles.find((v) => v.id === id);
    if (!car) return answer(withHead(html, NOT_FOUND), 404);
    const src = car.recorte || car.imagens[0];
    return answer(withHead(html, { ...carMeta(car), image: carImage(car), picture: src ? { src, set: cutSet(src), sizes: CAR_SIZES } : undefined }, carData(car)), 200, "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
  },
};
