import { randomBytes } from "node:crypto";
import { z } from "zod";
import { mockVehicles } from "../src/mock/vehicleData.js";
import { CAMBIOS, COMBUSTIVEIS, IMAGE_REF, missingToPublish, STATUSES, type Vehicle } from "../src/lib/vehicle.js";
import { ConflictError, getJSON, putJSON } from "./store.js";

const KEY = "vehicles/inventory.json";
const TRASH_DAYS = 30;

type Inventory = { vehicles: Vehicle[]; trash: { vehicle: Vehicle; deletedAt: string }[] };

const text = (max: number) => z.string().trim().max(max);

export const vehicleFields = z.object({
  marca: text(40),
  modelo: text(60),
  versao: text(80),
  ano: z.number().int().min(1950).max(new Date().getFullYear() + 1),
  km: z.number().int().min(0).max(2_000_000).nullable(),
  preco: z.number().int().min(0).max(20_000_000),
  combustivel: z.enum(COMBUSTIVEIS),
  cambio: z.enum(CAMBIOS),
  cor: text(30),
  portas: z.number().int().min(2).max(5),
  destaque: z.boolean(),
  status: z.enum(STATUSES),
  descricao: text(4000),
  opcionais: z.array(text(60).min(1)).max(40),
  imagens: z.array(z.string().regex(IMAGE_REF)).max(30),
});

export const vehiclePatch = vehicleFields.partial().strict();
export type VehiclePatch = z.infer<typeof vehiclePatch>;

/** First run: the real stock in src/mock/vehicleData.js becomes the store's initial content. */
export function seedFromMock(now = new Date().toISOString()): Vehicle[] {
  return mockVehicles.map((m) => ({
    id: m.id,
    marca: m.marca,
    modelo: m.modelo,
    versao: m.versao ?? "",
    ano: m.ano,
    km: typeof m.km === "number" ? m.km : null,
    preco: m.preco,
    combustivel: m.combustivel,
    cambio: m.cambio,
    cor: m.cor ?? "",
    portas: m.portas ?? 4,
    destaque: Boolean(m.destaque),
    status: "disponivel" as const,
    descricao: m.descricao ?? "",
    opcionais: m.opcionais ?? [],
    imagens: m.imagens ?? [],
    createdAt: now,
    updatedAt: now,
  }));
}

async function load(): Promise<Inventory> {
  const inv = await getJSON<Inventory>(KEY);
  if (inv) return inv;
  const seeded: Inventory = { vehicles: seedFromMock(), trash: [] };
  try {
    await putJSON(KEY, seeded, { overwrite: false });
    return seeded;
  } catch (err) {
    if (err instanceof ConflictError) return (await getJSON<Inventory>(KEY)) ?? seeded;
    throw err;
  }
}

async function save(inv: Inventory) {
  const cutoff = Date.now() - TRASH_DAYS * 86_400_000;
  inv.trash = inv.trash.filter((t) => Date.parse(t.deletedAt) > cutoff);
  await putJSON(KEY, inv);
}

export async function listVehicles({ includeDrafts = false } = {}) {
  const { vehicles } = await load();
  return includeDrafts ? vehicles : vehicles.filter((v) => v.status !== "rascunho");
}

export async function createVehicle(): Promise<Vehicle> {
  const inv = await load();
  const now = new Date().toISOString();
  const vehicle: Vehicle = {
    id: randomBytes(5).toString("hex"),
    marca: "",
    modelo: "",
    versao: "",
    ano: new Date().getFullYear(),
    km: null,
    preco: 0,
    combustivel: "Flex",
    cambio: "Manual",
    cor: "",
    portas: 4,
    destaque: false,
    status: "rascunho",
    descricao: "",
    opcionais: [],
    imagens: [],
    createdAt: now,
    updatedAt: now,
  };
  inv.vehicles.unshift(vehicle);
  await save(inv);
  return vehicle;
}

/** A listing without brand, model or price may only exist as a draft. */
export class IncompleteError extends Error {}

export async function updateVehicle(id: string, patch: VehiclePatch): Promise<Vehicle | null> {
  const inv = await load();
  const idx = inv.vehicles.findIndex((v) => v.id === id);
  if (idx < 0) return null;
  const next = { ...inv.vehicles[idx], ...patch, id, updatedAt: new Date().toISOString() };
  const missing = next.status === "rascunho" ? [] : missingToPublish(next);
  if (missing.length) throw new IncompleteError(`Para aparecer no site, falta preencher: ${missing.join(", ")}.`);
  inv.vehicles[idx] = next;
  await save(inv);
  return next;
}

export async function deleteVehicle(id: string): Promise<boolean> {
  const inv = await load();
  const idx = inv.vehicles.findIndex((v) => v.id === id);
  if (idx < 0) return false;
  const [vehicle] = inv.vehicles.splice(idx, 1);
  inv.trash.unshift({ vehicle, deletedAt: new Date().toISOString() });
  await save(inv);
  return true;
}

export async function restoreVehicle(id: string): Promise<Vehicle | null> {
  const inv = await load();
  const idx = inv.trash.findIndex((t) => t.vehicle.id === id);
  if (idx < 0) return null;
  const [{ vehicle }] = inv.trash.splice(idx, 1);
  inv.vehicles.unshift(vehicle);
  await save(inv);
  return vehicle;
}
