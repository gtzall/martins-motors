import { Link, useParams } from "react-router-dom";
import { FinanceSim } from "../components/FinanceSim";
import { Gallery } from "../components/Gallery";
import { IconWhatsApp } from "../components/Icons";
import { LoadError } from "../components/VehicleCard";
import { useVehicles } from "../lib/api";
import { formatKm, formatPrice } from "../lib/format";
import { whatsappUrl } from "../lib/site";
import { useMeta } from "../lib/useMeta";
import { idFromParam, STATUS_LABEL, vehiclePath, vehicleTitle } from "../lib/vehicle";

export default function Veiculo() {
  const { slug } = useParams();
  const { vehicles, error, retry } = useVehicles();
  const v = vehicles?.find((x) => x.id === idFromParam(slug));
  const name = v ? `${vehicleTitle(v)} ${v.versao} ${v.ano}`.replace(/\s+/g, " ") : "Veículo";

  useMeta(
    v ? `${vehicleTitle(v)} ${v.ano}, ${formatPrice(v.preco)}` : "Veículo",
    v ? `${name}, ${v.cambio}, ${v.combustivel}, ${formatKm(v.km)}. ${formatPrice(v.preco)} na MM Martins Multimarcas, Guarulhos.` : "Veículo do estoque da MM Martins Multimarcas.",
    v ? vehiclePath(v) : undefined,
  );

  if (error) return <div className="page wrap"><LoadError message={error} retry={retry} /></div>;
  if (!vehicles)
    return (
      <div className="page wrap" aria-busy="true">
        <div className="vd">
          <div className="skeleton" style={{ aspectRatio: "4 / 3" }} />
          <div style={{ display: "grid", gap: 12 }}>
            <div className="skeleton" style={{ height: 80 }} />
            <div className="skeleton" style={{ height: 24, width: "60%" }} />
            <div className="skeleton" style={{ height: 240 }} />
          </div>
        </div>
      </div>
    );
  if (!v)
    return (
      <div className="page wrap">
        <div className="state">
          <h1 className="vd__title display">Carro não encontrado</h1>
          <p>Ele pode ter sido vendido ou removido do site. Veja o que está no estoque agora.</p>
          <Link className="btn" to="/estoque">Ver estoque</Link>
        </div>
      </div>
    );

  const message = `Olá! Tenho interesse no ${name} (${formatPrice(v.preco)}) que vi no site. Ele ainda está disponível?`;
  const specs: [string, string][] = [
    ["Marca", v.marca],
    ["Modelo", v.modelo],
    ["Versão", v.versao || "Consultar"],
    ["Ano", String(v.ano)],
    ["Quilometragem", formatKm(v.km)],
    ["Câmbio", v.cambio],
    ["Combustível", v.combustivel],
    ["Cor", v.cor || "Consultar"],
    ["Portas", String(v.portas)],
  ];

  return (
    <div className="page wrap">
      <nav className="crumbs" aria-label="Trilha">
        <Link to="/estoque" className="link">Estoque</Link>
        <span aria-hidden="true">/</span>
        <span>{vehicleTitle(v)}</span>
      </nav>
      <article className="sticker">
        <header className="sticker__head">
          <div>
            {v.status !== "disponivel" && <span className={`tag tag--${v.status}`}><span className="dot" />{STATUS_LABEL[v.status]}</span>}
            <h1 className="vd__title display">{vehicleTitle(v)}</h1>
            <p className="vd__version">{[v.versao, v.ano].filter(Boolean).join(", ")}</p>
          </div>
          <p className="vd__price">
            <span className="rows__label">Preço à vista</span>
            {formatPrice(v.preco)}
          </p>
        </header>

        <div className="sticker__body">
          <div className="sticker__gallery">
            <Gallery images={v.imagens} title={name} />
          </div>
          <div className="sticker__facts">
            <table className="specs">
              <caption className="sr-only">Ficha técnica</caption>
              <tbody>
                {specs.map(([k, val]) => (
                  <tr key={k}><th scope="row">{k}</th><td>{val}</td></tr>
                ))}
              </tbody>
            </table>
            <a className="btn btn--signal" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
              <IconWhatsApp /> {v.status === "vendido" ? "Perguntar por um parecido" : "Tenho interesse neste carro"}
            </a>
            <p className="hint">
              Tem um carro para dar na troca? <Link className="link" to="/avaliacao">Mande os dados para avaliação</Link>.
            </p>
          </div>
        </div>

        <dl className="rows rows--sheet perforated">
          {v.descricao && (
            <div className="rows__row">
              <dt>Sobre este carro</dt>
              <dd><p className="prose">{v.descricao}</p></dd>
            </div>
          )}
          {v.opcionais.length > 0 && (
            <div className="rows__row">
              <dt>Itens</dt>
              <dd>
                <ul className="opcionais">
                  {v.opcionais.map((o) => <li key={o}>{o}</li>)}
                </ul>
              </dd>
            </div>
          )}
          <div className="rows__row">
            <dt id="simular">Parcelas</dt>
            <dd><FinanceSim price={v.preco} carName={name} /></dd>
          </div>
        </dl>
      </article>
    </div>
  );
}
