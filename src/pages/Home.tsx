import { Link } from "react-router-dom";
import { Avenue } from "../components/Avenue";
import { CompareTray } from "../components/CompareTray";
import { CarCard, CarSkeletons, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { applyFilters, parseFilters } from "../lib/filters";
import { BUSINESS } from "../lib/site";
import { useMeta } from "../lib/useMeta";

const LANES = [
  { word: "Compra", to: "/avaliacao", text: "A loja compra o seu carro. Mande os dados dele e peça a avaliação pelo WhatsApp.", cta: "Avaliar meu carro" },
  { word: "Troca", to: "/avaliacao?objetivo=trocar", text: "Seu carro entra como parte do pagamento de um dos que estão no pátio.", cta: "Dar meu carro na troca" },
  { word: "Financia", to: "/financiamento", text: `Simule de 12 a 60 parcelas. No cartão, a loja faz em até ${BUSINESS.cardInstallments}x.`, cta: "Ver a tabela de parcelas" },
];

const byDefault = parseFilters(new URLSearchParams());

export default function Home() {
  useMeta("MM Martins Multimarcas | Carros usados em Guarulhos", "Carros usados em Guarulhos, com foto, preço e ficha de cada um. Compra, venda, troca e financiamento, em até 18x no cartão.", "/");
  const { vehicles, error, retry } = useVehicles();
  const stock = vehicles && applyFilters(vehicles, byDefault);

  return (
    <>
      <Avenue vehicles={stock} error={Boolean(error)} />

      <section className="yard wrap" aria-labelledby="yard-title" aria-busy={!vehicles && !error}>
        <h2 id="yard-title" className="yard__title">
          No pátio hoje
        </h2>
        {error && <LoadError message={error} retry={retry} />}
        {!vehicles && !error && <CarSkeletons />}
        {stock && stock.length > 0 && (
          <ul className="stock">
            {stock.map((v) => (
              <CarCard key={v.id} v={v} as="h3" />
            ))}
          </ul>
        )}
        {stock && stock.length === 0 && (
          <div className="state">
            <p>Nenhum carro no pátio agora. Chame no {BUSINESS.phoneDisplay} para saber o que está chegando.</p>
          </div>
        )}
        {stock && <CompareTray vehicles={stock} />}
        <Link to="/estoque" className="link yard__more">
          Filtrar por marca, preço, ano ou câmbio
        </Link>
      </section>

      <section className="lanes" aria-label="O que mais a loja faz">
        {LANES.map((l) => (
          <Link key={l.word} to={l.to} className="lane">
            <span className="lane__word" aria-hidden="true">
              {l.word}
            </span>
            <span className="lane__text">
              <span>{l.text}</span> <strong>{l.cta}</strong>
            </span>
          </Link>
        ))}
      </section>
    </>
  );
}
