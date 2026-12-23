import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { morphHistory } from "./lib/morph";
import "./styles/base.css";
import "./styles/nav.css";
import "./styles/shop.css";
import "./styles/pages.css";
import "./styles/admin.css";

morphHistory();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
