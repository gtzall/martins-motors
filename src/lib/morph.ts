import type { MouseEvent } from "react";
import { resolvePath, useNavigate, type NavigateOptions, type To } from "react-router-dom";
import { codeOf, loadCode } from "./pageCode";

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
  let address = location.pathname + location.search;
  // The address before each change, so that a step to a place of the same page is known for what it is.
  for (const name of ["pushState", "replaceState"] as const) {
    const real = history[name].bind(history);
    history[name] = (...args) => {
      real(...args);
      address = location.pathname + location.search;
    };
  }
  window.addEventListener("popstate", (e) => {
    const before = address;
    address = location.pathname + location.search;
    // A place on the same page, or a page still on its way: nothing travels, and the screen must not wait.
    if (before === address || !codeOf(location.pathname).ready) return;
    if (morphing || (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition || !canMorph()) return;
    e.stopImmediatePropagation();
    morph(() => settled(() => window.dispatchEvent(new PopStateEvent("popstate", { state: e.state }))));
  });
}

/** The last thing asked for wins over one that was still waiting for its page. */
let order = 0;

export function useMorph() {
  const navigate = useNavigate();
  const go = (to: To | number, only?: string[], options?: NavigateOptions) => {
    if (typeof to === "number") return void navigate(to); // Back: morphHistory moves the photos
    const page = codeOf(resolvePath(to).pathname);
    const mine = ++order;
    const leave = () => {
      if (mine !== order) return;
      if (!page.ready) return void navigate(to, options); // the page being read stays until the next one is here
      morph(() => settled(() => void navigate(to, options)), only);
    };
    if (page.ready) return leave();
    // The file is usually a moment away. Waiting for it lets the photo travel on the first tap too.
    void Promise.race([loadCode(page).catch(() => undefined), new Promise((done) => setTimeout(done, 500))]).then(leave);
  };
  /** For links: new tabs and modified clicks stay with the browser. */
  const onLink = (to: To | number, only?: string[], options?: NavigateOptions) => (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(to, only, options);
  };
  return { go, onLink };
}
