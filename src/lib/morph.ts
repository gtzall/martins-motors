import type { MouseEvent } from "react";
import { useNavigate, type NavigateOptions, type To } from "react-router-dom";

/** Photos marked data-car="id" stand for the same car on every page, so on a page change the photo travels instead of the page cutting. */
let arrived: (() => void) | null = null;
let morphing = false;
/** While photos travel, lists put their items straight in place. */
export const isMorphing = () => morphing;
/** Called by the scroll keeper once the next page is in the document, at its scroll position. */
export const pageArrived = () => arrived?.();

const onScreen = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
};

function tag(only?: string[]) {
  const names = new Set<string>();
  const tagged: HTMLElement[] = [];
  for (const el of document.querySelectorAll<HTMLElement>("[data-car]")) {
    const id = el.dataset.car!;
    if ((only && !only.includes(id)) || names.has(id) || !onScreen(el)) continue;
    names.add(id);
    el.style.viewTransitionName = `car-${id}`;
    tagged.push(el);
  }
  return () => tagged.forEach((el) => (el.style.viewTransitionName = ""));
}

const canMorph = () => "startViewTransition" in document && !matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs `change` with the photos of `only` (or of every car on screen) moving from their old place to the new one. */
export function morph(change: () => void | Promise<void>, only?: string[]) {
  if (!canMorph()) return void change();
  let clear = tag(only);
  const skip = () => t.skipTransition(); // a tap in the middle is an order, not something to wait for
  const t = document.startViewTransition(async () => {
    clear();
    morphing = true;
    try {
      await change();
    } finally {
      morphing = false;
    }
    clear = tag(only);
  });
  window.addEventListener("pointerdown", skip, { once: true });
  t.ready.catch(() => undefined);
  t.finished
    .catch(() => undefined)
    .finally(() => {
      clear();
      window.removeEventListener("pointerdown", skip);
    });
}

/** A change inside the page. The wait is a timer: the browser holds animation frames back while it prepares the move. */
export const morphHere = (change: () => void) =>
  morph(() => {
    change();
    return new Promise<void>((done) => window.setTimeout(done, 40));
  });

/** navigate() whose promise ends when the next page is on screen, or after a second if it never comes. */
const settled = (go: () => void) =>
  new Promise<void>((done) => {
    const timer = window.setTimeout(finish, 1000);
    function finish() {
      window.clearTimeout(timer);
      arrived = null;
      done();
    }
    arrived = finish;
    go();
  });

/** The browser's own Back and Forward move the photos too. Call before the router starts: the router hears of the change only when the old page has been photographed. */
export function morphHistory() {
  window.addEventListener("popstate", (e) => {
    if (morphing || (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition || !canMorph()) return;
    e.stopImmediatePropagation();
    morph(() => settled(() => window.dispatchEvent(new PopStateEvent("popstate", { state: e.state }))));
  });
}

export function useMorph() {
  const navigate = useNavigate();
  const go = (to: To | number, only?: string[], options?: NavigateOptions) => morph(() => settled(() => void (typeof to === "number" ? navigate(to) : navigate(to, options))), only);
  /** For links: new tabs and modified clicks stay with the browser. */
  const onLink = (to: To | number, only?: string[], options?: NavigateOptions) => (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(to, only, options);
  };
  return { go, onLink };
}
