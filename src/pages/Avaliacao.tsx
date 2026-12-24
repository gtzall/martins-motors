import { useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { IconWhatsApp } from "../components/Icons";
import { MoneyInput } from "../components/MoneyInput";
import { useVehicles } from "../lib/api";
import { appraisalMessage, EMPTY_APPRAISAL, validateAppraisal, type Appraisal, type AppraisalErrors } from "../lib/appraisal";
import { PAINT_NAMES, paintVars } from "../lib/paint";
import { inEms } from "../lib/letters";
import { BUSINESS, whatsappUrl } from "../lib/site";
import { PAGES } from "../lib/pages";
import { tradeTerms } from "../lib/terms";
import { useKept } from "../lib/useKept";
import { useMeta } from "../lib/useMeta";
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

  const set = (k: keyof Appraisal, value: string) => {
    const next = { ...f, [k]: value };
    setF(next);
    setSent(false);
    setCopied(false);
    if (errors[k]) setErrors({ ...errors, [k]: validateAppraisal(next)[k] });
  };

  const { vehicles } = useVehicles();
  const wanted = vehicles?.find((v) => v.id === params.get("por") && v.status !== "vendido" && v.troca !== "nao");
  const terms = wanted && f.objetivo === "Trocar" ? tradeTerms(wanted).note : "";
  const message = appraisalMessage({ ...f, por: wanted && carName(wanted), aceita: wanted?.troca, so: wanted?.trocaPor });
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

  const line = (k: keyof Appraisal, label: string, input: ReactNode, wide = false) => (
    <div className={`field ${wide ? "field--wide" : ""}`}>
      <label htmlFor={`f-${k}`}>{label}</label>
      {input}
      {errors[k] && (
        <p className="error-text" id={`e-${k}`}>
          {errors[k]}
        </p>
      )}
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
    <div className="page wrap sell">
      <div className="sell__stage">
        <h1 className="page-title">Venda o seu</h1>
        {/* What is being typed stands where the car will stand. */}
        <div className="sell__car" style={f.cor ? paintVars(f.cor) : undefined} aria-hidden="true">
          <p className={`sell__name ${f.modelo ? "" : "is-empty"}`} style={{ "--ems": Math.max(2.6, inEms(f.modelo || "Seu carro")) } as CSSProperties}>
            {f.modelo || "Seu carro"}
          </p>
          <span className="sell__shade" />
        </div>
        <dl className="facts sell__facts" aria-hidden="true">
          {[
            ["ano", f.ano],
            ["km rodados", f.km && Number(f.km).toLocaleString("pt-BR")],
            ["câmbio", f.cambio],
          ].map(([what, value]) => (
            <div key={what} className={value ? undefined : "is-empty"}>
              <dt>{what}</dt>
              <dd>{value || "Falta"}</dd>
            </div>
          ))}
        </dl>
        <p className="sell__line">
          {!f.marca && !f.cor ? "O que você preencher aparece aqui." : `${[f.marca, f.cor.toLowerCase(), f.combustivel.toLowerCase()].filter(Boolean).join(", ")}.`} O valor, a loja avalia.
        </p>
      </div>

      <form ref={form} className="sheet sell__form" onSubmit={submit} noValidate>
        <fieldset className="field--wide">
          <legend className="sr-only">Você quer</legend>
          <div className="chips">
            {(["Vender", "Trocar"] as const).map((o) => (
              <label key={o} className="chip">
                <input type="radio" name="objetivo" checked={f.objetivo === o} onChange={() => set("objetivo", o)} />
                {o === "Vender" ? "Vender" : wanted ? `Dar na troca pelo ${carName(wanted)}` : "Dar na troca"}
              </label>
            ))}
          </div>
          {terms && <p className="hint sell__terms">{terms}</p>}
        </fieldset>
        {line("nome", "Seu nome", field("nome", { autoComplete: "name" }), true)}
        {line("marca", "Marca", field("marca"))}
        {line("modelo", "Modelo e versão", field("modelo"))}
        {line("ano", "Ano", field("ano", { inputMode: "numeric", maxLength: 4 }))}
        {line("km", "Km, se souber", <MoneyInput id="f-km" prefix="" suffix="km" maxDigits={7} value={f.km ? Number(f.km) : null} onChange={(v) => set("km", v == null ? "" : String(v))} />)}
        {line("cor", "Cor, se quiser", select("cor", PAINT_NAMES, "Escolha"))}
        {line("cambio", "Câmbio, se souber", select("cambio", CAMBIOS, "Escolha"))}
        {line("combustivel", "Combustível, se souber", select("combustivel", COMBUSTIVEIS, "Escolha"), true)}
        {line("obs", "Observações, se houver", <textarea id="f-obs" className="input" maxLength={800} placeholder="Revisões, batidas, multas, financiamento em aberto" value={f.obs} onChange={(e) => set("obs", e.target.value)} />, true)}
        <button type="submit" className="btn field--wide">
          <IconWhatsApp /> Abrir a mensagem no WhatsApp
        </button>
        {sent ? (
          <div className="sell__sent field--wide" role="status">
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
          <p className="hint field--wide">O formulário só escreve a mensagem, e ela vai do seu WhatsApp para a loja. O rascunho fica nesta aba até você fechar.</p>
        )}
      </form>
    </div>
  );
}
