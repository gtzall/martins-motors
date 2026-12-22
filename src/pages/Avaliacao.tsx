import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { IconWhatsApp } from "../components/Icons";
import { MoneyInput } from "../components/MoneyInput";
import { factRows, Sticker } from "../components/Sticker";
import { useVehicles } from "../lib/api";
import { appraisalMessage, EMPTY_APPRAISAL, validateAppraisal, type Appraisal, type AppraisalErrors } from "../lib/appraisal";
import { PAINT_NAMES } from "../lib/paint";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { PAGES } from "../lib/pages";
import { useKept } from "../lib/useKept";
import { useMeta } from "../lib/useMeta";
import { usePaint } from "../lib/usePaint";
import { CAMBIOS, carName, COMBUSTIVEIS } from "../lib/vehicle";

export default function Avaliacao() {
  useMeta(PAGES["/avaliacao"], "/avaliacao");
  const [params] = useSearchParams();
  const [f, setF] = useKept<Appraisal>("mm-avaliacao", (s) => {
    const kept = Object.fromEntries(Object.entries(EMPTY_APPRAISAL).map(([k, v]) => [k, typeof s[k] === "string" ? s[k] : v])) as Appraisal;
    return params.get("objetivo") === "trocar" ? { ...kept, objetivo: "Trocar" } : kept;
  });
  const [errors, setErrors] = useState<AppraisalErrors>({});
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  usePaint(f.cor || undefined);

  const set = (k: keyof Appraisal, value: string) => {
    const next = { ...f, [k]: value };
    setF(next);
    setSent(false);
    setCopied(false);
    if (errors[k]) setErrors({ ...errors, [k]: validateAppraisal(next)[k] });
  };

  const { vehicles } = useVehicles();
  const wanted = vehicles?.find((v) => v.id === params.get("por") && v.status !== "vendido");
  const message = appraisalMessage({ ...f, por: wanted && carName(wanted) });
  const url = whatsappUrl(message);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = validateAppraisal(f);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    setSent(true);
  };

  const line = (k: keyof Appraisal, label: string, input: ReactNode) => (
    <div className="lines__row">
      <label className="lines__label" htmlFor={`f-${k}`}>
        {label}
      </label>
      <div>
        {input}
        {errors[k] && (
          <p className="error-text" id={`e-${k}`}>
            {errors[k]}
          </p>
        )}
      </div>
    </div>
  );
  const field = (k: "nome" | "marca" | "modelo" | "ano", extra: Record<string, string | number> = {}) => (
    <input id={`f-${k}`} name={k} className="input" value={f[k]} maxLength={60} aria-invalid={Boolean(errors[k])} aria-describedby={errors[k] ? `e-${k}` : undefined} onChange={(e) => set(k, e.target.value)} {...extra} />
  );
  const select = (k: "cor" | "combustivel" | "cambio", options: readonly string[], empty?: string) => (
    <select id={`f-${k}`} name={k} className="input" value={f[k]} onChange={(e) => set(k, e.target.value)}>
      {empty && <option value="">{empty}</option>}
      {options.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  );

  return (
    <div className="page wrap">
      <h1 className="page-title">Avalie seu carro</h1>
      <div className="appraise">
        <form ref={form} className="paper lines appraise__form" onSubmit={submit} noValidate>
          <fieldset className="lines__row">
            <legend className="lines__label">Você quer</legend>
            <div className="checks">
              {(["Vender", "Trocar"] as const).map((o) => (
                <label key={o} className="check">
                  <input type="radio" name="objetivo" checked={f.objetivo === o} onChange={() => set("objetivo", o)} />
                  <span>{o === "Vender" ? "Vender o carro" : wanted ? `Dar na troca pelo ${carName(wanted)}` : "Dar na troca"}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {line("nome", "Seu nome", field("nome", { autoComplete: "name" }))}
          {line("marca", "Marca", field("marca"))}
          {line("modelo", "Modelo e versão", field("modelo"))}
          {line("ano", "Ano", field("ano", { inputMode: "numeric", maxLength: 4 }))}
          {line("km", "Quilometragem, se souber", <MoneyInput id="f-km" prefix="" suffix="km" maxDigits={7} value={f.km ? Number(f.km) : null} onChange={(v) => set("km", v == null ? "" : String(v))} />)}
          {line("cor", "Cor, se quiser", select("cor", PAINT_NAMES, "Escolha a cor"))}
          {line("combustivel", "Combustível", select("combustivel", COMBUSTIVEIS))}
          {line("cambio", "Câmbio", select("cambio", CAMBIOS))}
          {line("obs", "Observações, se houver", <textarea id="f-obs" className="input" maxLength={800} placeholder="Revisões, batidas, multas, financiamento em aberto" value={f.obs} onChange={(e) => set("obs", e.target.value)} />)}
          <div className="lines__row lines__row--end">
            <button type="submit" className="btn btn--ink">
              <IconWhatsApp /> Abrir a mensagem no WhatsApp
            </button>
          </div>
        </form>

        <div className="appraise__side">
          <Sticker titleAs="p" brand={f.marca || "Seu"} model={f.modelo || "carro"} cor={f.cor} rows={factRows({ ...f, versao: "", ano: Number(f.ano) || 0, km: f.km ? Number(f.km) : null })
              .slice(1)
              .map(([k, v]) => [k, v === "Consultar" ? "A preencher" : v])}>
            <p className="sticker__price sticker__price--open">
              <span>Valor</span>
              <strong>A loja avalia</strong>
            </p>
          </Sticker>
          {sent ? (
            <div className="appraise__sent" role="status">
              <p>O WhatsApp abriu em outra aba com a mensagem pronta. Falta você enviar e juntar as fotos.</p>
              <p>
                Não abriu?{" "}
                <a className="link" href={url} target="_blank" rel="noopener noreferrer">
                  Abrir de novo
                </a>{" "}
                ou{" "}
                <button
                  type="button"
                  className="linkish"
                  onClick={() =>
                    navigator.clipboard.writeText(message).then(
                      () => setCopied(true),
                      () => setCopied(false),
                    )
                  }
                >
                  {copied ? "mensagem copiada" : "copiar a mensagem"}
                </button>{" "}
                e mandar para {BUSINESS.phoneDisplay}.
              </p>
            </div>
          ) : (
            <p className="hint">O formulário só escreve a mensagem, e ela vai do seu WhatsApp para a loja. O rascunho fica nesta aba até você fechar.</p>
          )}
        </div>
      </div>
    </div>
  );
}
