import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { formatKm, formatPrice } from "../lib/format";
import { paintVars } from "../lib/paint";
import { Count } from "./Count";
import { Ask } from "./VehicleCard";
import { STATUS_LABEL, type Vehicle } from "../lib/vehicle";

type Facts = Pick<Vehicle, "marca" | "modelo" | "versao" | "ano" | "km" | "cambio" | "combustivel" | "cor">;

export function factRows(v: Facts, extra: [string, string][] = []): [string, string][] {
  return [
    ["Versão", v.versao || "Consultar"],
    ["Ano", v.ano ? String(v.ano) : "Consultar"],
    ["Quilometragem", formatKm(v.km)],
    ["Câmbio", v.cambio],
    ["Combustível", v.combustivel],
    ["Cor", v.cor || "Consultar"],
    ...extra,
  ];
}

/** How each missing value reads inside "Pode me informar ... do carro?". */
const WHAT: Record<string, string> = { Versão: "a versão", Ano: "o ano", Quilometragem: "a quilometragem", Cor: "a cor" };

/** The window sticker: a white die-cut label whose header is printed in the car's own paint. */
export function Sticker({
  brand,
  model,
  cor,
  rows,
  price,
  priceLabel = "Preço à vista",
  askFor,
  status,
  photo,
  titleAs: Title = "h2",
  children,
  className = "",
}: {
  brand: string;
  model: string;
  cor: string;
  rows: [string, string][];
  price?: number;
  priceLabel?: string;
  /** Name of a listed car: missing values become a WhatsApp question about it. */
  askFor?: string;
  status?: Vehicle["status"];
  photo?: ReactNode;
  titleAs?: "h1" | "h2" | "p";
  children?: ReactNode;
  className?: string;
}) {
  // Rows print in once, top to bottom, the first time the sticker is seen.
  const ref = useRef<HTMLElement>(null);
  const [print, setPrint] = useState<"" | "is-pending" | "is-printed">("");
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPrint("is-pending");
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      requestAnimationFrame(() => setPrint("is-printed"));
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <article ref={ref} className={`sticker ${print} ${className}`} style={paintVars(cor)}>
      <header className="sticker__head">
        <Title className="sticker__title">
          <span className="sticker__brand">{brand}</span> <span className="sticker__model">{model}</span>
        </Title>
        {photo}
      </header>
      <table className="facts">
        <caption className="sr-only">Ficha de {brand} {model}</caption>
        <tbody>
          {status && status !== "disponivel" && (
            <tr className="facts__status">
              <th scope="row">Situação</th>
              <td>{STATUS_LABEL[status]}</td>
            </tr>
          )}
          {rows.map(([k, val], i) => (
            <tr key={k} style={{ "--row": i } as CSSProperties}>
              <th scope="row">{k}</th>
              <td>
                {k === "Cor" && cor && <span className="swatch" aria-hidden="true" />}
                {val === "Consultar" && askFor && WHAT[k] ? <Ask what={WHAT[k]} car={askFor} /> : k === "Ano" || k === "Quilometragem" ? <Count text={val} /> : val}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {price != null && (
        <p className="sticker__price">
          <span>{priceLabel}</span>
          <strong>{price > 0 ? <Count text={formatPrice(price)} /> : askFor ? <Ask what="o preço" car={askFor} /> : "Consultar"}</strong>
        </p>
      )}
      {children}
    </article>
  );
}
