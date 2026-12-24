import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { installment, simulate } from "../src/lib/finance";
import { claimsKm, statedTerms, tradeTerms } from "../src/lib/terms";
import { applyFilters, filtersToParams, optionCounts, parseFilters, similarCars, waysOut } from "../src/lib/filters";
import { nearestCars } from "../src/lib/search";
import { seedFromMock } from "../server/vehicles";
import { appraisalMessage, EMPTY_APPRAISAL, validateAppraisal } from "../src/lib/appraisal";
import { paintHex, strongestPaint } from "../src/lib/paint";
import { cutSet, posterOf } from "../src/lib/vehicle";
import { opaqueBox } from "../src/lib/cutout";
import { comparePath, MAX_COMPARE, parseIds, parseSaved, toggled } from "../src/lib/saved";
import { shopNow } from "../src/lib/site";
import { bothUrl, MEASURES, winner } from "../src/lib/compare";
import { isIllustrative, missingToPublish } from "../src/lib/vehicle";
import { CAR_X, hop, MIN_GAP, newRoad, stepRoad, type Road } from "../src/lib/road";

const stockPhotos = seedFromMock().flatMap((v) => v.imagens);

describe("financing math", () => {
  it("matches the Price table formula", () => {
    // 10,000 at 2% for 12 months: 945.60 (standard reference value)
    expect(installment(10_000, 2, 12)).toBeCloseTo(945.6, 1);
  });
  it("splits evenly at zero interest and handles edge cases", () => {
    expect(installment(1200, 0, 12)).toBe(100);
    expect(installment(0, 2, 12)).toBe(0);
    expect(installment(1000, 2, 0)).toBe(0);
  });
  it("clamps the down payment to the price", () => {
    const r = simulate(50_000, 80_000, 1.99, 48);
    expect(r.financed).toBe(0);
    expect(r.installment).toBe(0);
    const s = simulate(50_000, 15_000, 1.99, 48);
    expect(s.financed).toBe(35_000);
    expect(s.totalCost).toBeCloseTo(s.installment * 48 + 15_000, 6);
  });
});

describe("financing math, checked month by month", () => {
  it.each([12, 24, 36, 48, 60])("pays the balance down to zero in %i months", (months) => {
    const r = simulate(53_000, 15_900, 1.99, months);
    let balance = r.financed;
    let interest = 0;
    for (let m = 0; m < months; m++) {
      const due = balance * 0.0199;
      interest += due;
      balance += due - r.installment;
    }
    expect(balance).toBeCloseTo(0, 4);
    expect(r.totalInterest).toBeCloseTo(interest, 4);
    expect(r.totalCost).toBeCloseTo(53_000 + interest, 4);
  });
});

describe("paint", () => {
  it("reads the paint inside a longer name and tells close names apart", () => {
    expect(paintHex("PRETO NINJA")).toBe(paintHex("Preto"));
    expect(paintHex("Verde limão")).not.toBe(paintHex("Verde"));
  });
});

describe("cutouts of the first stock", () => {
  it("every one named by the stock exists, in every width the pages ask for", () => {
    for (const v of seedFromMock()) for (const file of cutSet(v.recorte)?.split(", ") ?? []) expect(existsSync(`public${file.split(" ")[0]}`), file).toBe(true);
  });
});

describe("share images of the first stock", () => {
  it("every poster in the repository was drawn for the facts of the seed", () => {
    for (const v of seedFromMock()) {
      expect(posterOf(v), v.modelo).toBe(`/images/cartaz-${v.id}.jpg`); // else: node tools/build-posters.mjs
      expect(existsSync(`public/images/cartaz-${v.id}.jpg`)).toBe(true);
    }
  });
});

describe("cutout sent through the panel", () => {
  const image = (rows: string[]) => rows.flatMap((r) => [...r].flatMap((c) => [0, 0, 0, c === "#" ? 255 : 0]));
  it("finds the car inside its empty margins", () => {
    expect(opaqueBox(image(["....", ".##.", ".#..", "...."]), 4, 4)).toEqual({ x: 1, y: 1, w: 2, h: 2, holes: true });
  });
  it("knows a photo that still has its background, and an empty picture", () => {
    expect(opaqueBox(image(["##", "##"]), 2, 2).holes).toBe(false);
    expect(opaqueBox(image(["..", ".."]), 2, 2).w).toBe(0);
  });
});

describe("footer drive", () => {
  const run = (r: Road, seconds: number, auto: boolean, rnd: () => number) => {
    let hits = 0;
    for (let t = 0; t < seconds; t += 1 / 60) {
      const next = r.obstacles.find((o) => !o.passed);
      if (auto && next && next.x - (r.dist + CAR_X) < 70) r = hop(r);
      const before = r.speed;
      r = stepRoad(r, 1 / 60, rnd);
      if (r.speed < before - 1) hits++;
    }
    return { r, hits };
  };
  it("can be driven for five minutes without touching anything", () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    expect(run(newRoad(), 300, true, rnd).hits).toBe(0);
  });
  it("only slows the car down when it hits something", () => {
    const { r, hits } = run(newRoad(), 20, false, () => 0.5);
    expect(hits).toBeGreaterThan(2);
    expect(r.speed).toBeGreaterThan(0);
  });
  it("ignores a second hop in the air and keeps obstacles apart", () => {
    const air = stepRoad(hop(newRoad()), 0.1);
    expect(hop(air)).toBe(air);
    const xs = air.obstacles.map((o) => o.x);
    expect(Math.min(...xs.slice(1).map((x, i) => x - xs[i]))).toBeGreaterThanOrEqual(MIN_GAP);
  });
});

describe("appraisal", () => {
  const ok = { ...EMPTY_APPRAISAL, nome: "Teste", marca: "Fiat", modelo: "Uno", ano: "2014", km: "90000", cor: "Prata", combustivel: "Flex", cambio: "Manual" };
  it("names every missing field and rejects odd years", () => {
    expect(Object.keys(validateAppraisal(EMPTY_APPRAISAL))).toEqual(["nome", "marca", "modelo", "ano"]);
    expect(validateAppraisal({ ...ok, ano: "1890" }).ano).toBeTruthy();
    expect(validateAppraisal(ok)).toEqual({});
    // What the visitor did not say is not stated as a fact.
    expect(appraisalMessage({ ...EMPTY_APPRAISAL, nome: "Ana" })).not.toMatch(/Combustível|Câmbio/);
  });
  it("writes the WhatsApp message", () => {
    expect(appraisalMessage({ ...ok, objetivo: "Trocar" })).toBe(
      "Olá! Quero dar meu carro na troca.\nNome: Teste\nCarro: Fiat Uno 2014\nKm: 90.000\nCor: Prata\nCombustível: Flex. Câmbio: Manual.\nPosso mandar as fotos por aqui.",
    );
    expect(appraisalMessage({ ...ok, objetivo: "Trocar", por: "Toyota Corolla 2009" })).toMatch(/^Olá! Quero dar meu carro na troca pelo Toyota Corolla 2009\./);
    expect(appraisalMessage({ ...ok, por: "Toyota Corolla 2009" })).toMatch(/^Olá! Quero vender meu carro\./);
  });
});

describe("catalog filters", () => {
  const stock = seedFromMock();

  it("filters by brand, price, year, fuel and transmission", () => {
    const f = parseFilters(new URLSearchParams("marca=Fiat&precoMax=20000"));
    expect(applyFilters(stock, f).map((v) => v.modelo)).toEqual(["Uno"]);
    expect(applyFilters(stock, parseFilters(new URLSearchParams("anoMin=2013"))).map((v) => v.modelo).sort()).toEqual(["Spin", "Uno"]);
    expect(applyFilters(stock, parseFilters(new URLSearchParams("combustivel=Gasolina"))).map((v) => v.modelo)).toEqual(["Freemont"]);
    expect(applyFilters(stock, parseFilters(new URLSearchParams("cambio=Automático"))).length).toBe(2);
  });
  it("sorts and keeps sold cars last", () => {
    const cars = stock.map((v) => (v.modelo === "Uno" ? { ...v, status: "vendido" as const } : v));
    const sorted = applyFilters(cars, parseFilters(new URLSearchParams("ordem=menor-preco")));
    expect(sorted.map((v) => v.preco)).toEqual([31990, 45000, 53000, 65000, 15000]);
  });
  it("round-trips through the URL and ignores junk", () => {
    const f = parseFilters(new URLSearchParams("marca=Fiat,Toyota&precoMin=abc&anoMax=2015&ordem=hack"));
    expect(f).toMatchObject({ marca: ["Fiat", "Toyota"], precoMin: null, anoMax: 2015, ordem: "relevancia" });
    expect(filtersToParams(f).toString()).toBe("marca=Fiat%2CToyota&anoMax=2015");
  });
});

describe("search by text", () => {
  const stock = seedFromMock();
  const find = (query: string, favs?: string[]) => applyFilters(stock, parseFilters(new URLSearchParams(query)), favs).map((v) => v.modelo).sort();
  it("needs every word, in any field, without accents", () => {
    expect(find("q=fiat 2012")).toEqual(["Freemont"]);
    expect(find("q=AUTOMATICO")).toEqual(["Corolla", "Freemont"]);
    expect(find("q=verde limao")).toEqual(["Uno"]);
    expect(find("q=ferrari")).toEqual([]);
    expect(find("q=%20")).toHaveLength(5);
  });
  it("forgives a typing error, but only in words no car has", () => {
    expect(find("q=corola")).toEqual(["Corolla"]);
    expect(find("q=volksvagen")).toEqual(["Fox"]);
    expect(find("q=freemnot")).toEqual(["Freemont"]);
    expect(find("q=2013")).toEqual([]);
    expect(find("q=preto")).toEqual(["Corolla", "Fox"]);
  });
  it("hears words written as they sound, and the short names of the brands", () => {
    expect(find("q=corrola")).toEqual(["Corolla"]);
    for (const q of ["foks", "fóx", "vw", "volks"]) expect(find("q=" + q), q).toEqual(["Fox"]);
    for (const q of ["frimont", "fremont", "friimont"]) expect(find("q=" + q), q).toEqual(["Freemont"]);
    expect(find("q=chevrole")).toEqual(["Spin"]);
    expect(find("q=xevrolet")).toEqual(["Spin"]);
    for (const q of ["moto", "gol", "onix", "caminhonete", "ka"]) expect(find("q=" + q), q).toEqual([]);
  });
  it("answers a wish only from what the listing says, and orders by words of comparison", () => {
    const order = (q: string) => applyFilters(stock, parseFilters(new URLSearchParams("q=" + q))).map((v) => v.modelo);
    expect(order("carro barato")).toEqual(["Uno", "Fox", "Spin", "Corolla", "Freemont"]);
    expect(order("automatico mais barato")).toEqual(["Corolla", "Freemont"]);
    expect(order("menor km")[0]).toBe("Corolla"); // the only one with a number
    expect(order("carro novo")[0]).toBe("Spin");
    expect(find("q=carro para familia")).toEqual(["Freemont", "Spin"]);
    expect(find("q=carro grande")).toEqual(["Freemont", "Spin"]); // the Fox is "espaçoso para um compacto"
    expect(find("q=primeiro carro")).toEqual(["Fox"]);
    expect(find("q=economico")).toEqual(["Uno"]);
    const cvt = stock.map((v) => (v.modelo === "Fox" ? { ...v, cambio: "CVT" } : v));
    for (const f of ["q=automatico", "cambio=Automático"]) expect(applyFilters(cvt, parseFilters(new URLSearchParams(f))).length, f).toBe(3);
  });
  it("always has a way on: the closest cars for sale, sold ones never", () => {
    const cars = stock.map((v) => (v.modelo === "Spin" ? { ...v, status: "vendido" as const } : v));
    expect(nearestCars(cars, "ferrari")).toMatchObject({ close: false });
    expect(nearestCars(cars, "ferrari").cars).toHaveLength(3);
    expect(nearestCars(cars, "fiat automatico ate 20 mil").cars[0].marca).toBe("Fiat");
    expect(nearestCars(cars, "ate 10 mil").cars[0].modelo).toBe("Uno");
    expect(nearestCars(cars, "spin").cars.map((v) => v.modelo)).not.toContain("Spin");
    expect(optionCounts(cars, parseFilters(new URLSearchParams()), "marca").get("Chevrolet")).toBeUndefined();
  });
  it("reads a price or a year limit written in words", () => {
    expect(find("q=carro automático até 60 mil")).toEqual(["Corolla"]);
    expect(find("q=até R$ 32.000")).toEqual(["Fox", "Uno"]);
    expect(find("q=manual a partir de 2014")).toEqual(["Spin", "Uno"]);
    expect(find("q=ate 40")).toEqual(["Fox", "Uno"]);
    for (const q of ["40 mil", "R$ 40.000", "40.000", "40k", "carro por 40 mil", "R$ 40 mil", "R$ 40.000,00"]) expect(find("q=" + encodeURIComponent(q)), q).toEqual(["Fox", "Uno"]);
    expect(find("q=manual 40 mil")).toEqual(["Fox", "Uno"]);
    expect(find("q=a partir de 40 mil")).toEqual(["Corolla", "Freemont", "Spin"]);
    expect(find("q=2012")).toEqual(["Fox", "Freemont"]); // still a year
    expect(find("q=7 lugares")).toEqual(["Freemont"]); // the Spin is a 2017 with 5 seats
  });
  it("counts what each option would show and names the filter that empties the list", () => {
    const f = parseFilters(new URLSearchParams("marca=Volkswagen&cambio=Automático"));
    expect(Object.fromEntries(optionCounts(stock, f, "cambio"))).toEqual({ Manual: 1 });
    expect(waysOut(stock, f).map((w) => [w.label, w.n])).toEqual([["Volkswagen", 2], ["Automático", 1]]);
  });
  it("shows only saved cars when asked, and keeps both in the URL", () => {
    expect(find("favoritos=1", ["2", "gone"])).toEqual(["Uno"]);
    expect(find("favoritos=1")).toEqual([]);
    expect(filtersToParams(parseFilters(new URLSearchParams("favoritos=1&q=uno"))).toString()).toBe("q=uno&favoritos=1");
  });
});

describe("similar cars", () => {
  it("offers the closest ones for sale, never the car itself", () => {
    const stock = seedFromMock();
    const corolla = stock[0];
    expect(similarCars(corolla, stock).map((v) => v.modelo)).toEqual(["Freemont", "Spin", "Fox"]);
    expect(similarCars(corolla, stock.map((v) => ({ ...v, status: "vendido" as const })))).toEqual([]);
  });
});

describe("shop hours", () => {
  const at = (iso: string) => shopNow(new Date(iso + "-03:00")).text;
  it("follows the shop's own week in Guarulhos time", () => {
    expect(at("2026-12-22T10:30")).toBe("Aberta agora, até as 18h");
    expect(at("2026-12-22T08:59")).toBe("Fechada agora. Abre hoje às 9h");
    expect(at("2026-12-22T18:00")).toBe("Fechada agora. Abre amanhã às 9h");
    expect(at("2026-12-26T13:59")).toBe("Aberta agora, até as 14h");
    expect(at("2026-12-26T14:00")).toBe("Fechada agora. Abre segunda às 9h");
    expect(at("2026-12-27T00:10")).toBe("Fechada agora. Abre amanhã às 9h");
  });
});

describe("comparison", () => {
  const [corolla, uno, , fox, freemont] = seedFromMock();
  const said = (url: string) => new URL(url).searchParams.get("text");
  it("names who leads and by how much, and stays quiet when a number is missing or tied", () => {
    expect(winner([corolla, fox], MEASURES.preco)).toEqual({ id: "4", by: expect.stringMatching(/21\.010 a menos$/) });
    expect(winner([corolla, uno, fox], MEASURES.ano)).toEqual({ id: "2", by: "2 anos mais novo" });
    expect(winner([corolla, fox], MEASURES.km)).toBeUndefined();
    expect(winner([fox, freemont], MEASURES.ano)).toBeUndefined();
    expect(winner([corolla], MEASURES.preco)).toBeUndefined();
  });
  it("asks about every car in one message, and for the mileage the listings leave out", () => {
    expect(said(bothUrl([corolla, fox]))).toMatch(/^Olá! Estou entre o Toyota Corolla 2009 \(R\$\s53\.000\) e o Volkswagen Fox 2012 .*Pode me informar a quilometragem do Fox\?$/);
    expect(said(bothUrl([uno, fox, freemont]))).toMatch(/quilometragem do Uno, do Fox e do Freemont\?$/);
  });
  it("opens from an address and drops anything that is not a car id", () => {
    expect(comparePath(["1", "4"])).toBe("/comparar?carros=1,4");
    expect(parseIds("1,4,4,<b>,".split(","))).toEqual(["1", "4"]);
  });
});

describe("saved cars in the browser", () => {
  it("survives junk in storage", () => {
    for (const raw of [null, "", "nope", "null", "[]", '{"favs":"x"}']) expect(parseSaved(raw)).toEqual({ favs: [], compare: [] });
    expect(parseSaved('{"favs":["1","1",2,"<b>"],"compare":["1","2","3","4"]}')).toEqual({ favs: ["1"], compare: ["1", "2", "3"] });
  });
  it("adds, removes and stops at the limit", () => {
    expect(toggled(["1"], "1")).toEqual([]);
    expect(toggled(["1", "2", "3"], "4", MAX_COMPARE)).toEqual(["1", "2", "3"]);
    expect(toggled(["1", "2", "3"], "2", MAX_COMPARE)).toEqual(["1", "3"]);
  });
});

describe("listing rules", () => {
  it("labels the two edited photos and only those", () => {
    const flagged = stockPhotos.filter(isIllustrative);
    expect(flagged).toEqual(["/images/uno-verde-1.jpg", "/images/spin-2017-1.jpg"]);
  });
  it("lists what a draft still needs", () => {
    expect(missingToPublish({ marca: " ", modelo: "", preco: 0, ano: 0, combustivel: "", cambio: "" })).toEqual(["marca", "modelo", "preço", "ano", "combustível", "câmbio"]);
    expect(missingToPublish({ marca: "Fiat", modelo: "Uno", preco: 1, ano: 2014, combustivel: "Flex", cambio: "Manual" })).toEqual([]);
  });
});

describe("trade and financing follow the listing", () => {
  const [corolla, uno, spin] = seedFromMock();
  it("is set from what each text says, and silence is a question", () => {
    expect(statedTerms(corolla)).toBe("Troca só por caminhonete.");
    expect(statedTerms(uno)).toBe("Não é financiado.");
    expect(statedTerms(spin)).toBe("");
    expect(seedFromMock().filter((v) => v.troca === "sim" || v.financia === "sim")).toEqual([]);
    expect(tradeTerms({ ...corolla, troca: "nao" }).button).toBe("");
    expect(tradeTerms({ ...corolla, trocaPor: " " }).said).toBe(""); // a limit with no kind is still a question
  });
  it("puts the limit in the message, and asks when the listing is silent", () => {
    const f = { ...EMPTY_APPRAISAL, objetivo: "Trocar" as const, por: "X" };
    expect(appraisalMessage({ ...f, aceita: "so", so: "caminhonete" })).toContain("só por caminhonete");
    expect(appraisalMessage({ ...f, aceita: "consultar" })).toContain("Vocês aceitam?");
    expect(appraisalMessage({ ...f, aceita: "sim" })).not.toMatch(/aceitam|só por/);
  });
  it("notices praise of the mileage with no number", () => {
    expect(seedFromMock().filter(claimsKm).map((v) => v.modelo)).toEqual(["Freemont"]);
  });
});

describe("first-run import", () => {
  it("keeps every real vehicle and photo path from the mock file", () => {
    const seeded = seedFromMock();
    expect(seeded).toHaveLength(5);
    expect(seeded.every((v) => v.status === "disponivel" && v.imagens.every((p) => p.startsWith("/images/")))).toBe(true);
    expect(seeded.find((v) => v.id === "1")).toMatchObject({ marca: "Toyota", modelo: "Corolla", preco: 53000, km: 178207 });
  });
});

describe("opening car", () => {
  it("is the one whose paint parts from the asphalt, and the first on a tie", () => {
    expect(strongestPaint(seedFromMock())?.modelo).toBe("Uno");
    expect(strongestPaint([{ cor: "Preto", id: 1 }, { cor: "Preto", id: 2 }])?.id).toBe(1);
    expect(strongestPaint([])).toBeUndefined();
  });
});
