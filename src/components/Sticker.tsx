import type { ReactNode } from "react";
import { formatKm, formatPrice } from "../lib/format";
import { paintVars } from "../lib/paint";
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

/** The window sticker: a white die-cut label whose header is printed in the car's own paint. */
export function Sticker({
  brand,
  model,
  cor,
  rows,
  price,
  priceLabel = "Preço à vista",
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
  status?: Vehicle["status"];
  photo?: ReactNode;
  titleAs?: "h1" | "h2" | "p";
  children?: ReactNode;
  className?: string;
}) {
  return (
    <article className={`sticker ${className}`} style={paintVars(cor)}>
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
          {rows.map(([k, val]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>
                {k === "Cor" && cor && <span className="swatch" aria-hidden="true" />}
                {val}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {price != null && (
        <p className="sticker__price">
          <span>{priceLabel}</span>
          <strong>{price > 0 ? formatPrice(price) : "Consultar"}</strong>
        </p>
      )}
      {children}
    </article>
  );
}
