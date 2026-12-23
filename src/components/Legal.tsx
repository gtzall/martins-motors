import type { ReactNode } from "react";
import { whatsappUrl } from "../lib/site";
import { IconWhatsApp } from "./Icons";

/** The two legal pages read like a car's sheet: what matters in three facts, then each point on its own line. */
export function Legal({ title, lede, facts, rows, ask }: { title: string; lede: string; facts: [value: string, label: string][]; rows: [title: string, text: ReactNode][]; ask: string }) {
  return (
    <div className="page wrap legal">
      <div className="legal__stage">
        <h1 className="page-title">{title}</h1>
        <p className="legal__lede">{lede}</p>
        <a className="btn btn--soft" href={whatsappUrl(ask)} target="_blank" rel="noopener noreferrer">
          <IconWhatsApp /> Perguntar à loja
        </a>
      </div>
      <div className="sheet legal__sheet">
        <dl className="legal__facts">
          {facts.map(([value, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {rows.map(([name, text]) => (
          <section key={name} className="legal__row">
            <h2>{name}</h2>
            <p>{text}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
