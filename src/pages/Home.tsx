import { Link } from "react-router-dom";
import { Hero } from "../components/Hero";
import { StockReel } from "../components/StockReel";
import { CardSkeleton, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { useMeta } from "../lib/useMeta";

const SERVICES = [
  { title: "Compra", text: "Carros usados de várias marcas, com fotos reais e ficha completa de cada unidade.", to: "/estoque", cta: "Ver estoque" },
  { title: "Venda", text: "Quer vender o seu? Mande os dados e as fotos pelo WhatsApp e a gente avalia.", to: "/avaliacao", cta: "Avaliar meu carro" },
  { title: "Troca", text: "Seu carro pode entrar como parte do pagamento de um carro do estoque.", to: "/avaliacao", cta: "Simular troca" },
  { title: `Até ${BUSINESS.cardInstallments}x no cartão`, text: "Parcelamento no cartão de crédito, além de financiamento sujeito à análise de crédito.", to: "/financiamento", cta: "Simular parcelas" },
];

export default function Home() {
  useMeta("MM Martins Multimarcas | Carros usados em Guarulhos", "Loja de carros usados em Guarulhos. Estoque com fotos reais, compra, venda, troca e financiamento em até 18x no cartão.", "/");
  const { vehicles, error, retry } = useVehicles();
  const reel = vehicles?.filter((v) => v.status !== "vendido" && v.imagens.length) ?? [];

  return (
    <>
      <Hero stockCount={vehicles ? vehicles.filter((v) => v.status === "disponivel").length : null} />

      {error && (
        <div className="wrap section">
          <LoadError message={error} retry={retry} />
        </div>
      )}
      {!vehicles && !error && (
        <div className="wrap section grid-cards" aria-busy="true" aria-label="Carregando estoque">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      )}
      {vehicles && reel.length > 0 && <StockReel vehicles={reel} />}

      <section className="services wrap section" aria-labelledby="services-title">
        <h2 id="services-title" className="services__title display">
          O que a loja faz
        </h2>
        <ul className="services__list">
          {SERVICES.map((s) => (
            <li key={s.title} className="services__item">
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <Link className="link" to={s.to}>
                {s.cta}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="callout wrap section" aria-labelledby="callout-title">
        <h2 id="callout-title" className="callout__title">
          Tem um carro para dar na troca?
        </h2>
        <p className="lede">Preencha os dados do seu carro e a mensagem já sai pronta no WhatsApp da loja. Sem cadastro.</p>
        <div className="hero__actions">
          <Link to="/avaliacao" className="btn">
            Avaliar meu carro
          </Link>
          <a className="btn btn--ghost" href={whatsappUrl("Olá! Quero dar meu carro na troca.")} target="_blank" rel="noopener noreferrer">
            Falar direto
          </a>
        </div>
      </section>
    </>
  );
}
