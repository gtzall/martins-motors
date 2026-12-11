import { useState, type FormEvent } from "react";
import { IconWhatsApp } from "../components/Icons";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { useMeta } from "../lib/useMeta";
import { CAMBIOS, COMBUSTIVEIS } from "../lib/vehicle";

type Form = { nome: string; marca: string; modelo: string; ano: string; km: string; combustivel: string; cambio: string; objetivo: string; obs: string };
const EMPTY: Form = { nome: "", marca: "", modelo: "", ano: "", km: "", combustivel: "Flex", cambio: "Manual", objetivo: "Vender", obs: "" };

export function evaluationMessage(f: Form) {
  return [
    `Olá! Quero ${f.objetivo === "Trocar" ? "dar meu carro na troca" : "vender meu carro"}.`,
    `Nome: ${f.nome}`,
    `Carro: ${f.marca} ${f.modelo} ${f.ano}`,
    f.km && `Km: ${f.km}`,
    `Combustível: ${f.combustivel}. Câmbio: ${f.cambio}.`,
    f.obs && `Observações: ${f.obs}`,
    "Posso mandar as fotos por aqui.",
  ]
    .filter(Boolean)
    .join("\n");
}

export default function Avaliacao() {
  useMeta("Avalie seu carro", "Mande os dados do seu carro para a MM Martins avaliar, para venda ou troca. A mensagem sai pronta no WhatsApp.", "/avaliacao");
  const [f, setF] = useState<Form>(EMPTY);
  const [sent, setSent] = useState(false);
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    window.open(whatsappUrl(evaluationMessage(f)), "_blank", "noopener,noreferrer");
    setSent(true);
  };

  return (
    <div className="page wrap">
      <h1 className="page-title display">Avalie seu carro</h1>
      <div className="two-col">
        <div className="prose">
          <p className="lede">Preencha os dados e toque em enviar. O WhatsApp abre com a mensagem pronta para a loja; é só mandar e anexar as fotos.</p>
          <p>Nada fica salvo neste site. Quem recebe a mensagem é a MM Martins, no {BUSINESS.phoneDisplay}.</p>
          {sent && (
            <p role="status" className="state">
              Abrimos o WhatsApp em outra aba. Se ele não abriu, confira se o navegador bloqueou a janela e toque em enviar de novo.
            </p>
          )}
        </div>
        <form className="form" onSubmit={submit}>
          <label className="field">
            <span>Seu nome</span>
            <input className="input" required autoComplete="name" value={f.nome} onChange={set("nome")} />
          </label>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label">Você quer</legend>
            <div className="chips">
              {["Vender", "Trocar"].map((o) => (
                <label key={o} className="chip">
                  <input type="radio" name="objetivo" checked={f.objetivo === o} onChange={() => setF((p) => ({ ...p, objetivo: o }))} />
                  <span>{o}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="form__row">
            <label className="field">
              <span>Marca</span>
              <input className="input" required value={f.marca} onChange={set("marca")} />
            </label>
            <label className="field">
              <span>Modelo e versão</span>
              <input className="input" required value={f.modelo} onChange={set("modelo")} />
            </label>
          </div>
          <div className="form__row">
            <label className="field">
              <span>Ano</span>
              <input className="input tnum" required type="number" inputMode="numeric" min={1950} max={new Date().getFullYear() + 1} value={f.ano} onChange={set("ano")} />
            </label>
            <label className="field">
              <span>Quilometragem</span>
              <input className="input tnum" type="number" inputMode="numeric" min={0} value={f.km} onChange={set("km")} />
            </label>
          </div>
          <div className="form__row">
            <label className="field">
              <span>Combustível</span>
              <select className="input" value={f.combustivel} onChange={set("combustivel")}>
                {COMBUSTIVEIS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Câmbio</span>
              <select className="input" value={f.cambio} onChange={set("cambio")}>
                {CAMBIOS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            <span>Observações</span>
            <textarea className="input" maxLength={800} placeholder="Estado, revisões, detalhes de lataria, se tem dívida..." value={f.obs} onChange={set("obs")} />
          </label>
          <button type="submit" className="btn btn--signal">
            <IconWhatsApp /> Enviar pelo WhatsApp
          </button>
        </form>
      </div>
    </div>
  );
}
