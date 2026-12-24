import type { ComponentType } from "react";
import { matchPath } from "react-router-dom";

/** A page in a file of its own. `ready` is its component once the file is here, so an open page never gives way to an empty one. */
export type PageCode = { path: string; name: string; get: () => Promise<{ default: ComponentType }>; ready?: ComponentType; coming?: Promise<void> };

const page = (path: string, name: string, get: PageCode["get"]): PageCode => ({ path, name, get });

export const PAGE_CODE: PageCode[] = [
  page("/", "O início", () => import("../pages/Home")),
  page("/estoque", "O estoque", () => import("../pages/Estoque")),
  page("/veiculo/:slug", "A página do carro", () => import("../pages/Veiculo")),
  page("/comparar", "A comparação", () => import("../pages/Comparar")),
  page("/favoritos", "A garagem", () => import("../pages/Favoritos")),
  page("/financiamento", "Financiamento", () => import("../pages/Financiamento")),
  page("/avaliacao", "Venda o seu", () => import("../pages/Avaliacao")),
  page("/contato", "Contato", () => import("../pages/Contato")),
  page("/privacidade", "Privacidade", () => import("../pages/Privacidade")),
  page("/termos", "Termos de uso", () => import("../pages/Termos")),
  page("/admin", "O painel", () => import("../pages/Admin")),
  page("*", "Esta página", () => import("../pages/NotFound")),
];

export const codeOf = (pathname: string) => PAGE_CODE.find((p) => matchPath(p.path, pathname)) ?? PAGE_CODE[PAGE_CODE.length - 1];

export const loadCode = (p: PageCode): Promise<void> =>
  p.ready
    ? Promise.resolve()
    : (p.coming ??= p
        .get()
        .then((m) => void (p.ready = m.default))
        .finally(() => (p.coming = undefined)));

/** Fetches the pages a visitor may open next, one after the other. The panel belongs to the shop, so visitors never pay for it. */
export async function loadAhead() {
  const link = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (link?.saveData || (link?.effectiveType && link.effectiveType !== "4g")) return;
  const cars = codeOf("/veiculo/0"); // where most first taps go
  for (const p of [cars, ...PAGE_CODE]) if (p.path !== "/admin") await loadCode(p).catch(() => undefined);
}
