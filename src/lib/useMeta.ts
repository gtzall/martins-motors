import { useEffect } from "react";
import { SITE_URL } from "./site";

function setTag(selector: string, attr: string, value: string, create: () => HTMLElement) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

/** Per-page title, description, canonical and Open Graph tags. */
export function useMeta(title: string, description: string, path = location.pathname) {
  useEffect(() => {
    const full = title.includes("Martins") ? title : `${title} | MM Martins Multimarcas`;
    document.title = full;
    const meta = (name: string, value: string, prop = false) =>
      setTag(`meta[${prop ? "property" : "name"}="${name}"]`, "content", value, () => {
        const m = document.createElement("meta");
        m.setAttribute(prop ? "property" : "name", name);
        return m;
      });
    meta("description", description);
    meta("og:title", full, true);
    meta("og:description", description, true);
    meta("og:url", SITE_URL + path, true);
    setTag('link[rel="canonical"]', "href", SITE_URL + path, () => {
      const l = document.createElement("link");
      l.rel = "canonical";
      return l;
    });
  }, [title, description, path]);
}
