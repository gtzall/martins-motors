import { useLayoutEffect, useRef } from "react";
import { useNavigationType, type Location } from "react-router-dom";
import { pageArrived } from "./morph";

const KEY = "mm-rolagem";
const spots: Record<string, number> = (() => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
})();
let here = "";
/** A link or a typed address opens at the top; only a refresh or the browser's own back has a place to return to. */
let fresh = !["reload", "back_forward"].includes((performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type ?? "");

/** Scrolls to a place the page may not be tall enough for yet, and gives up as soon as the visitor scrolls. */
function reach(y: number) {
  window.scrollTo(0, y);
  if (!y || Math.abs(window.scrollY - y) < 2) return () => undefined;
  const ro = new ResizeObserver(() => {
    window.scrollTo(0, y);
    if (Math.abs(window.scrollY - y) < 2) stop();
  });
  const events = ["wheel", "touchstart", "keydown"] as const;
  const timer = window.setTimeout(() => stop(), 4000);
  const stop = () => {
    ro.disconnect();
    window.clearTimeout(timer);
    events.forEach((e) => window.removeEventListener(e, stop));
  };
  events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
  ro.observe(document.body);
  return stop;
}

/** A new page opens at the top; back and refresh return to where the visitor was. */
export function ScrollKeeper({ at: { key, pathname, search, hash } }: { at: Location }) {
  // The first page of a visit has no key of its own, so its address stands for it.
  const spot = key === "default" ? pathname + search : key;
  const how = useNavigationType();
  const address = useRef("");

  useLayoutEffect(() => {
    history.scrollRestoration = "manual";
    const note = () => (spots[here] = Math.round(window.scrollY));
    const store = () => {
      try {
        sessionStorage.setItem(KEY, JSON.stringify(spots));
      } catch {
        // Without storage only a refresh loses the place.
      }
    };
    window.addEventListener("scroll", note, { passive: true });
    window.addEventListener("pagehide", store);
    return () => {
      window.removeEventListener("scroll", note);
      window.removeEventListener("pagehide", store);
    };
  }, []);

  useLayoutEffect(() => {
    here = spot;
    const same = address.current === pathname + search;
    address.current = pathname + search;
    if (same && hash) return pageArrived(); // a place on the page already open: the browser goes there
    // A filter replaces the address of the same page and must not move it.
    // A visit starts where it is: whoever already scrolled the drawn page is not pulled back up.
    const stop = how === "REPLACE" || (fresh && how === "POP") ? undefined : reach(how === "POP" && !fresh ? (spots[spot] ?? 0) : 0);
    fresh = false;
    pageArrived();
    return stop;
  }, [spot, how, pathname, search, hash]);
  return null;
}
