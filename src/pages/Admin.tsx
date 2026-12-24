import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { IconPlus, IconTrash, IconUpload, IconChevron } from "../components/Icons";
import { Logo } from "../components/Logo";
import { MoneyInput } from "../components/MoneyInput";
import { CarPic } from "../components/CarPic";
import { CarCard } from "../components/VehicleCard";
import { api, ApiError } from "../lib/api";
import { opaqueBox } from "../lib/cutout";
import { PAINT_NAMES } from "../lib/paint";
import { drawPoster } from "../lib/poster";
import { PAGES } from "../lib/pages";
import { useMeta } from "../lib/useMeta";
import { CAMBIOS, carName, COMBUSTIVEIS, FINANCIAS, STATUSES, TROCAS, STATUS_LABEL, missingToPublish, posterKey, posterOf, vehiclePath, type Vehicle } from "../lib/vehicle";

const TERM_LABEL = { consultar: "Não informar", sim: "Sim", nao: "Não", so: "Só um tipo de carro" };
const GATE_CAR = PAGES["/admin"].picture;
type Auth = { adminExists: boolean; authenticated: boolean; setup?: "open" | "code" | "closed" };
type Save = { state: "idle" | "saving" | "saved" | "error"; at?: Date; message?: string };
type Trashed = { vehicle: Vehicle; deletedAt: string };
type Toast = { text: string; undo?: () => void; /** The listing this asks to complete. */ needs?: string } | null;

/** Changes the server has not confirmed. Kept outside the panel, so a session that ends in the middle of the work loses nothing. */
const stillMissing = (fields: string[]) => `Para aparecer no site, falta preencher: ${fields.join(", ")}.`;

/** A number still being typed is not a price: it is kept here and saved when the field is left or Enter is pressed. */
function Held({ value, save, children }: { value: number | null; save: (v: number | null) => void; children: (value: number | null, hold: (v: number | null) => void) => ReactNode }) {
  const [draft, setDraft] = useState<number | null | undefined>();
  const done = () => {
    if (draft !== undefined && draft !== value) save(draft);
    setDraft(undefined);
  };
  return (
    <span className="held" onBlur={done} onKeyDown={(e) => e.key === "Enter" && done()}>
      {children(draft === undefined ? value : draft, setDraft)}
    </span>
  );
}

const unsaved = new Map<string, { fields: Partial<Vehicle>; timer: number }>();

export default function Admin() {
  useMeta(PAGES["/admin"], "/admin");

  const [auth, setAuth] = useState<Auth | null>(null);
  const [expired, setExpired] = useState(false);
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
      <Gate>
        <div className="gate__form" role="alert">
          <h1>Sem resposta do servidor</h1>
          <p>{error}</p>
          <button className="btn" onClick={check}>Tentar de novo</button>
        </div>
      </Gate>
    );
  if (!auth) return <Gate />;
  if (!auth.authenticated) return auth.setup === "closed" ? <SetupClosed /> : <AuthForm setup={auth.setup} expired={expired} onDone={() => { setExpired(false); check(); }} />;
  return <Dashboard onLogout={check} onExpired={() => { setExpired(true); check(); }} />;
}

/** The shop before opening time: the shutter is down, a car waits behind it, and the right password rolls the shutter up. */
function Gate({ lift = 0, children }: { /** 0 closed, 1 a gap while the password is typed, 2 open. */ lift?: number; children?: ReactNode }) {
  return (
    <div className="gate" data-lift={lift}>
      <div className="gate__floor" aria-hidden="true">
        <img src={GATE_CAR.src} srcSet={GATE_CAR.set} sizes={GATE_CAR.sizes} alt="" width={1200} height={900} />
      </div>
      <div className="gate__door">
        {children && <Logo className="gate__mm" />}
        {children}
      </div>
    </div>
  );
}

function SetupClosed() {
  return (
    <Gate>
      <div className="gate__form">
        <h1>Falta o código de instalação.</h1>
        <p>O painel ainda não tem administrador. Para criar o primeiro, quem publica o site define a variável <code>ADMIN_SETUP_CODE</code> no servidor, com 12 caracteres ou mais, e publica de novo.</p>
        <Link to="/" className="link">Voltar ao site</Link>
      </div>
    </Gate>
  );
}

function AuthForm({ setup, expired, onDone }: { setup: Auth["setup"]; expired: boolean; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [plain, setPlain] = useState(false);
  const type = plain ? "text" : "password";
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [falls, setFalls] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (setup && password !== confirm) return setError("As senhas não são iguais.");
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth", { method: "POST", body: JSON.stringify({ action: setup ? "setup" : "login", password, code: setup === "code" ? code : undefined }) });
      setOpen(true);
      window.setTimeout(onDone, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900); // the shutter goes up first
    } catch (err) {
      setError((err as Error).message);
      setFalls((n) => n + 1);
      if (err instanceof ApiError && err.status === 409) onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Gate lift={open ? 2 : password ? 1 : 0}>
      <form className={`gate__form ${falls % 2 ? "is-wrong" : falls ? "is-wrong is-wrong--again" : ""}`} onSubmit={submit}>
        <h1>{setup ? "Criar administrador" : "Abrir a loja"}</h1>
        {expired && <p role="status">Sua entrada venceu. Digite a senha de novo{unsaved.size ? ": o que você mudou ficou guardado nesta aba e será salvo agora" : ""}.</p>}
        {setup && <p className="hint">Primeiro acesso. Escolha a senha do painel. Depois de criada, esta tela some e só essa senha entra.</p>}
        {setup === "code" && (
          <label className="field">
            <span>Código de instalação</span>
            <input className="input" type={type} spellCheck={false} autoCapitalize="none" required autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
            <span className="hint">Quem publicou o site tem esse código.</span>
          </label>
        )}
        <label className="field">
          <span>Senha</span>
          <input className="input" type={type} spellCheck={false} autoCapitalize="none" required minLength={setup ? 10 : 1} autoComplete={setup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} autoFocus={setup !== "code"} />
          {setup && <span className="hint">Mínimo de 10 caracteres.</span>}
        </label>
        {setup && (
          <label className="field">
            <span>Repita a senha</span>
            <input className="input" type={type} spellCheck={false} autoCapitalize="none" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
        )}
        <label className="admin__check">
          <input type="checkbox" checked={plain} onChange={(e) => setPlain(e.target.checked)} />
          <span>Mostrar a senha</span>
        </label>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="btn" disabled={busy || open}>{open ? "Abrindo" : busy ? "Conferindo" : setup ? "Criar e entrar" : "Entrar no painel"}</button>
        <Link to="/" className="link">Voltar ao site</Link>
      </form>
    </Gate>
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

/** Trims the empty margins of a cutout and stands it on the site's floor line, 1200 by 900 like the others, with the same soft shade. */
async function fitCutout(file: File): Promise<{ blob: Blob; clear: boolean }> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const [w, h] = [Math.round(bitmap.width * k), Math.round(bitmap.height * k)];
  const paper = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width, height }).getContext("2d", { willReadFrequently: true })!;
  const src = paper(w, h);
  src.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const box = opaqueBox(src.getImageData(0, 0, w, h).data, w, h);
  if (!box.w || (box.w === w && box.h === h && !box.holes)) return { blob: file, clear: false };
  const out = paper(1200, 900);
  const s = Math.min(800 / Math.sqrt(box.w * box.h), 1080 / box.w, 790 / box.h);
  const [cw, ch] = [box.w * s, box.h * s];
  const left = (1200 - cw) / 2;
  out.filter = "blur(16px)";
  out.fillStyle = "rgb(12 15 22 / 0.5)";
  out.beginPath();
  out.ellipse(600, 818, cw * 0.44, 20, 0, 0, 7);
  out.fill();
  out.filter = "none";
  out.drawImage(src.canvas, box.x, box.y, box.w, box.h, left, 826 - ch, cw, ch);
  const blob = await new Promise<Blob | null>((r) => out.canvas.toBlob(r, "image/webp", 0.86));
  // A browser that cannot write WebP answers with PNG, which keeps the transparency too.
  return { blob: blob!, clear: true };
}

function Dashboard({ onLogout, onExpired }: { onLogout: () => void; onExpired: () => void }) {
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
  const pending = useRef(unsaved);
  const toastTimer = useRef(0);
  const flushNow = useRef<(id: string) => Promise<void>>(async () => undefined);

  const load = useCallback(() => {
    setLoadError(null);
    api<{ vehicles: Vehicle[] }>("/api/vehicles?all=1")
      .then((d) => {
        // What a finished session left behind goes back on the screen and to the server.
        setVehicles(d.vehicles.map((v) => ({ ...v, ...unsaved.get(v.id)?.fields })));
        for (const id of [...unsaved.keys()]) if (d.vehicles.some((v) => v.id === id)) void flushNow.current(id); else unsaved.delete(id);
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
      if (err instanceof ApiError && err.status === 401) onExpired();
    }
  }, [onExpired]);
  useEffect(() => {
    flushNow.current = flush;
  }, [flush]);
  /** Any other action that the server refuses: back to the door when the session ended, or the reason on the screen. */
  const fail = (err: unknown, prefix = "") => (err instanceof ApiError && err.status === 401 ? onExpired() : showToast({ text: prefix + (err as Error).message }));

  const patch = useCallback(
    (id: string, fields: Partial<Vehicle>, delay = 700) => {
      const before = listRef.current?.find((v) => v.id === id);
      if (before && fields.status && fields.status !== "rascunho") {
        const missing = missingToPublish({ ...before, ...fields });
        if (missing.length) return showToast({ text: stillMissing(missing), needs: id });
      }
      // What the notice asks for shrinks as it is filled in, and the notice leaves with the last item.
      const left = before ? missingToPublish({ ...before, ...fields }) : [];
      setToast((t) => (t?.needs === id ? (left.length ? { ...t, text: stillMissing(left) } : null) : t));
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
      (document.activeElement as HTMLElement | null)?.blur(); // a number still being typed counts as a change
      if (pending.current.size) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  /** On a phone the editor is below the list, so opening a car goes there. */
  const show = (id: string) => {
    flushSync(() => setSelected(id));
    if (matchMedia("(max-width: 860px)").matches) document.getElementById("editor")?.scrollIntoView();
  };

  const create = async () => {
    try {
      const { vehicle } = await api<{ vehicle: Vehicle }>("/api/vehicles", { method: "POST" });
      setVehicles((list) => [vehicle, ...(list ?? [])]);
      setQuery("");
      show(vehicle.id);
      document.querySelector<HTMLInputElement>("#editor .form__row input")?.focus({ preventScroll: true });
    } catch (err) {
      fail(err);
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
      fail(err);
    }
  };

  const restore = async (id: string) => {
    try {
      const { vehicle } = await api<{ vehicle: Vehicle }>(`/api/vehicles?restore=${id}`, { method: "POST" });
      setVehicles((list) => [vehicle, ...(list ?? [])]);
      setTrash((t) => t.filter((x) => x.vehicle.id !== id));
      show(vehicle.id);
      showToast({ text: "De volta ao estoque." });
    } catch (err) {
      fail(err);
    }
  };

  const logout = async () => {
    await Promise.all([...unsaved.keys()].map(flush));
    if (unsaved.size && !window.confirm("Há mudanças que não foram salvas. Sair e perder essas mudanças?")) return;
    unsaved.clear();
    await api("/api/auth", { method: "POST", body: JSON.stringify({ action: "logout" }) }).catch(() => undefined);
    onLogout();
  };

  const current = vehicles?.find((v) => v.id === selected) ?? null;
  const shown = vehicles?.filter((v) => carName(v).toLowerCase().includes(query.toLowerCase())) ?? [];

  return (
    <div className="admin">
      <header className="admin__top">
        <p className="admin__brand"><Logo className="nav__mm" /> <span className="sr-only">Painel</span></p>
        <SaveStatus save={save} onRetry={() => pending.current.forEach((_, id) => flush(id))} />
        <div className="admin__top-actions">
          <Link to="/" className="btn btn--soft btn--small" target="_blank">Ver site</Link>
          <button className="btn btn--soft btn--small" onClick={logout}>Sair</button>
        </div>
      </header>

      <div className="admin__body">
        <section className="admin__list" aria-label="Veículos">
          <div className="admin__list-head">
            <h1>Veículos {vehicles && <span className="tnum hint">({vehicles.length})</span>}</h1>
            <button className="btn btn--small" onClick={create}><IconPlus size={16} /> Novo</button>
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
                <button className="admin__row-main" onClick={() => show(v.id)} aria-current={v.id === selected}>
                  <span className="admin__thumb"><CarPic v={v} sizes="84px" still /></span>
                  <span>
                    <strong>{v.marca || "Sem marca"} {v.modelo}</strong>
                    <span className="hint">{v.ano || "Ano a preencher"}{v.destaque ? ", destaque" : ""}</span>
                  </span>
                </button>
                <label className="admin__inline">
                  <span className="sr-only">Preço de {v.marca} {v.modelo}</span>
                  <Held value={v.preco} save={(preco) => patch(v.id, { preco: preco ?? 0 }, 0)}>{(n, hold) => <MoneyInput value={n} onChange={hold} />}</Held>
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
                      <strong>{v.marca || v.modelo ? `${v.marca} ${v.modelo}` : "Sem nome"} {v.ano || ""}</strong>
                      <span className="hint">Excluído em {new Date(deletedAt).toLocaleDateString("pt-BR")}</span>
                    </span>
                    <button className="btn btn--soft btn--small" onClick={() => restore(v.id)}>Restaurar</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        {current ? (
          <Editor key={current.id} v={current} patch={(f, d) => patch(current.id, f, d)} onDelete={() => remove(current)} showToast={showToast} fail={fail} />
        ) : (
          <div className="admin__empty state"><p>Escolha um veículo na lista ou crie um novo.</p></div>
        )}
      </div>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && <button className="btn btn--small" onClick={() => toast.undo?.()}>Desfazer</button>}
          <button className="btn btn--soft btn--small" aria-label="Fechar aviso" onClick={() => setToast(null)}>Ok</button>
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
  fail,
}: {
  v: Vehicle;
  patch: (f: Partial<Vehicle>, delay?: number) => void;
  onDelete: () => void;
  showToast: (t: Toast) => void;
  fail: (err: unknown, prefix?: string) => void;
}) {
  const [opcionais, setOpcionais] = useState(v.opcionais.join("\n"));
  const [uploading, setUploading] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [cutting, setCutting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cutInput = useRef<HTMLInputElement>(null);
  const imgs = useRef(v.imagens);
  imgs.current = v.imagens;

  // The share image follows the listing: a moment after its name, year, colour or picture changes, a new one is drawn and saved.
  const key = posterKey(v);
  const ready = v.status !== "rascunho" && !posterOf(v);
  const latest = useRef({ v, patch });
  latest.current = { v, patch };
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await drawPoster(latest.current.v);
        const { ref } = await api<{ ref: string }>("/api/upload", { method: "POST", body: blob, headers: { "Content-Type": blob.type } });
        if (posterKey(latest.current.v) === key) latest.current.patch({ cartaz: `${ref}#${key}` }, 0);
      } catch {
        // Without a poster the link shows the first photo, as before.
      }
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [ready, key]);

  const text = (k: "marca" | "modelo" | "versao" | "cor" | "descricao") => ({
    value: v[k],
    onChange: (e: { target: { value: string } }) => patch({ [k]: e.target.value }),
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
        fail(err, `${file.name}: `);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  /** The cutout only makes sense with its background gone, so a picture without any transparent pixel is refused here. */
  const uploadCut = async (file: File) => {
    setCutting(true);
    try {
      const { blob, clear } = await fitCutout(file);
      if (!clear) throw new Error("essa imagem ainda tem fundo. Envie um PNG ou WebP com o fundo transparente.");
      const { ref } = await api<{ ref: string }>("/api/upload", { method: "POST", body: blob, headers: { "Content-Type": blob.type } });
      patch({ recorte: ref }, 0);
      showToast(null); // a refusal of the picture before this one no longer applies
    } catch (err) {
      fail(err, `${file.name}: `);
    } finally {
      setCutting(false);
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
            <button className="btn btn--soft btn--small admin__back" onClick={() => window.scrollTo({ top: 0 })}>Lista</button>
            {v.status !== "rascunho" && <Link className="btn btn--soft btn--small" to={vehiclePath(v)} target="_blank">Ver no site</Link>}
            <button className="btn btn--soft btn--small" onClick={onDelete}><IconTrash size={16} /> Excluir</button>
          </div>
        </div>

        <fieldset className="admin__fieldset">
          <legend className="label">Situação</legend>
          <div className="chips">
            {STATUSES.map((s) => (
              <label key={s} className="chip">
                <input type="radio" name="status" checked={v.status === s} onChange={() => patch({ status: s }, 0)} />
                {STATUS_LABEL[s]}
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
          <label className="field"><span>Preço</span><Held value={v.preco} save={(preco) => patch({ preco: preco ?? 0 }, 0)}>{(n, hold) => <MoneyInput value={n} onChange={hold} />}</Held></label>
          <label className="field"><span>Ano</span><Held value={v.ano || null} save={(ano) => patch({ ano: ano ?? 0 }, 0)}>{(n, hold) => <input className="input" type="number" min={1950} max={new Date().getFullYear() + 1} value={n ?? ""} onChange={(e) => hold(e.target.value ? Math.round(Number(e.target.value)) : null)} />}</Held></label>
        </div>
        <div className="form__row">
          <label className="field">
            <span>Quilometragem</span>
            <Held value={v.km} save={(km) => patch({ km }, 0)}>{(n, hold) => <MoneyInput prefix="" suffix="km" maxDigits={7} placeholder="Vazio se não souber" value={n} onChange={hold} />}</Held>
          </label>
          <label className="field"><span>Cor</span><input className="input" maxLength={30} list="cores" {...text("cor")} /><datalist id="cores">{PAINT_NAMES.map((c) => <option key={c} value={c} />)}</datalist></label>
        </div>
        <div className="form__row">
          <label className="field"><span>Combustível</span>
            <select className="input" value={v.combustivel} onChange={(e) => patch({ combustivel: e.target.value }, 0)}>
              {!v.combustivel && <option value="">Escolha</option>}
              {COMBUSTIVEIS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="field"><span>Câmbio</span>
            <select className="input" value={v.cambio} onChange={(e) => patch({ cambio: e.target.value }, 0)}>
              {!v.cambio && <option value="">Escolha</option>}
              {CAMBIOS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <label className="field"><span>Portas</span>
          <select className="input" value={v.portas} onChange={(e) => patch({ portas: Number(e.target.value) }, 0)}>
            <option value={0}>Não informar</option>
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
          <legend className="label">Aceita troca?</legend>
          <div className="chips">
            {TROCAS.map((t) => (
              <label key={t} className="chip">
                <input type="radio" name="troca" checked={v.troca === t} onChange={() => patch({ troca: t }, 0)} />
                {TERM_LABEL[t]}
              </label>
            ))}
          </div>
          {v.troca === "so" && <label className="field"><span>Só aceita na troca</span><input className="input" maxLength={40} placeholder="caminhonete" value={v.trocaPor} onChange={(e) => patch({ trocaPor: e.target.value })} /></label>}
        </fieldset>
        <fieldset className="admin__fieldset">
          <legend className="label">Pode ser financiado?</legend>
          <div className="chips">
            {FINANCIAS.map((t) => (
              <label key={t} className="chip">
                <input type="radio" name="financia" checked={v.financia === t} onChange={() => patch({ financia: t }, 0)} />
                {TERM_LABEL[t]}
              </label>
            ))}
          </div>
          <p className="hint">Marque o mesmo que está na descrição. Em “Não informar”, o site manda o cliente perguntar à loja.</p>
        </fieldset>

        <div className="admin__fieldset cutout">
          <div className="cutout__pic">{v.recorte ? <img src={v.recorte} alt="Recorte atual" /> : <span className="hint">Sem recorte</span>}</div>
          <div>
            <p className="label">Carro recortado</p>
            <p className="hint">Opcional. Um PNG ou WebP do carro com o fundo transparente. Sem ele, o card usa a primeira foto.</p>
            <div className="chips">
              <button type="button" className="chip" disabled={cutting} onClick={() => cutInput.current?.click()}>
                <IconUpload size={18} /> {cutting ? "Enviando" : v.recorte ? "Trocar recorte" : "Enviar recorte"}
              </button>
              {v.recorte && (
                <button type="button" className="chip" onClick={() => {
                  const before = v.recorte;
                  patch({ recorte: "" }, 0);
                  showToast({ text: "Recorte removido. O card usa a primeira foto.", undo: () => { patch({ recorte: before }, 0); showToast(null); } });
                }}>
                  Usar a foto
                </button>
              )}
            </div>
            <input ref={cutInput} type="file" accept="image/png,image/webp" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) uploadCut(file); e.target.value = ""; }} />
          </div>
        </div>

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
