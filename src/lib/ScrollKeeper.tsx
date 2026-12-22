import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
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
export function ScrollKeeper() {
  const { key, pathname } = useLocation();
  const how = useNavigationType();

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
    here = key;
    // A filter replaces the address of the same page and must not move it.
    const stop = how === "REPLACE" ? undefined : reach(how === "POP" ? (spots[key] ?? 0) : 0);
    pageArrived();
    return stop;
  }, [key, pathname, how]);
  return null;
}
