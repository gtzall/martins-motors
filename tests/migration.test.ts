import { expect, it } from "vitest";
import { posterOf, type Vehicle } from "../src/lib/vehicle";
import { putJSON } from "../server/store";
import { listVehicles, seedFromMock } from "../server/vehicles";

it("fills the terms of listings saved before the fields existed, only while their text is the one the terms came from", async () => {
  const old: Partial<Vehicle>[] = seedFromMock();
  for (const v of old) for (const key of ["troca", "trocaPor", "financia"] as const) delete v[key];
  old[4] = { ...old[4], cor: "Prata", cartaz: "/images/cartaz-5.jpg#velho" };
  old[1].descricao = "Texto novo da loja";
  await putJSON("vehicles/inventory.json", { vehicles: old, trash: [] }, { overwrite: true });
  const [corolla, uno, , , freemont] = await listVehicles();
  expect(freemont.cor).toBe("Branco"); // confirmed by the shop
  expect(posterOf(freemont)).toBe("/images/cartaz-5.jpg");
  expect(corolla).toMatchObject({ troca: "so", trocaPor: "caminhonete", financia: "consultar" });
  expect(uno).toMatchObject({ troca: "consultar", financia: "consultar" });
});
