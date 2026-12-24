import { Link, useLocation, useParams } from "react-router-dom";
import { FinanceSim } from "../components/FinanceSim";
import { Gallery } from "../components/Gallery";
import { IconWhatsApp } from "../components/Icons";
import { CompareToggle, FavButton } from "../components/SaveButtons";
import { ShareButton } from "../components/ShareButton";
import { Ask, CarCard, LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { similarCars } from "../lib/filters";
import { parseRate, simulate } from "../lib/finance";
import { claimsKm, financeTerms, tradeTerms } from "../lib/terms";
import { formatKm, formatMoney, formatPrice } from "../lib/format";
import { useMorph } from "../lib/morph";
import { comparePath, useSaved } from "../lib/saved";
import { BUSINESS, interestUrl, shopNow } from "../lib/site";
import { carMeta, NOT_FOUND, UNKNOWN_CAR } from "../lib/pages";
import { useMeta } from "../lib/useMeta";
import { usePlan } from "../lib/usePlan";
import { carName, idFromParam, STATUS_LABEL, vehiclePath, vehicleTitle, type Vehicle } from "../lib/vehicle";
import { backLabel } from "../lib/wayBack";
import { EmptyFloor } from "./NotFound";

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
      <div className="page wrap vehicle" aria-busy="true">
        <h1 className="sr-only">Carregando o carro</h1>
        <div className="crumbs" />
        <div className="vd">
          <div className="gallery">
            <div className="strip" />
          </div>
          <div className="sheet offer">
            <div className="skeleton" style={{ height: 78, width: "70%" }} />
            <div className="skeleton" style={{ height: 76, marginBlock: 28 }} />
            <div className="skeleton" style={{ height: 180 }} />
          </div>
        </div>
      </div>
    );
  if (!v) return <EmptyFloor title="Esse carro já saiu do pátio." text="Pode ter sido vendido. Os que estão à venda agora ficam no estoque." />;

  return <Car key={v.id} v={v} vehicles={vehicles} />;
}

function Car({ v, vehicles }: { v: Vehicle; vehicles: Vehicle[] }) {
  const title = `${vehicleTitle(v)} ${v.versao} ${v.ano}`.replace(/\s+/g, " ");
  const name = carName(v);
  const comparing = useSaved().compare.filter((id) => vehicles.some((x) => x.id === id));
  const plan = usePlan(v);
  const { onLink } = useMorph();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const sold = v.status === "vendido";
  const similar = similarCars(v, vehicles);
  const run = simulate(v.preco, plan[0].entry ?? 0, parseRate(plan[0].rate), plan[0].months);
  const trade = tradeTerms(v);
  const finance = financeTerms(v);
  const plans = !sold && !finance.no && v.preco > 0;
  const pays = plans && run.financed > 0 && run.entry < v.preco;

  return (
    <article className="page wrap vehicle">
      <nav className="crumbs" aria-label="Trilha">
        {/* Opened from a list, the way back is that same list: its filters, its place on the page. */}
        <Link to={from ?? "/estoque"} className="link" onClick={from ? onLink(-1, [v.id]) : undefined}>
          {backLabel(from)}
        </Link>
      </nav>

      <div className="vd">
        <Gallery v={v} title={title} />
        <div className="sheet offer">
          <div className="offer__top">
            <FavButton v={v} />
          </div>
          <p className="offer__brand">{v.marca}</p>
          <h1>{v.modelo}</h1>
          <p className="offer__line">
            {v.versao || <Ask what="a versão" car={name}>Consultar versão</Ask>}, {v.ano}
            {v.status !== "disponivel" && <strong>. {STATUS_LABEL[v.status]}</strong>}
          </p>
          <dl className="facts">
            <div>
              <dt>km rodados</dt>
              <dd>{v.km == null ? <Ask what="a quilometragem" car={name} /> : v.km < 10_000 ? formatKm(v.km).replace(" km", "") : `${Math.floor(v.km / 1000)} mil`}</dd>
            </div>
            <div>
              <dt>câmbio</dt>
              <dd>{v.cambio === "Automático" ? <abbr title="Automático" style={{ textDecoration: "none" }}>Auto</abbr> : v.cambio}</dd>
            </div>
            <div>
              <dt>combustível</dt>
              <dd>{v.combustivel}</dd>
            </div>
          </dl>
          <div className="offer__price">
            <div>
              <strong>{v.preco > 0 ? formatPrice(v.preco) : <Ask what="o preço" car={name}>Consultar preço</Ask>}</strong>
              {!sold && finance.no && <span>{finance.said}.</span>}
              {pays && (
                <span>
                  {finance.lead} {plan[0].months}x de {formatMoney(run.installment)}, com {formatPrice(run.entry)} de entrada e taxa de exemplo de {plan[0].rate || 0}% ao mês
                </span>
              )}
            </div>
            {pays && <a href="#parcelas">Simular</a>}
          </div>
          <div className="offer__act">
            <a className="btn" href={interestUrl(v)} target="_blank" rel="noopener noreferrer">
              <IconWhatsApp /> {sold ? "Perguntar por um parecido" : `Falar sobre este ${v.modelo}`}
            </a>
            {!sold && trade.button && (
              <Link className="btn btn--soft" to={`/avaliacao?objetivo=trocar&por=${v.id}`}>
                {trade.button}
              </Link>
            )}
            {!sold && trade.note && <p className="hint">{trade.note}</p>}
            <p className="hint">Loja {shopNow().text.replace(/^./, (c) => c.toLowerCase())}.</p>
          </div>
          <div className="offer__tools">
            <CompareToggle v={v} />
            <ShareButton title={title} />
            {comparing.length > 1 && (
              <Link className="chip" to={comparePath(comparing)} onClick={onLink(comparePath(comparing), comparing)}>
                Ver os {comparing.length} lado a lado
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* The price bar sticks to the screen only from here on: above, the sheet has the same button. */}
      <div>
      <section className="about" aria-labelledby="sobre">
        <h2 id="sobre">O que a loja diz deste carro</h2>
        <div>
          {v.descricao && <p className="about__text">{v.descricao}</p>}
          {claimsKm(v) && (
            <p className="about__gap">
              O texto fala da quilometragem, mas o anúncio não traz o número. <Ask what="a quilometragem, com uma foto do painel," car={name}>Peça a foto do painel</Ask> antes de decidir.
            </p>
          )}
          <dl className="about__more">
            <div>
              <dt>Quilometragem</dt>
              <dd>{v.km == null ? <>Não está no anúncio. <Ask what="a quilometragem, com uma foto do painel," car={name}>Pedir foto do painel</Ask></> : formatKm(v.km)}</dd>
            </div>
            <div>
              <dt>Câmbio</dt>
              <dd>{v.cambio}</dd>
            </div>
            <div>
              <dt>Cor</dt>
              <dd>{v.cor || <Ask what="a cor" car={name} />}</dd>
            </div>
            <div>
              <dt>Portas</dt>
              <dd>{v.portas || <Ask what="o número de portas" car={name} />}</dd>
            </div>
            {!sold && (
              <>
                <div>
                  <dt>Troca</dt>
                  <dd>{trade.said || <>Não está no anúncio. <Ask what="se aceita troca no negócio" car={name}>Perguntar à loja</Ask></>}</dd>
                </div>
                <div>
                  <dt>Financiamento</dt>
                  <dd>{finance.said || <>Não está no anúncio. <Ask what="se pode ser financiado e as condições" car={name}>Perguntar à loja</Ask></>}</dd>
                </div>
              </>
            )}
            {v.opcionais.length > 0 && (
              <div>
                <dt>Itens</dt>
                <dd>{v.opcionais.join(", ")}</dd>
              </div>
            )}
          </dl>
        </div>
      </section>

      {plans && (
        <section className="plan" aria-labelledby="parcelas">
          <h2 id="parcelas">{v.financia === "sim" ? `Parcelas deste ${v.modelo}` : "Quanto ficaria por mês"}</h2>
          <FinanceSim car={v} plan={plan} />
        </section>
      )}

      {similar.length > 0 && (
        <section className="similar" aria-labelledby="parecidos">
          <h2 id="parecidos">{sold ? "Este já foi. Estes estão no pátio" : "Outros do pátio"}</h2>
          <ul className="stock">
            {similar.map((x) => (
              <CarCard key={x.id} v={x} as="h3" />
            ))}
          </ul>
        </section>
      )}

      <div className="buybar">
        <p>
          <strong>{v.preco > 0 ? formatPrice(v.preco) : "Preço: consultar"}</strong>
          {pays && <span>{v.financia === "sim" ? "" : "Se financiar, "}{plan[0].months}x de {formatMoney(run.installment)}</span>}
        </p>
        <a className="btn" href={interestUrl(v)} target="_blank" rel="noopener noreferrer" aria-label={`Falar sobre este ${v.modelo} no ${BUSINESS.phoneDisplay}`}>
          <IconWhatsApp /> WhatsApp
        </a>
      </div>
      </div>
    </article>
  );
}
