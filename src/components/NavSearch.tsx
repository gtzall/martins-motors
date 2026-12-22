import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { applyFilters, parseFilters } from "../lib/filters";
import { useMorph } from "../lib/morph";
import { formatPrice } from "../lib/format";
import { isIllustrative, vehiclePath, vehicleTitle, type Vehicle } from "../lib/vehicle";
import { IconClose, IconSearch } from "./Icons";

const MAX = 5;

/** Search that opens inside the bar: an editable combobox with the cars themselves as options. */
export function NavSearch({ vehicles, onClose }: { vehicles: Vehicle[] | null; onClose: (refocus: boolean) => void }) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(-1);
  const box = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const morph = useMorph();
  const text = q.trim();
  const found = vehicles ? applyFilters(vehicles, { ...parseFilters(new URLSearchParams()), q: text }) : [];
  const cars = found.slice(0, MAX);
  const all = text ? `/estoque?q=${encodeURIComponent(text)}` : "/estoque";
  const targets = [...cars.map(vehiclePath), ...(text && !found.length ? [] : [all])];

  useEffect(() => {
    input.current?.focus();
    const outside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && onClose(false);
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [onClose]);

  // The photos of the list grow into the page they lead to: the car alone, or every car found.
  const go = (to: string) => {
    morph.go(to, to.startsWith("/veiculo") ? [cars[targets.indexOf(to)].id] : cars.map((v) => v.id));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose(true);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && targets.length) {
      e.preventDefault();
      const n = targets.length + 1; // one extra stop: back in the text
      setAt((i) => ((i + 1 + (e.key === "ArrowDown" ? 1 : -1) + n) % n) - 1);
    }
  };
  const option = (i: number) => ({
    id: `busca-${i}`,
    role: "option" as const,
    "aria-selected": at === i,
    className: `suggest__item ${at === i ? "is-on" : ""}`,
    onPointerMove: () => setAt(i),
    onClick: () => go(targets[i]),
  });

  return (
    <form
      ref={box}
      className="search"
      role="search"
      onKeyDown={onKeyDown}
      onSubmit={(e) => {
        e.preventDefault();
        go(targets[at] ?? all);
      }}
      onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && onClose(false)}
    >
      <IconSearch className="search__icon" />
      <input
        ref={input}
        className="search__input"
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={60}
        placeholder="Marca, modelo, ano ou cor"
        aria-label="Buscar no estoque"
        role="combobox"
        aria-expanded="true"
        aria-controls="busca-lista"
        aria-autocomplete="list"
        aria-activedescendant={at >= 0 ? `busca-${at}` : undefined}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setAt(-1);
        }}
      />
      <button type="button" className="nav__icon" aria-label="Fechar a busca" onClick={() => onClose(true)}>
        <IconClose />
      </button>
      <div className="suggest">
        <p className="suggest__status" role="status">
          {!vehicles ? "Carregando o estoque" : !text ? "No pátio agora" : found.length === 1 ? "1 carro encontrado" : found.length ? `${found.length} carros encontrados` : `Nenhum carro com "${text}" no pátio.`}
        </p>
        <ul id="busca-lista" role="listbox" aria-label="Carros">
          {cars.map((v, i) => (
            <li key={v.id} {...option(i)}>
              <span className="suggest__photo" data-car={v.id}>{v.imagens[0] && <img src={v.imagens[0]} alt="" width={96} height={72} />}</span>
              <span className="suggest__name">
                <strong>{vehicleTitle(v)}</strong>
                <span>
                  {v.ano}, {v.cor.toLowerCase() || "cor a consultar"}
                  {isIllustrative(v.imagens[0]) && ", foto ilustrativa"}
                </span>
              </span>
              <span className="suggest__price tnum">{v.status === "vendido" ? "Vendido" : v.preco > 0 ? formatPrice(v.preco) : "Consultar"}</span>
            </li>
          ))}
          {vehicles && targets.length > cars.length && (
            <li {...option(cars.length)}>
              <span className="suggest__all">{text ? "Ver no estoque com filtros" : "Ver o estoque inteiro"}</span>
            </li>
          )}
        </ul>
      </div>
    </form>
  );
}
