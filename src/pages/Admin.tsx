import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { IconPlus, IconTrash, IconUpload, IconChevron } from "../components/Icons";
import { Logo } from "../components/Logo";
import { MoneyInput } from "../components/MoneyInput";
import { CarCard } from "../components/VehicleCard";
import { api, ApiError } from "../lib/api";
import { PAINT_NAMES } from "../lib/paint";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";
import { CAMBIOS, COMBUSTIVEIS, STATUSES, STATUS_LABEL, missingToPublish, vehiclePath, type Vehicle } from "../lib/vehicle";

type Auth = { adminExists: boolean; authenticated: boolean; setup?: "open" | "code" | "closed" };
type Save = { state: "idle" | "saving" | "saved" | "error"; at?: Date; message?: string };
type Trashed = { vehicle: Vehicle; deletedAt: string };
type Toast = { text: string; undo?: () => void } | null;

export default function Admin() {
  useMeta(PAGES["/admin"], "/admin");

  const [auth, setAuth] = useState<Auth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const check = useCallback(() => {
    setError(null);
    api<Auth>("/api/auth").then(setAuth).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    check();
  }, [check]);

  if (error)
    return (
      <div className="admin-gate">
        <div className="state" role="alert">
          <h1>Não deu para falar com o servidor.</h1>
          <p>{error}</p>
          <button className="btn" onClick={check}>Tentar de novo</button>
        </div>
      </div>
    );
  if (!auth) return <div className="admin-gate" aria-busy="true"><div className="skeleton" style={{ height: 260, width: "min(420px, 100%)" }} /></div>;
  if (!auth.authenticated) return auth.setup === "closed" ? <SetupClosed /> : <AuthForm setup={auth.setup} onDone={check} />;
  return <Dashboard onLogout={check} />;
}

function SetupClosed() {
  return (
    <div className="admin-gate">
      <div className="state">
        <h1>Falta o código de instalação.</h1>
        <p>O painel ainda não tem administrador. Para criar o primeiro, quem publica o site define a variável <code>ADMIN_SETUP_CODE</code> no servidor, com 12 caracteres ou mais, e publica de novo.</p>
        <Link to="/" className="link">Voltar ao site</Link>
      </div>
    </div>
  );
}

function AuthForm({ setup, onDone }: { setup: Auth["setup"]; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (setup && password !== confirm) return setError("As senhas não são iguais.");
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth", { method: "POST", body: JSON.stringify({ action: setup ? "setup" : "login", password, code: setup === "code" ? code : undefined }) });
      onDone();
    } catch (err) {
      setError((err as Error).message);
      if (err instanceof ApiError && err.status === 409) onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-gate">
      <form className="form admin-gate__form" onSubmit={submit}>
        <p className="nav__brand"><Logo className="nav__mm" /><span className="nav__name">Painel da loja</span></p>
        <h1>{setup ? "Criar administrador" : "Entrar"}</h1>
        {setup && <p className="hint">Primeiro acesso. Escolha a senha do painel. Depois de criada, esta tela some e só essa senha entra.</p>}
        {setup === "code" && (
          <label className="field">
            <span>Código de instalação</span>
            <input className="input" type="password" required autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
            <span className="hint">Quem publicou o site tem esse código.</span>
          </label>
        )}
        <label className="field">
          <span>Senha</span>
          <input className="input" type="password" required minLength={setup ? 10 : 1} autoComplete={setup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} autoFocus={setup !== "code"} />
          {setup && <span className="hint">Mínimo de 10 caracteres.</span>}
        </label>
        {setup && (
          <label className="field">
            <span>Repita a senha</span>
            <input className="input" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
        )}
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="btn btn--ink" disabled={busy}>{busy ? "Aguarde" : setup ? "Criar e entrar" : "Entrar"}</button>
        <Link to="/" className="link hint" style={{ paddingBlock: 8 }}>Voltar ao site</Link>
      </form>
    </div>
  );
}

/** Downscales a photo in the browser so uploads stay small (and under the 4 MB API limit). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.84));
  if (blob && blob.type === "image/webp") return blob;
  return (await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.86)))!;
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [save, setSave] = useState<Save>({ state: "idle" });
  const [toast, setToast] = useState<Toast>(null);
  const [query, setQuery] = useState("");
  const [trash, setTrash] = useState<Trashed[]>([]);
  const listRef = useRef(vehicles);
  useEffect(() => {
    listRef.current = vehicles;
  }, [vehicles]);
  const pending = useRef(new Map<string, { fields: Partial<Vehicle>; timer: number }>());
  const toastTimer = useRef(0);

  const load = useCallback(() => {
    setLoadError(null);
    api<{ vehicles: Vehicle[] }>("/api/vehicles?all=1")
      .then((d) => {
        setVehicles(d.vehicles);
        setSelected((s) => s ?? d.vehicles[0]?.id ?? null);
      })
      .catch((e: Error) => setLoadError(e.message));
    api<{ trash: Trashed[] }>("/api/vehicles?trash=1").then((d) => setTrash(d.trash), () => undefined); // the stock itself matters more
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const showToast = useCallback((t: Toast) => {
    window.clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = window.setTimeout(() => setToast(null), 10_000);
  }, []);

  const flush = useCallback(async (id: string) => {
    const entry = pending.current.get(id);
    if (!entry) return;
    pending.current.delete(id);
    setSave({ state: "saving" });
    try {
      const { vehicle } = await api<{ vehicle: Vehicle }>(`/api/vehicles?id=${id}`, { method: "PATCH", body: JSON.stringify(entry.fields) });
      if (!pending.current.has(id)) setVehicles((list) => list?.map((v) => (v.id === id ? vehicle : v)) ?? list);
      setSave({ state: "saved", at: new Date() });
    } catch (err) {
      const again = pending.current.get(id);
      pending.current.set(id, { fields: { ...entry.fields, ...again?.fields }, timer: 0 });
      setSave({ state: "error", message: (err as Error).message });
      if (err instanceof ApiError && err.status === 401) onLogout();
    }
  }, [onLogout]);

  const patch = useCallback(
    (id: string, fields: Partial<Vehicle>, delay = 700) => {
      const before = listRef.current?.find((v) => v.id === id);
      if (before && fields.status && fields.status !== "rascunho") {
        const missing = missingToPublish({ ...before, ...fields });
        if (missing.length) return showToast({ text: `Para aparecer no site, falta preencher: ${missing.join(", ")}.` });
      }
      setVehicles((list) => list?.map((v) => (v.id === id ? { ...v, ...fields } : v)) ?? list);
      const prev = pending.current.get(id);
      window.clearTimeout(prev?.timer);
      const timer = window.setTimeout(() => flush(id), delay);
      pending.current.set(id, { fields: { ...prev?.fields, ...fields }, timer });
      setSave({ state: "saving" });
    },
    [flush, showToast],
  );

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current.size) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const create = async () => {
    try {
      const { vehicle } = await api<{ vehicle: Vehicle }>("/api/vehicles", { method: "POST" });
      setVehicles((list) => [vehicle, ...(list ?? [])]);
      setSelected(vehicle.id);
    } catch (err) {
      showToast({ text: (err as Error).message });
    }
  };

  const remove = async (v: Vehicle) => {
    try {
      await api(`/api/vehicles?id=${v.id}`, { method: "DELETE" });
      setVehicles((list) => list?.filter((x) => x.id !== v.id) ?? list);
      setSelected((s) => (s === v.id ? null : s));
      showToast({
        text: v.marca || v.modelo ? `${v.marca} ${v.modelo} excluído.`.replace(/\s+/g, " ").trim() : "Veículo excluído.",
        undo: () => restore(v.id),
      });
      setTrash((t) => [{ vehicle: v, deletedAt: new Date().toISOString() }, ...t]);
    } catch (err) {
      showToast({ text: (err as Error).message });
    }
  };

  const restore = async (id: string) => {
    try {
      const { vehicle } = await api<{ vehicle: Vehicle }>(`/api/vehicles?restore=${id}`, { method: "POST" });
      setVehicles((list) => [vehicle, ...(list ?? [])]);
      setTrash((t) => t.filter((x) => x.vehicle.id !== id));
      setSelected(vehicle.id);
      showToast({ text: "De volta ao estoque." });
    } catch (err) {
      showToast({ text: (err as Error).message });
    }
  };

  const logout = async () => {
    await api("/api/auth", { method: "POST", body: JSON.stringify({ action: "logout" }) }).catch(() => undefined);
    onLogout();
  };

  const current = vehicles?.find((v) => v.id === selected) ?? null;
  const shown = vehicles?.filter((v) => `${v.marca} ${v.modelo} ${v.ano}`.toLowerCase().includes(query.toLowerCase())) ?? [];

  return (
    <div className="admin">
      <header className="admin__top">
        <p className="nav__brand"><Logo className="nav__mm" /><span className="nav__name">Painel</span></p>
        <SaveStatus save={save} onRetry={() => pending.current.forEach((_, id) => flush(id))} />
        <div className="admin__top-actions">
          <Link to="/" className="btn btn--line btn--small" target="_blank">Ver site</Link>
          <button className="btn btn--line btn--small" onClick={logout}>Sair</button>
        </div>
      </header>

      <div className="admin__body">
        <section className="admin__list" aria-label="Veículos">
          <div className="admin__list-head">
            <h1>Veículos {vehicles && <span className="tnum hint">({vehicles.length})</span>}</h1>
            <button className="btn btn--ink btn--small" onClick={create}><IconPlus size={16} /> Novo</button>
          </div>
          <input className="input" type="search" placeholder="Buscar marca, modelo ou ano" aria-label="Buscar veículo" value={query} onChange={(e) => setQuery(e.target.value)} />
          {loadError && (
            <div className="state" role="alert"><p>{loadError}</p><button className="btn btn--small" onClick={load}>Tentar de novo</button></div>
          )}
          {!vehicles && !loadError && [0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 76 }} />)}
          {vehicles?.length === 0 && <div className="state"><p>Nenhum veículo. Toque em “Novo” para cadastrar o primeiro.</p></div>}
          <ul className="admin__rows">
            {shown.map((v) => (
              <li key={v.id} className={`admin__row ${v.id === selected ? "admin__row--on" : ""}`}>
                <button className="admin__row-main" onClick={() => {
                  setSelected(v.id);
                  if (window.innerWidth < 860) requestAnimationFrame(() => document.getElementById("editor")?.scrollIntoView());
                }} aria-current={v.id === selected}>
                  {v.imagens[0] ? <img src={v.imagens[0]} alt="" /> : <span className="admin__nothumb" />}
                  <span>
                    <strong>{v.marca || "Sem marca"} {v.modelo}</strong>
                    <span className="hint tnum">{v.ano}{v.destaque ? ", destaque" : ""}</span>
                  </span>
                </button>
                <label className="admin__inline">
                  <span className="sr-only">Preço de {v.marca} {v.modelo}</span>
                  <MoneyInput value={v.preco} onChange={(preco) => patch(v.id, { preco: preco ?? 0 })} />
                </label>
                <label className="admin__inline">
                  <span className="sr-only">Situação de {v.marca} {v.modelo}</span>
                  <select className={`input admin__status admin__status--${v.status}`} value={v.status} onChange={(e) => patch(v.id, { status: e.target.value as Vehicle["status"] }, 0)}>
                    {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                  </select>
                </label>
              </li>
            ))}
          </ul>
          {vehicles && shown.length === 0 && vehicles.length > 0 && <p className="hint">Nenhum veículo com “{query}”.</p>}
          {trash.length > 0 && (
            <details className="admin__trash">
              <summary>Lixeira ({trash.length})</summary>
              <p className="hint">Um carro excluído fica aqui por 30 dias.</p>
              <ul>
                {trash.map(({ vehicle: v, deletedAt }) => (
                  <li key={v.id}>
                    <span>
                      <strong>{v.marca || v.modelo ? `${v.marca} ${v.modelo}` : "Sem nome"} {v.ano}</strong>
                      <span className="hint tnum">Excluído em {new Date(deletedAt).toLocaleDateString("pt-BR")}</span>
                    </span>
                    <button className="btn btn--line btn--small" onClick={() => restore(v.id)}>Restaurar</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        {current ? (
          <Editor key={current.id} v={current} patch={(f, d) => patch(current.id, f, d)} onDelete={() => remove(current)} showToast={showToast} />
        ) : (
          <div className="admin__empty state"><p>Escolha um veículo na lista ou crie um novo.</p></div>
        )}
      </div>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && <button className="btn btn--small" onClick={() => toast.undo?.()}>Desfazer</button>}
          <button className="btn btn--line btn--small" aria-label="Fechar aviso" onClick={() => setToast(null)}>Ok</button>
        </div>
      )}
    </div>
  );
}

function SaveStatus({ save, onRetry }: { save: Save; onRetry: () => void }) {
  return (
    <p className={`admin__save admin__save--${save.state}`} role="status" aria-live="polite">
      {save.state === "saving" && "Salvando..."}
      {save.state === "saved" && `Salvo às ${save.at?.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`}
      {save.state === "error" && (
        <>
          Não salvou: {save.message} <button className="link" onClick={onRetry}>Tentar de novo</button>
        </>
      )}
      {save.state === "idle" && "Tudo salvo"}
    </p>
  );
}

function Editor({
  v,
  patch,
  onDelete,
  showToast,
}: {
  v: Vehicle;
  patch: (f: Partial<Vehicle>, delay?: number) => void;
  onDelete: () => void;
  showToast: (t: Toast) => void;
}) {
  const [opcionais, setOpcionais] = useState(v.opcionais.join("\n"));
  const [uploading, setUploading] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const imgs = useRef(v.imagens);
  imgs.current = v.imagens;

  const text = (k: "marca" | "modelo" | "versao" | "cor" | "descricao") => ({
    value: v[k],
    onChange: (e: { target: { value: string } }) => patch({ [k]: e.target.value }),
  });
  const int = (k: "ano" | "portas") => ({
    value: v[k],
    onChange: (e: { target: { value: string } }) => patch({ [k]: Math.round(Number(e.target.value) || 0) }),
  });

  const upload = async (files: FileList | File[]) => {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const blob = await shrink(file);
        const { ref } = await api<{ ref: string }>("/api/upload", { method: "POST", body: blob, headers: { "Content-Type": blob.type } });
        patch({ imagens: [...imgs.current, ref] }, 0);
        imgs.current = [...imgs.current, ref];
      } catch (err) {
        showToast({ text: `${file.name}: ${(err as Error).message}` });
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= v.imagens.length || from === to) return;
    const next = [...v.imagens];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    patch({ imagens: next }, 0);
  };

  const removePhoto = (i: number) => {
    const before = v.imagens;
    patch({ imagens: before.filter((_, j) => j !== i) }, 0);
    showToast({ text: "Foto removida.", undo: () => { patch({ imagens: before }, 0); showToast(null); } });
  };

  return (
    <div className="admin__editor" id="editor">
      <section className="admin__form" aria-label="Editar veículo">
        <div className="admin__form-head">
          <h2>{v.marca || v.modelo ? `${v.marca} ${v.modelo}` : "Novo veículo"}</h2>
          <div className="admin__top-actions">
            <button className="btn btn--line btn--small admin__back" onClick={() => window.scrollTo({ top: 0 })}>Lista</button>
            {v.status !== "rascunho" && <Link className="btn btn--line btn--small" to={vehiclePath(v)} target="_blank">Ver no site</Link>}
            <button className="btn btn--line btn--small" onClick={onDelete}><IconTrash size={16} /> Excluir</button>
          </div>
        </div>

        <fieldset className="admin__fieldset">
          <legend className="label">Situação</legend>
          <div className="checks">
            {STATUSES.map((s) => (
              <label key={s} className="check">
                <input type="radio" name="status" checked={v.status === s} onChange={() => patch({ status: s }, 0)} />
                <span>{STATUS_LABEL[s]}</span>
              </label>
            ))}
          </div>
          {v.status === "rascunho" && <p className="hint">Rascunho não aparece no site. Mude para Disponível quando estiver pronto.</p>}
          <label className="admin__check">
            <input type="checkbox" checked={v.destaque} onChange={(e) => patch({ destaque: e.target.checked }, 0)} />
            <span>Destaque (aparece primeiro no estoque)</span>
          </label>
        </fieldset>

        <div className="form__row">
          <label className="field"><span>Marca</span><input className="input" maxLength={40} {...text("marca")} /></label>
          <label className="field"><span>Modelo</span><input className="input" maxLength={60} {...text("modelo")} /></label>
        </div>
        <label className="field"><span>Versão</span><input className="input" maxLength={80} {...text("versao")} /></label>
        <div className="form__row">
          <label className="field"><span>Preço</span><MoneyInput value={v.preco} onChange={(preco) => patch({ preco: preco ?? 0 })} /></label>
          <label className="field"><span>Ano</span><input className="input tnum" type="number" min={1950} max={new Date().getFullYear() + 1} {...int("ano")} /></label>
        </div>
        <div className="form__row">
          <label className="field">
            <span>Quilometragem</span>
            <input className="input tnum" inputMode="numeric" placeholder="Deixe vazio se não souber" value={v.km ?? ""} onChange={(e) => {
              const d = e.target.value.replace(/\D/g, "").slice(0, 7);
              patch({ km: d ? Number(d) : null });
            }} />
          </label>
          <label className="field"><span>Cor</span><input className="input" maxLength={30} list="cores" {...text("cor")} /><datalist id="cores">{PAINT_NAMES.map((c) => <option key={c} value={c} />)}</datalist><span className="hint">A cor pinta a ficha e a página do carro.</span></label>
        </div>
        <div className="form__row">
          <label className="field"><span>Combustível</span>
            <select className="input" value={v.combustivel} onChange={(e) => patch({ combustivel: e.target.value }, 0)}>
              {COMBUSTIVEIS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field"><span>Câmbio</span>
            <select className="input" value={v.cambio} onChange={(e) => patch({ cambio: e.target.value }, 0)}>
              {CAMBIOS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <label className="field"><span>Portas</span>
          <select className="input" value={v.portas} onChange={(e) => patch({ portas: Number(e.target.value) }, 0)}>
            {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="field"><span>Descrição</span><textarea className="input" rows={6} maxLength={4000} {...text("descricao")} /></label>
        <label className="field">
          <span>Itens e opcionais</span>
          <textarea className="input" rows={4} value={opcionais} placeholder="Um por linha" onChange={(e) => {
            setOpcionais(e.target.value);
            patch({ opcionais: e.target.value.split(/\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 40) });
          }} />
          <span className="hint">Um item por linha.</span>
        </label>

        <fieldset className="admin__fieldset">
          <legend className="label">Fotos ({v.imagens.length}) <span className="hint">A primeira é a capa. Arraste ou use as setas para ordenar.</span></legend>
          <ul className="photos">
            {v.imagens.map((src, i) => (
              <li
                key={src + i}
                className={`photos__item ${drag === i ? "photos__item--drag" : ""}`}
                draggable
                onDragStart={() => setDrag(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (drag != null) move(drag, i); setDrag(null); }}
                onDragEnd={() => setDrag(null)}
              >
                <img src={src} alt={`Foto ${i + 1}`} />
                {i === 0 && <span className="photos__cover">Capa</span>}
                <div className="photos__tools">
                  <button type="button" aria-label={`Mover foto ${i + 1} para a esquerda`} onClick={() => move(i, i - 1)} disabled={i === 0}><IconChevron dir="left" size={16} /></button>
                  <button type="button" aria-label={`Mover foto ${i + 1} para a direita`} onClick={() => move(i, i + 1)} disabled={i === v.imagens.length - 1}><IconChevron size={16} /></button>
                  <button type="button" aria-label={`Remover foto ${i + 1}`} onClick={() => removePhoto(i)}><IconTrash size={16} /></button>
                </div>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="photos__add"
                onClick={() => fileInput.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
              >
                <IconUpload />
                {uploading ? `Enviando ${uploading}...` : "Adicionar fotos"}
              </button>
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
            </li>
          </ul>
        </fieldset>
      </section>

      <aside className="admin__preview" aria-label="Prévia do card">
        <p className="label">Prévia do anúncio no estoque</p>
        <CarCard v={v} preview />
      </aside>
    </div>
  );
}
