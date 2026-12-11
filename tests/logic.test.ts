import { describe, expect, it } from "vitest";
import { installment, simulate } from "../src/lib/finance";
import { applyFilters, filtersToParams, parseFilters } from "../src/lib/filters";
import { seedFromMock } from "../server/vehicles";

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

describe("first-run import", () => {
  it("keeps every real vehicle and photo path from the mock file", () => {
    const seeded = seedFromMock();
    expect(seeded).toHaveLength(5);
    expect(seeded.every((v) => v.status === "disponivel" && v.imagens.every((p) => p.startsWith("/images/")))).toBe(true);
    expect(seeded.find((v) => v.id === "1")).toMatchObject({ marca: "Toyota", modelo: "Corolla", preco: 53000, km: 178207 });
  });
});
