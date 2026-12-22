import { useEffect } from "react";
import { fullTitle, type PageMeta } from "./pages";
import { SITE_URL } from "./site";

function setTag(selector: string, attr: string, value: string, create: () => HTMLElement) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

/** Per-page title, description, canonical, robots and Open Graph tags. */
export function useMeta({ title, description, noindex }: PageMeta, path = location.pathname) {
  useEffect(() => {
    const full = fullTitle(title);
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
    if (noindex) meta("robots", "noindex");
    else document.head.querySelector('meta[name="robots"]')?.remove();
  }, [title, description, noindex, path]);
}
