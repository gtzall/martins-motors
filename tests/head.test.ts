import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import car from "../api/car";
import estoque from "../api/estoque";
import favoritos from "../api/favoritos";
import { carData, carImage, withHead } from "../server/head";
import { seedFromMock } from "../server/vehicles";
import { carMeta, PAGES } from "../src/lib/pages";

const shell = readFileSync("index.html", "utf8");
const [corolla, uno] = seedFromMock();
const data = (html: string) => JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)![1]);

afterEach(() => vi.unstubAllGlobals());

describe("page heads", () => {
  it("index.html carries the home head it declares in PAGES", () => {
    expect(shell).toContain(`<title>${PAGES["/"].title}</title>`);
    expect(shell).toContain(`content="${PAGES["/"].description}"`);
  });
  it("gives each page its own title, address and no leftover from home", () => {
    const html = withHead(shell, { ...PAGES["/estoque"], path: "/estoque" });
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html).toContain("<title>Estoque de carros usados | MM Martins Multimarcas</title>");
    expect(html).toContain('rel="canonical" href="https://mm-ten-blond.vercel.app/estoque"');
    expect(html).not.toContain("hero-poster");
    expect(html).toContain('<div id="root"></div>'); // the drawn opening belongs to the home page only
  });
  it("escapes listing text in the tags and in the data", () => {
    const evil = { ...corolla, modelo: '"><script>alert(1)</script>', descricao: "</script><img src=x onerror=alert(1)> $& $1" };
    const html = withHead(shell, carMeta(evil), carData(evil));
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&quot;&gt;&lt;script&gt;");
    expect(data(html).description).toBe(evil.descricao);
  });
  it("puts only what the listing has in the data", () => {
    expect(carData(corolla)).toMatchObject({ "@type": "Car", mileageFromOdometer: { value: 178207 }, offers: { price: 53000, availability: "https://schema.org/InStock" } });
    const sparse = JSON.parse(JSON.stringify(carData({ ...uno, preco: 0, cor: "", versao: "" })));
    for (const key of ["mileageFromOdometer", "color", "vehicleConfiguration", "image"]) expect(sparse).not.toHaveProperty(key);
    expect(sparse.offers).not.toHaveProperty("price");
    expect(sparse.additionalProperty).toEqual([{ "@type": "PropertyValue", name: "Financiamento", value: "Não é financiado" }]);
    expect(carImage({ ...uno, cartaz: "" })).toBeUndefined(); // the edited photo is never the share image
    expect(carImage(uno)).toBe("/images/cartaz-2.jpg");
    expect(carImage({ ...uno, ano: 2015 })).toBeUndefined(); // a poster made for other facts is not shown
  });
});

describe("lists drawn before the script", () => {
  const get = async (page: { fetch: (r: Request) => Promise<Response> }, path: string) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(shell)));
    return (await page.fetch(new Request(`http://localhost:5182/api/${path}`))).text();
  };
  it("shows the stock the address asks for, first picture early", async () => {
    const all = await get(estoque, "estoque");
    expect(all).toMatch(/<div id="root"><div.*recorte-corolla-2009-480\.webp 480w.*fetchpriority="high"/);
    expect(all.match(/<h2>/g)).toHaveLength(3);
    const fiat = await get(estoque, "estoque?marca=Fiat");
    expect(fiat).toContain("<h2>Uno</h2>");
    expect(fiat).not.toContain("<h2>Corolla</h2>");
    expect(await get(estoque, "estoque?marca=Nada")).not.toContain('class="stock"');
  });
  it("shows the yard in the garage", async () => {
    expect(await get(favoritos, "favoritos")).toMatch(/Sua garagem<\/h1>.*<strong>Corolla<\/strong>/);
  });
});

describe("/veiculo", () => {
  const open = (slug: string) => car.fetch(new Request(`http://localhost:5182/api/car?slug=${slug}`));
  it("leads to the stock when the page itself does not load", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    const res = await open("1-toyota-corolla-2009");
    expect([res.status, res.headers.get("location")]).toEqual([302, "/estoque"]);
  });
  it("answers with the car, or with a real 404", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(shell)));
    const ok = await open("1-toyota-corolla-2009");
    expect(ok.status).toBe(200);
    const html = await ok.text();
    expect(html).toContain("<title>Toyota Corolla 2009, ");
    expect(html).toContain('property="og:image" content="https://mm-ten-blond.vercel.app/images/cartaz-1.jpg"');
    expect(data(html).name).toBe("Toyota Corolla 2009 XEi 1.8");
    expect(html).toMatch(/<div id="root"><article.*recorte-corolla-2009-480\.webp 480w.*<\/article><\/div>/); // the car shows before the script
    const gone = await open("777-nada");
    expect(gone.status).toBe(404);
    expect(await gone.text()).toContain('name="robots" content="noindex"');
  });
});
