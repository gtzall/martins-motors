import { useSyncExternalStore } from "react";

/** Favourites and the comparison live only in the visitor's browser. */
export const MAX_COMPARE = 3;
const KEY = "mm-salvos";

export type Saved = { favs: string[]; compare: string[] };
const EMPTY: Saved = { favs: [], compare: [] };

/** Well formed car ids only, once each: storage and addresses can hold anything. */
export const parseIds = (list: unknown) => (Array.isArray(list) ? [...new Set(list.filter((x): x is string => typeof x === "string" && /^[a-z0-9]{1,20}$/.test(x)))] : []);

export const comparePath = (ids: string[]) => `/comparar?carros=${ids.join()}`;

/** Whatever is in storage, only well formed car ids come out. */
export function parseSaved(raw: string | null): Saved {
  try {
    const data = JSON.parse(raw ?? "") as Partial<Record<keyof Saved, unknown>> | null;
    return { favs: parseIds(data?.favs), compare: parseIds(data?.compare).slice(0, MAX_COMPARE) };
  } catch {
    return EMPTY;
  }
}

export const toggled = (list: string[], id: string, max = Infinity) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < max ? [...list, id] : list);

let state: Saved | null = null;
const listeners = new Set<() => void>();

function read(): Saved {
  if (state) return state;
  try {
    state = parseSaved(localStorage.getItem(KEY));
  } catch {
    state = EMPTY; // storage blocked: the choices last until the tab closes
  }
  return state;
}

function set(next: Saved) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Same as above.
  }
  listeners.forEach((fn) => fn());
}

export const toggleFav = (id: string) => set({ ...read(), favs: toggled(read().favs, id) });
export const toggleCompare = (id: string) => set({ ...read(), compare: toggled(read().compare, id, MAX_COMPARE) });
export const setCompare = (compare: string[]) => set({ ...read(), compare });

function subscribe(fn: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    state = null;
    fn();
  };
  listeners.add(fn);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export const useSaved = () => useSyncExternalStore(subscribe, read);
