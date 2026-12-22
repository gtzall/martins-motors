import { expect, it } from "vitest";
import type { Vehicle } from "../src/lib/vehicle";
import { putJSON } from "../server/store";
import { listVehicles, seedFromMock } from "../server/vehicles";

it("fills the terms of listings saved before the fields existed, only while their text is the one the terms came from", async () => {
  const old: Partial<Vehicle>[] = seedFromMock();
  for (const v of old) for (const key of ["troca", "trocaPor", "financia"] as const) delete v[key];
  old[1].descricao = "Texto novo da loja";
  await putJSON("vehicles/inventory.json", { vehicles: old, trash: [] }, { overwrite: true });
  const [corolla, uno] = await listVehicles();
  expect(corolla).toMatchObject({ troca: "so", trocaPor: "caminhonete", financia: "consultar" });
  expect(uno).toMatchObject({ troca: "consultar", financia: "consultar" });
});
