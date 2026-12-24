import { useEffect, useReducer, useState } from "react";
import { useLocation, type Location } from "react-router-dom";
import { codeOf, loadCode } from "./pageCode";

const RELOADED = "mm-recarregou";
const answers = () => fetch("/robots.txt", { method: "HEAD", cache: "no-store" }).then((r) => r.ok, () => false);

/** Opens the address again from the server, once: after a new version is published, the old page files are gone. False when that was already tried. */
function reloadOnce() {
  try {
    if (sessionStorage.getItem(RELOADED) === location.href) return false;
    sessionStorage.setItem(RELOADED, location.href);
  } catch {
    return false; // without storage a second failure would go round forever
  }
  location.reload();
  return true;
}

export type Trouble = "slow" | "offline" | "lost";

/** Which page to show. Until the code of the asked page is here, the page being read stays, and `trouble` says why the other did not open. */
export function usePage() {
  const asked = useLocation();
  const code = codeOf(asked.pathname);
  const [shown, setShown] = useState<Location | null>(code.ready ? asked : null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [tries, retry] = useReducer((n: number) => n + 1, 0);
  const [, arrive] = useReducer((n: number) => n + 1, 0);
  const waiting = !code.ready;

  if (code.ready && shown !== asked) setShown(asked);
  if (code.ready && trouble) setTrouble(null);

  useEffect(() => {
    if (!waiting) {
      try {
        sessionStorage.removeItem(RELOADED);
      } catch {
        // Nothing was stored either.
      }
      return;
    }
    let here = true;
    let again = 0;
    const slow = window.setTimeout(() => setTrouble((t) => t ?? "slow"), 6000);
    loadCode(code).then(
      () => here && arrive(),
      async () => {
        const reached = await answers();
        if (!here || (reached && reloadOnce())) return;
        window.clearTimeout(slow);
        setTrouble(reached ? "lost" : "offline");
        // Some phones never announce that the signal is back.
        if (!reached) again = window.setTimeout(retry, 5000);
      },
    );
    window.addEventListener("online", retry);
    return () => {
      here = false;
      window.clearTimeout(slow);
      window.clearTimeout(again);
      window.removeEventListener("online", retry);
    };
  }, [code, waiting, tries]);

  return { asked, here: code.ready ? asked : shown, code, trouble: waiting ? trouble : null, waiting, retry };
}
