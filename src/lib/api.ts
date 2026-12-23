import { useCallback, useEffect, useState } from "react";
import type { Vehicle } from "./vehicle";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers: init.body && !(init.body instanceof Blob) ? { "Content-Type": "application/json", ...init.headers } : init.headers,
  }).catch(() => {
    throw new ApiError("Sem conexão com o site. Confira a internet e tente de novo.", 0);
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? "Algo deu errado. Tente de novo.", res.status);
  return data;
}

let cache: Vehicle[] | null = null;
// The bar and the page ask for the stock at the same time: one request serves both.
let inflight: Promise<Vehicle[]> | null = null;
const fetchVehicles = () =>
  (inflight ??= api<{ vehicles: Vehicle[] }>("/api/vehicles")
    .then((d) => (cache = d.vehicles))
    .finally(() => (inflight = null)));

/** Settles when the stock is here, or did not come. */
export const stockSettled = () => fetchVehicles().then(() => undefined, () => undefined);

export function useVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(cache);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    fetchVehicles()
      .then(setVehicles)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  return { vehicles, error, retry: load, loading: !vehicles && !error };
}
