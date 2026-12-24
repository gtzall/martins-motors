import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { applyFilters, parseFilters } from "../lib/filters";
import { formatPrice } from "../lib/format";
import { useMorph } from "../lib/morph";
import { nearestCars } from "../lib/search";
import { wantedUrl } from "../lib/site";
import { isForSale, isIllustrative, vehiclePath, type Vehicle } from "../lib/vehicle";
import { CarPic } from "./CarPic";
import { IconClose, IconSearch } from "./Icons";

const MAX = 5;

/** An editable combobox with the cars themselves as options. The field and its list are one piece: in the bar it is born open, on the home page it unrolls upwards when it is used. */
export function CarSearch({ vehicles, onClose, closing = false }: { vehicles: Vehicle[] | null; /** Only the one in the bar can be closed. */ onClose?: (refocus: boolean) => void; closing?: boolean }) {
  const id = useId();
  const inBar = Boolean(onClose);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(-1);
  const [open, setOpen] = useState(inBar);
  const box = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const morph = useMorph();
  const text = q.trim();
  const found = vehicles ? applyFilters(vehicles, { ...parseFilters(new URLSearchParams()), q: text }) : [];
  const sale = found.filter(isForSale).length;
  // Nobody leaves the search with nothing: the closest cars, the whole stock and the shop itself.
  const near = vehicles && text && !sale ? nearestCars(vehicles, text) : null;
  const cars = [...found.slice(0, near ? 2 : MAX), ...(near?.cars ?? [])];
  const all = text && !near ? `/estoque?q=${encodeURIComponent(text)}` : "/estoque";
  const targets = [...cars.map(vehiclePath), all, ...(near ? [wantedUrl(text)] : [])];

  useEffect(() => {
    if (onClose) input.current?.focus();
    const outside = (e: PointerEvent) => {
      if (box.current?.contains(e.target as Node)) return;
      setOpen(inBar);
      onClose?.(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [onClose, inBar]);

  // The photos of the list grow into the page they lead to: the car alone, or every car found.
  const go = (to: string) => {
    if (to.startsWith("http")) return void window.open(to, "_blank", "noopener,noreferrer");
    morph.go(to, to.startsWith("/veiculo") ? [cars[targets.indexOf(to)].id] : cars.map((v) => v.id));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(inBar);
      onClose?.(true);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && targets.length) {
      e.preventDefault();
      setOpen(true);
      const n = targets.length + 1; // one extra stop: back in the text
      setAt((i) => ((i + 1 + (e.key === "ArrowDown" ? 1 : -1) + n) % n) - 1);
    }
  };
  const option = (i: number) => ({
    id: `${id}-${i}`,
    role: "option" as const,
    "aria-selected": at === i,
    className: `suggest__item ${at === i ? "is-on" : ""}`,
    onPointerMove: () => setAt(i),
    onClick: () => go(targets[i]),
  });

  return (
    <form
      ref={box}
      className={`search ${open ? "is-open" : ""} ${closing ? "is-closing" : ""}`}
      role="search"
      onKeyDown={onKeyDown}
      onSubmit={(e) => {
        e.preventDefault();
        go(targets[at] ?? all);
      }}
      onBlur={(e) => {
        if (!e.relatedTarget || e.currentTarget.contains(e.relatedTarget)) return;
        setOpen(inBar);
        onClose?.(false);
      }}
    >
      <div className="search__panel">
        <div className="search__field">
          <IconSearch className="search__icon" />
          <input
            ref={input}
            className="search__input"
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            maxLength={60}
            placeholder="Automático até 60 mil"
            aria-label="Buscar no estoque por marca, modelo, preço, ano ou cor"
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-lista`}
            aria-autocomplete="list"
            aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
            value={q}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setAt(-1);
              setOpen(true);
            }}
          />
          {onClose && (
            <button type="button" className="nav__icon" aria-label="Fechar a busca" onClick={() => onClose(true)}>
              <IconClose />
            </button>
          )}
        </div>
        <div className="suggest" tabIndex={-1} inert={!open}>
          <p className="suggest__status" role="status">
            {!open ? "" : !vehicles ? "Carregando o estoque" : !text ? "No pátio agora" : sale === 1 ? "1 carro encontrado" : sale ? `${sale} carros encontrados` : `${found.length ? "Já foi vendido." : `Nenhum carro com “${text}” no pátio.`}${!cars.length ? "" : near?.close ? " Estes chegam mais perto:" : " Estes estão à venda:"}`}
          </p>
          <ul id={`${id}-lista`} role="listbox" aria-label="Carros">
            {open &&
              cars.map((v, i) => (
                <li key={v.id} {...option(i)}>
                  <span className="suggest__photo">
                    <CarPic v={v} sizes="92px" />
                  </span>
                  <span className="suggest__name">
                    <strong>{v.modelo}</strong>
                    <span>
                      {v.marca}, {v.ano}, {v.cor.toLowerCase() || "cor a consultar"}
                      {isIllustrative(v.imagens[0]) && ", foto editada"}
                    </span>
                  </span>
                  <span className="suggest__price">{v.status === "vendido" ? "Vendido" : v.preco > 0 ? formatPrice(v.preco) : "Consultar"}</span>
                </li>
              ))}
            {open && vehicles && (
              <li {...option(cars.length)}>
                <span className="suggest__all">{text && !near ? "Ver no estoque com filtros" : "Ver o estoque inteiro"}</span>
              </li>
            )}
            {open && near && (
              <li {...option(cars.length + 1)}>
                <span className="suggest__all">Contar à loja no WhatsApp o que procuro</span>
              </li>
            )}
          </ul>
        </div>
      </div>
    </form>
  );
}
