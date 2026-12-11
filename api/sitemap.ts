import { listVehicles } from "../server/vehicles.js";
import { SITE_URL } from "../src/lib/site.js";
import { vehiclePath } from "../src/lib/vehicle.js";

const PAGES = ["/", "/estoque", "/financiamento", "/avaliacao", "/contato", "/privacidade", "/termos"];

export default {
  async fetch(): Promise<Response> {
    const vehicles = await listVehicles().catch(() => []);
    const urls = [...PAGES, ...vehicles.map(vehiclePath)]
      .map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`)
      .join("\n");
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=3600" },
    });
  },
};
