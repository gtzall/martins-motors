import { Link } from "react-router-dom";
import { Poster } from "../components/Poster";
import { Showroom } from "../components/Showroom";
import { LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { applyFilters, parseFilters } from "../lib/filters";
import { BUSINESS } from "../lib/site";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";

const SERVICES = [
  { word: "Compra", to: "/avaliacao", text: "A loja compra o seu carro. Mande os dados dele e peça a avaliação pelo WhatsApp." },
  { word: "Troca", to: "/avaliacao?objetivo=trocar", text: "Seu carro pode entrar no pagamento de outro. Cada anúncio diz o que aceita, e o que ele não disser a loja responde." },
  { word: "Financia", to: "/financiamento", text: `Simule de 12 a 60 parcelas e confirme as condições do carro. No cartão, a loja faz em até ${BUSINESS.cardInstallments}x.` },
];

const byDefault = parseFilters(new URLSearchParams());

export default function Home() {
  useMeta(PAGES["/"], "/");
  const { vehicles, error, retry } = useVehicles();
  const stock = vehicles && applyFilters(vehicles, byDefault);

  return (
    <>
      <Showroom vehicles={stock} />
      {error && (
        <div className="wrap">
          <LoadError message={error} retry={retry} />
        </div>
      )}
      {stock && <Poster vehicles={stock} />}
      <section className="services wrap" aria-label="O que mais a loja faz">
        {SERVICES.map((s) => (
          <Link key={s.word} to={s.to} className="service">
            <strong>{s.word}</strong>
            <span>{s.text}</span>
          </Link>
        ))}
      </section>
    </>
  );
}
