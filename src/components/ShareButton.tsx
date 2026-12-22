import { useState } from "react";
import { IconShare } from "./Icons";

/** The phone's own share sheet when there is one, otherwise the link goes to the clipboard. */
export function ShareButton({ title, path = location.pathname }: { title: string; path?: string }) {
  const [note, setNote] = useState("");
  const share = async () => {
    const url = location.origin + path;
    if (navigator.share) return navigator.share({ title, url }).catch(() => undefined); // closing the sheet is not an error
    const ok = await navigator.clipboard.writeText(url).then(() => true, () => false);
    setNote(ok ? "Link copiado" : "Copie o link da barra do navegador");
    window.setTimeout(() => setNote(""), 4000);
  };
  return (
    <button type="button" className="chip" onClick={share}>
      <IconShare size={18} />
      <span role="status">{note || "Compartilhar"}</span>
    </button>
  );
}
