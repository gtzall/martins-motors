import { StrictMode } from "react";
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
const start = () =>
  createRoot(root).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );
// A first screen that came drawn stays until the app can show the same cars, instead of giving way to empty boxes. Not for long: a slow answer has its own message.
const drawn = root.childElementCount ? loadCode(codeOf(location.pathname)) : undefined;
if (drawn) void Promise.race([Promise.allSettled([drawn, /^\/(estoque|favoritos|veiculo)/.test(location.pathname) && stockSettled()]), new Promise((done) => setTimeout(done, 4000))]).then(start);
else start();
