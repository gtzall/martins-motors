import { randomBytes } from "node:crypto";
import { z } from "zod";
import { mockVehicles } from "../src/mock/vehicleData.js";
import { CAMBIOS, COMBUSTIVEIS, FINANCIAS, IMAGE_REF, missingToPublish, STATUSES, TROCAS, type Vehicle } from "../src/lib/vehicle.js";
import { ConflictError, getJSON, putJSON, updateJSON } from "./store.js";

const KEY = "vehicles/inventory.json";
const TRASH_DAYS = 30;

type Inventory = { vehicles: Vehicle[]; trash: { vehicle: Vehicle; deletedAt: string }[] };

const text = (max: number) => z.string().trim().max(max);

export const vehicleFields = z.object({
  marca: text(40),
  modelo: text(60),
  versao: text(80),
  // Empty (0 or "") is what a new draft has: a fact nobody chose is never shown as one.
  ano: z.union([z.literal(0), z.number().int().min(1950).max(new Date().getFullYear() + 1)]),
  km: z.number().int().min(0).max(2_000_000).nullable(),
  preco: z.number().int().min(0).max(20_000_000),
  combustivel: z.enum(["", ...COMBUSTIVEIS]),
  cambio: z.enum(["", ...CAMBIOS]),
  cor: text(30),
  portas: z.union([z.literal(0), z.number().int().min(2).max(5)]),
  destaque: z.boolean(),
  status: z.enum(STATUSES),
  troca: z.enum(TROCAS),
  trocaPor: text(40),
  financia: z.enum(FINANCIAS),
  descricao: text(4000),
  opcionais: z.array(text(60).min(1)).max(40),
  imagens: z.array(z.string().regex(IMAGE_REF)).max(30),
  recorte: z.union([z.literal(""), z.string().regex(IMAGE_REF)]),
  cartaz: z.union([z.literal(""), z.string().refine((s) => /^[^#]+#[a-z0-9]{1,13}$/.test(s) && IMAGE_REF.test(s.split("#")[0]))]),
});

export const vehiclePatch = vehicleFields.partial().strict();
export type VehiclePatch = z.infer<typeof vehiclePatch>;

/** Cutouts of the first stock, by the photo each listing opens with (tools/build-cutouts.mjs). */
const CUTOUTS: Record<string, string> = {
  "/images/corolla-2009-1.jpg": "/images/recorte-corolla-2009.webp",
  "/images/fox-2012-1.jpg": "/images/recorte-fox-2012.webp",
  "/images/fox-2012-2.jpg": "/images/recorte-fox-2012.webp",
  "/images/freemont-2012-1.jpeg": "/images/recorte-freemont-2012.webp",
};
/** The photos of these two cut the front of the car off, so their cutouts were withdrawn. Stock saved before that still names them. */
const WITHDRAWN = new Set(["/images/recorte-spin-2017.webp", "/images/recorte-uno-2014.webp"]);
/** Share images of the first stock (tools/build-posters.mjs), by listing: the key of the facts each one shows. */
const POSTERS: Record<string, string> = {
  "1": "1cmfarn",
  "2": "14ow6ga",
  "3": "1k87ufs",
  "4": "gj8xn0",
  "5": "179cqby",
};
const posterFor = (id: string) => (POSTERS[id] ? `/images/cartaz-${id}.jpg#${POSTERS[id]}` : "");
type Seeded = Partial<Pick<Vehicle, "troca" | "trocaPor" | "financia">>;
const termsOf = (m: object): Pick<Vehicle, "troca" | "trocaPor" | "financia"> => {
  const { troca = "consultar", trocaPor = "", financia = "consultar" } = m as Seeded;
  return { troca, trocaPor, financia };
};
/** Listings saved before cutouts and terms existed lack those fields. The first stock takes them from its own text, while that text is unchanged. */
const complete = (v: Vehicle): Vehicle => {
  const first = mockVehicles.find((m) => m.id === v.id && m.descricao === v.descricao);
  return {
    ...termsOf(first ?? {}),
    ...v,
    // The first import called the black Fox and the white Freemont "Prata". The shop confirmed both colours.
    cor: first && v.cor === "Prata" ? first.cor : v.cor,
    recorte: WITHDRAWN.has(v.recorte) ? "" : (v.recorte ?? CUTOUTS[v.imagens[0]] ?? ""),
    // A shipped poster is replaced with each version of the site, so its key is the one shipped with it.
    cartaz: v.cartaz && !v.cartaz.startsWith("/images/") ? v.cartaz : posterFor(v.id),
  };
};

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
    ...termsOf(m),
    descricao: m.descricao ?? "",
    opcionais: m.opcionais ?? [],
    imagens: m.imagens ?? [],
    recorte: CUTOUTS[m.imagens?.[0]] ?? "",
    cartaz: posterFor(m.id),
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

/** Every change reads the newest stock and writes on top of it, so two open panels never erase each other. */
async function edit<R>(change: (inv: Inventory) => R): Promise<R> {
  let result!: R;
  await updateJSON<Inventory>(KEY, (stored) => {
    const inv = stored ?? { vehicles: seedFromMock(), trash: [] };
    result = change(inv);
    const cutoff = Date.now() - TRASH_DAYS * 86_400_000;
    inv.trash = inv.trash.filter((t) => Date.parse(t.deletedAt) > cutoff);
    return inv;
  });
  return result;
}

export async function listVehicles({ includeDrafts = false } = {}) {
  const vehicles = (await load()).vehicles.map(complete);
  return includeDrafts ? vehicles : vehicles.filter((v) => v.status !== "rascunho");
}

export async function createVehicle(): Promise<Vehicle> {
  const now = new Date().toISOString();
  const vehicle: Vehicle = {
    id: randomBytes(5).toString("hex"),
    marca: "",
    modelo: "",
    versao: "",
    ano: 0,
    km: null,
    preco: 0,
    combustivel: "",
    cambio: "",
    cor: "",
    portas: 0,
    destaque: false,
    status: "rascunho",
    ...termsOf({}),
    descricao: "",
    opcionais: [],
    imagens: [],
    recorte: "",
    cartaz: "",
    createdAt: now,
    updatedAt: now,
  };
  await edit((inv) => inv.vehicles.unshift(vehicle));
  return vehicle;
}

/** A listing without brand, model, price, year, fuel or gearbox may only exist as a draft. */
export class IncompleteError extends Error {}

export function updateVehicle(id: string, patch: VehiclePatch): Promise<Vehicle | null> {
  return edit((inv) => {
    const idx = inv.vehicles.findIndex((v) => v.id === id);
    if (idx < 0) return null;
    const next = { ...complete(inv.vehicles[idx]), ...patch, id, updatedAt: new Date().toISOString() };
    const missing = next.status === "rascunho" ? [] : missingToPublish(next);
    if (missing.length) throw new IncompleteError(`Para aparecer no site, falta preencher: ${missing.join(", ")}.`);
    return (inv.vehicles[idx] = next);
  });
}

export function deleteVehicle(id: string): Promise<boolean> {
  return edit((inv) => {
    const idx = inv.vehicles.findIndex((v) => v.id === id);
    if (idx < 0) return false;
    const [vehicle] = inv.vehicles.splice(idx, 1);
    inv.trash.unshift({ vehicle, deletedAt: new Date().toISOString() });
    return true;
  });
}

export function restoreVehicle(id: string): Promise<Vehicle | null> {
  return edit((inv) => {
    const idx = inv.trash.findIndex((t) => t.vehicle.id === id);
    if (idx < 0) return null;
    const [{ vehicle }] = inv.trash.splice(idx, 1);
    inv.vehicles.unshift(vehicle);
    return complete(vehicle);
  });
}

/** What was removed in the last days and can still come back. */
export async function listTrash() {
  const cutoff = Date.now() - TRASH_DAYS * 86_400_000;
  return (await load()).trash.filter((t) => Date.parse(t.deletedAt) > cutoff);
}
