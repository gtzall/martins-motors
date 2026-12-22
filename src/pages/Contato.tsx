import { useEffect, useState } from "react";
import { IconWhatsApp } from "../components/Icons";
import { BUSINESS, HELLO_URL, shopNow, whatsappUrl } from "../lib/site";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const FULL = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const FIRST = 8;
const LAST = 19;

/** What people write to a car shop for, already written. */
const REASONS = [
  { label: "Quero ver um carro na loja", text: "Olá! Quero ver um carro que está no site. Podem me mandar a localização e confirmar se ele está no pátio?" },
  { label: "Quero saber do financiamento", text: "Olá! Quero financiar um carro do site. Quais são as condições?" },
  { label: "Quero vender ou trocar o meu", text: "Olá! Quero vender ou dar meu carro na troca. O que vocês precisam saber?" },
  { label: "Procuro um carro que não vi no site", text: "Olá! Não achei no site o carro que procuro. Estou atrás de: " },
];

export default function Contato() {
  useMeta(PAGES["/contato"], "/contato");
  const [now, setNow] = useState(shopNow);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(shopNow()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const at = (h: number) => `${((h - FIRST) / (LAST - FIRST)) * 100}%`;

  return (
    <div className="page wrap">
      <h1 className="page-title">Contato</h1>
      <div className="contact">
        <div className="paper contact__call">
          <p className="contact__now" role="status">
            <span className={now.open ? "is-open" : ""} aria-hidden="true" /> {now.text}
          </p>
          <a className="contact__phone wide tnum" href={HELLO_URL} target="_blank" rel="noopener noreferrer">
            {BUSINESS.phoneDisplay}
          </a>
          <p>
            É WhatsApp e também{" "}
            <a className="link" href={`tel:+${BUSINESS.whatsapp}`}>
              recebe ligação
            </a>
            . A loja fica em {BUSINESS.city}, {BUSINESS.state}.
          </p>
          <h2 className="contact__title">Sobre o que você quer falar?</h2>
          <ul className="contact__reasons">
            {REASONS.map((r) => (
              <li key={r.label}>
                <a href={whatsappUrl(r.text)} target="_blank" rel="noopener noreferrer">
                  <IconWhatsApp size={20} /> {r.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <section className="week" aria-labelledby="horario">
          <h2 id="horario">Horário da semana</h2>
          <ol>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const h = BUSINESS.hours.find((x) => (x.on as readonly number[]).includes(d))!;
              return (
                <li key={d} className={d === now.day ? "is-today" : undefined} aria-current={d === now.day ? "date" : undefined}>
                  <span className="week__day">
                    <span aria-hidden="true">{WEEK[d]}</span>
                    <span className="sr-only">{FULL[d]}</span>
                  </span>
                  <span className="week__lane" aria-hidden="true">
                    {h.from < h.to && <i style={{ left: at(h.from), right: `calc(100% - ${at(h.to)})` }} />}
                    {d === now.day && now.hour > FIRST && now.hour < LAST && <b style={{ left: at(now.hour) }} />}
                  </span>
                  <span className="week__time tnum">{h.time}</span>
                </li>
              );
            })}
          </ol>
          <p>Em feriado, confirme antes. E peça a localização pelo WhatsApp, junto com a resposta sobre o carro que você quer ver: ele pode ter saído do pátio.</p>
        </section>
      </div>
    </div>
  );
}
