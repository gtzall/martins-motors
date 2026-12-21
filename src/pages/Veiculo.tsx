import { Link, useParams } from "react-router-dom";
import { FinanceSim } from "../components/FinanceSim";
import { Gallery } from "../components/Gallery";
import { IconWhatsApp } from "../components/Icons";
import { factRows, Sticker } from "../components/Sticker";
import { LoadError } from "../components/VehicleCard";
import { Turntable } from "../components/Turntable";
import { useVehicles } from "../lib/api";
import { formatKm, formatPrice } from "../lib/format";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { useMeta } from "../lib/useMeta";
import { usePaint } from "../lib/usePaint";
import { idFromParam, vehiclePath, vehicleTitle } from "../lib/vehicle";

export default function Veiculo() {
  const { slug } = useParams();
  const { vehicles, error, retry } = useVehicles();
  const v = vehicles?.find((x) => x.id === idFromParam(slug));
  const name = v ? `${vehicleTitle(v)} ${v.versao} ${v.ano}`.replace(/\s+/g, " ") : "Veículo";
  usePaint(v?.cor);

  useMeta(
    v ? `${vehicleTitle(v)} ${v.ano}, ${formatPrice(v.preco)}` : "Veículo",
    v ? `${name}, ${v.cambio}, ${v.combustivel}${v.km == null ? "" : `, ${formatKm(v.km)}`}. ${formatPrice(v.preco)} na MM Martins Multimarcas, Guarulhos.` : "Veículo do estoque da MM Martins Multimarcas.",
    v ? vehiclePath(v) : undefined,
  );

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

  const sold = v.status === "vendido";
  const message = sold
    ? `Olá! Vi no site que o ${name} foi vendido. Vocês têm algum parecido?`
    : `Olá! Tenho interesse no ${name} (${formatPrice(v.preco)}) que vi no site. Ele ainda está disponível?`;

  return (
    <article className="page wrap vehicle">
      <nav className="crumbs" aria-label="Trilha">
        <Link to="/estoque" className="link">
          Voltar ao estoque
        </Link>
      </nav>

      <div className="vd">
        <Gallery key={v.id} images={v.imagens} title={name} />
        <Sticker className="vd__sticker" titleAs="h1" brand={v.marca} model={v.modelo} cor={v.cor} status={v.status} rows={factRows(v, [["Portas", String(v.portas)]])} price={v.preco}>
          <div className="sticker__foot">
            <a className="btn btn--ink" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
              <IconWhatsApp /> {sold ? "Perguntar por um parecido" : "Tenho interesse neste carro"}
            </a>
            <p className="hint">
              Vai dar um carro na troca?{" "}
              <Link className="link" to="/avaliacao?objetivo=trocar">
                Mande os dados dele
              </Link>
              .
            </p>
          </div>
        </Sticker>
      </div>

      <Turntable key={v.id} v={v} />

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
          <FinanceSim key={v.id} car={v} />
        </section>
      )}

      <div className="buybar">
        <strong className="tnum">{v.preco > 0 ? formatPrice(v.preco) : "Consultar"}</strong>
        <a className="btn" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
          <IconWhatsApp /> Chamar a loja
        </a>
      </div>
    </article>
  );
}
