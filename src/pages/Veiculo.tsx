import { Link, useLocation, useParams } from "react-router-dom";
import { FinanceSim } from "../components/FinanceSim";
import { Gallery } from "../components/Gallery";
import { IconWhatsApp } from "../components/Icons";
import { factRows, Sticker } from "../components/Sticker";
import { CompareCheck, FavButton } from "../components/SaveButtons";
import { ShareButton } from "../components/ShareButton";
import { CarCard, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { similarCars } from "../lib/filters";
import { parseRate, simulate } from "../lib/finance";
import { formatMoney, formatPrice } from "../lib/format";
import { useMorph } from "../lib/morph";
import { comparePath, useSaved } from "../lib/saved";
import { BUSINESS, interestUrl, shopNow } from "../lib/site";
import { carMeta, NOT_FOUND, UNKNOWN_CAR } from "../lib/pages";
import { useMeta } from "../lib/useMeta";
import { usePaint } from "../lib/usePaint";
import { usePlan } from "../lib/usePlan";
import { carName, idFromParam, vehiclePath, vehicleTitle, type Vehicle } from "../lib/vehicle";

export default function Veiculo() {
  const { slug } = useParams();
  const { vehicles, error, retry } = useVehicles();
  const v = vehicles?.find((x) => x.id === idFromParam(slug));
  useMeta(v ? carMeta(v) : vehicles ? NOT_FOUND : UNKNOWN_CAR, v && vehiclePath(v));

  if (error)
    return (
      <div className="page wrap">
        <h1 className="sr-only">Veículo</h1>
        <LoadError message={error} retry={retry} />
      </div>
    );
  if (!vehicles)
    return (
      <div className="page wrap" aria-busy="true">
        <h1 className="sr-only">Carregando o carro</h1>
        <div className="vd">
          <div className="skeleton vd__photo-skeleton" />
          <div className="sticker vd__sticker">
            <div className="skeleton" style={{ height: 96, margin: 20 }} />
            <div className="skeleton" style={{ height: 300, margin: 20 }} />
          </div>
        </div>
      </div>
    );
  if (!v)
    return (
      <div className="page wrap">
        <div className="state">
          <h1>Esse carro saiu do site.</h1>
          <p>Pode ter sido vendido. Os que estão à venda agora ficam no estoque.</p>
          <Link className="btn btn--ink" to="/estoque">
            Ver estoque
          </Link>
        </div>
      </div>
    );

  return <Car key={v.id} v={v} vehicles={vehicles} />;
}

function Car({ v, vehicles }: { v: Vehicle; vehicles: Vehicle[] }) {
  const name = `${vehicleTitle(v)} ${v.versao} ${v.ano}`.replace(/\s+/g, " ");
  const comparing = useSaved().compare.filter((id) => vehicles.some((x) => x.id === id));
  const plan = usePlan(v);
  const { onLink } = useMorph();
  const from = (useLocation().state as { from?: string } | null)?.from;
  usePaint(v.cor);
  const sold = v.status === "vendido";
  const similar = similarCars(v, vehicles);
  const run = simulate(v.preco, plan[0].entry ?? 0, parseRate(plan[0].rate), plan[0].months);
  const pays = !sold && v.preco > 0 && run.financed > 0 && run.entry < v.preco;

  return (
    <article className="page wrap vehicle">
      <nav className="crumbs" aria-label="Trilha">
        {/* Opened from a list, the way back is that same list: its filters, its place on the page. */}
        <Link to={from ?? "/estoque"} className="link" onClick={from ? onLink(-1, [v.id]) : undefined}>
          {from?.startsWith("/comparar") ? "Voltar à comparação" : from === "/" ? "Voltar ao início" : from?.startsWith("/veiculo") ? "Voltar ao carro anterior" : "Voltar ao estoque"}
        </Link>
      </nav>

      <div className="vd">
        <Gallery images={v.imagens} title={name} carId={v.id} />
        <Sticker className="vd__sticker" titleAs="h1" brand={v.marca} model={v.modelo} cor={v.cor} status={v.status} askFor={carName(v)} rows={factRows(v, [["Portas", String(v.portas)]])} price={v.preco}>
          {pays && (
            <a className="vd__plan tnum" href="#parcelas">
              ou {plan[0].months}x de <strong>{formatMoney(run.installment)}</strong>
              <span>com {formatPrice(run.entry)} de entrada, taxa de exemplo de {plan[0].rate || 0}% ao mês</span>
            </a>
          )}
          <div className="sticker__foot">
            <a className="btn btn--ink" href={interestUrl(v)} target="_blank" rel="noopener noreferrer">
              <IconWhatsApp /> {sold ? "Perguntar por um parecido" : "Tenho interesse neste carro"}
            </a>
            <p className="hint">Loja {shopNow().text.replace(/^./, (c) => c.toLowerCase())}.</p>
            {!sold && (
              <Link className="btn btn--line" to={`/avaliacao?objetivo=trocar&por=${v.id}`}>
                Avaliar meu usado na troca
              </Link>
            )}
            <div className="vd__tools">
              <FavButton v={v} text />
              <CompareCheck v={v} />
              <ShareButton title={name} />
            </div>
            {comparing.length > 1 && (
              <Link className="link" to={comparePath(comparing)} onClick={onLink(comparePath(comparing), comparing)}>
                Ver os {comparing.length} carros lado a lado
              </Link>
            )}
          </div>
        </Sticker>
      </div>

      {(v.descricao || v.opcionais.length > 0) && (
        <section className="about" aria-labelledby="sobre">
          <h2 id="sobre">O que a loja diz deste carro</h2>
          <div>
            {v.descricao && <p className="about__text">{v.descricao}</p>}
            {v.opcionais.length > 0 && (
              <ul className="about__items">
                {v.opcionais.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            )}
            {v.km == null && <p className="about__note">A quilometragem não foi informada no anúncio. Peça uma foto do painel pelo {BUSINESS.phoneDisplay}.</p>}
          </div>
        </section>
      )}

      {!sold && v.preco > 0 && (
        <section className="paper plan" aria-labelledby="parcelas">
          <h2 id="parcelas">Parcelas deste {v.modelo}</h2>
          <FinanceSim car={v} plan={plan} />
        </section>
      )}

      {similar.length > 0 && (
        <section className="similar" aria-labelledby="parecidos">
          <h2 id="parecidos">{sold ? "Este já foi. Estes estão no pátio" : "Outros carros do pátio"}</h2>
          <ul className="stock">
            {similar.map((x) => (
              <CarCard key={x.id} v={x} as="h3" />
            ))}
          </ul>
        </section>
      )}

      <div className="buybar">
        <p className="tnum">
          <strong>{v.preco > 0 ? formatPrice(v.preco) : "Preço: consultar"}</strong>
          {pays && <span>{plan[0].months}x de {formatMoney(run.installment)}</span>}
        </p>
        <a className="btn" href={interestUrl(v)} target="_blank" rel="noopener noreferrer">
          <IconWhatsApp /> WhatsApp
        </a>
      </div>
    </article>
  );
}
