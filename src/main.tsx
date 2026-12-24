import { startTransition, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { stockSettled } from "./lib/api";
import { morphHistory } from "./lib/morph";
import { codeOf, loadCode } from "./lib/pageCode";
import "./styles/base.css";
import "./styles/nav.css";
import "./styles/shop.css";
import "./styles/pages.css";
import "./styles/admin.css";

morphHistory();
const root = document.getElementById("root")!;
/** The drawn screen stays under the app until the app has painted its own pictures: replacing one by the other showed an empty floor in between on a slow phone. */
function handOver() {
  const app = document.createElement("div");
  app.id = "root";
  root.removeAttribute("id");
  root.className = "drawn";
  root.inert = true;
  root.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  root.after(app);
  const signs = ["scroll", "pointerdown", "keydown"] as const;
  const leave = () => {
    root.remove();
    signs.forEach((s) => window.removeEventListener(s, leave));
  };
  signs.forEach((s) => window.addEventListener(s, leave, { passive: true }));
  new MutationObserver((_, seen) => {
    seen.disconnect();
    window.setTimeout(leave, 900);
  }).observe(app, { childList: true });
  return app;
}
const start = () =>
  // As a transition the first render gives way to a finger that is already scrolling the drawn page.
  startTransition(() =>
    createRoot(root.querySelector(".show, .stock, .vehicle") ? handOver() : root).render(
      <StrictMode>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </StrictMode>,
    ),
  );
// A first screen that came drawn stays until the app can show the same cars, instead of giving way to empty boxes. Not for long: a slow answer has its own message.
const drawn = root.childElementCount ? loadCode(codeOf(location.pathname)) : undefined;
// The far sections, left out of the first layout.
window.addEventListener("load", () => setTimeout(() => document.documentElement.classList.add("is-settled"), 3000));
if (drawn) void Promise.race([Promise.allSettled([drawn, /^\/(estoque|favoritos|veiculo)/.test(location.pathname) && stockSettled()]), new Promise((done) => setTimeout(done, 4000))]).then(start);
else start();
