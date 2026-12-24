import { useCallback, useEffect, useSyncExternalStore } from "react";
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

type Stock = { vehicles: Vehicle[] | null; error: string | null; /** When the shop last answered. */ at: number };
let stock: Stock = { vehicles: null, error: null, at: 0 };
let text = "";
const listeners = new Set<() => void>();
const put = (next: Partial<Stock>) => {
  stock = { ...stock, ...next };
  listeners.forEach((fn) => fn());
};

// The bar and the page read the same stock, so their numbers always agree: one request serves both.
let inflight: Promise<void> | null = null;
const fetchVehicles = () =>
  (inflight ??= api<{ vehicles: Vehicle[] }>("/api/vehicles")
    .then(({ vehicles }) => {
      const now = JSON.stringify(vehicles);
      // The same answer keeps the same list, so no page is drawn twice for nothing.
      put({ vehicles: now === text ? stock.vehicles : vehicles, error: null, at: Date.now() });
      text = now;
    })
    .catch((e: Error) => put({ error: e.message }))
    .finally(() => (inflight = null)));

/** Settles when the stock is here, or did not come. */
export const stockSettled = () => fetchVehicles();

/** After a failure the stock is asked for again, by itself. */
export function keepStockFresh() {
  const again = () => void (stock.error && fetchVehicles());
  const timer = window.setInterval(again, 8000);
  window.addEventListener("online", again);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("online", again);
  };
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export function useVehicles() {
  const { vehicles, error, at } = useSyncExternalStore(subscribe, () => stock);
  useEffect(() => void fetchVehicles(), []);
  const retry = useCallback(() => {
    put({ error: null });
    void fetchVehicles();
  }, []);
  // Cars already here stay on every page without a connection. What is said then is how old they are.
  const stale = vehicles && error ? new Date(at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  return { vehicles, error: vehicles ? null : error, stale, retry, loading: !vehicles && !error };
}
