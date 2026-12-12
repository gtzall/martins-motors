import { Link } from "react-router-dom";
import { Hero } from "../components/Hero";
import { LoadError, RowSkeleton, StockHead, StockRow } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { applyFilters, parseFilters } from "../lib/filters";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { useMeta } from "../lib/useMeta";

const SERVICES: { label: string; text: string; to: string; cta: string }[] = [
  { label: "Compra", text: "Carros usados de várias marcas, cada um com fotos reais e ficha completa.", to: "/estoque", cta: "Ver estoque" },
  { label: "Venda", text: "Mande os dados e as fotos do seu carro pelo WhatsApp e a loja avalia.", to: "/avaliacao", cta: "Avaliar meu carro" },
  { label: "Troca", text: "Seu carro pode entrar como parte do pagamento de um carro do estoque.", to: "/avaliacao", cta: "Simular troca" },
  { label: "Pagamento", text: `Até ${BUSINESS.cardInstallments}x no cartão de crédito, ou financiamento sujeito à análise de crédito.`, to: "/financiamento", cta: "Ver tabela de parcelas" },
];

export default function Home() {
  useMeta("MM Martins Multimarcas | Carros usados em Guarulhos", "Loja de carros usados em Guarulhos. Estoque com fotos reais, compra, venda, troca e financiamento em até 18x no cartão.", "/");
  const { vehicles, error, retry } = useVehicles();
  const stock = vehicles ? applyFilters(vehicles, parseFilters(new URLSearchParams())) : [];
  const available = vehicles?.filter((v) => v.status === "disponivel").length ?? null;

  return (
    <>
      <Hero stockCount={available} />

      <section className="sheet wrap" aria-labelledby="stock-title">
        <header className="sheet__side">
          <h2 id="stock-title" className="sheet__label">
            No pátio
          </h2>
          <p className="sheet__count">{available ?? "..."}</p>
          <p className="hint">carros disponíveis agora, com preço à vista.</p>
          <Link to="/estoque" className="link">
            Filtrar o estoque
          </Link>
        </header>
        <div className="sheet__main">
          {error && <LoadError message={error} retry={retry} />}
          <ul className="stock-list" aria-busy={!vehicles}>
            <StockHead />
            {!vehicles && !error && [0, 1, 2].map((i) => <RowSkeleton key={i} />)}
            {stock.map((v) => (
              <StockRow key={v.id} v={v} giant />
            ))}
          </ul>
          {vehicles && stock.length === 0 && <p className="state">O estoque está vazio no momento. Chame no WhatsApp para saber o que está chegando.</p>}
        </div>
      </section>

      <section className="sheet sheet--narrow wrap perforated" aria-label="O que a loja faz">
        <dl className="rows rows--services">
          {SERVICES.map((s) => (
            <div key={s.label} className="rows__row">
              <dt>{s.label}</dt>
              <dd>
                <p>{s.text}</p>
                <Link className="link" to={s.to}>
                  {s.cta}
                </Link>
              </dd>
            </div>
          ))}
          <div className="rows__row">
            <dt>Atendimento</dt>
            <dd>
              <p className="tnum">
                {BUSINESS.hours
                  .filter((h) => h.time !== "Fechado")
                  .map((h) => `${h.days}, ${h.time}`)
                  .join(". ")}
                .
              </p>
              <a className="link" href={whatsappUrl("Olá! Vim pelo site da MM Martins.")} target="_blank" rel="noopener noreferrer">
                WhatsApp {BUSINESS.phoneDisplay}
              </a>
            </dd>
          </div>
        </dl>
      </section>
    </>
  );
}
