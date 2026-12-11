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
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? "Algo deu errado. Tente de novo.", res.status);
  return data;
}

let cache: Vehicle[] | null = null;

export function useVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(cache);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api<{ vehicles: Vehicle[] }>("/api/vehicles")
      .then((d) => {
        cache = d.vehicles;
        setVehicles(d.vehicles);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  return { vehicles, error, retry: load, loading: !vehicles && !error };
}
