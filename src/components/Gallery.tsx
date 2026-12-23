import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { CAR_SIZES, cutSet, type Vehicle } from "../lib/vehicle";
import { CarPic } from "./CarPic";
import { EditedNote } from "./VehicleCard";
import { IconChevron, IconClose, IconExpand } from "./Icons";

/** A strip of photos that scrolls natively, so a swipe follows the finger. The arrows and thumbnails drive the same scroll. */
function useStrip(n: number, first = 0) {
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(first);
  const go = (i: number, jump = false) => {
    const el = strip.current;
    const slide = el?.children[(i + n) % n] as HTMLElement | undefined;
    if (!el || !slide) return;
    const calm = jump || matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: slide.offsetLeft - (el.children[0] as HTMLElement).offsetLeft, behavior: calm ? "instant" : "smooth" });
    setIndex((i + n) % n);
  };
  const settle = () => {
    const el = strip.current;
    if (!el) return;
    const slides = [...el.children] as HTMLElement[];
    const x = el.scrollLeft + slides[0].offsetLeft;
    // The last photos can share the screen, so the end of the strip means the last one.
    const atEnd = el.scrollLeft > 0 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setIndex(atEnd ? n - 1 : slides.reduce((best, s, i) => (Math.abs(s.offsetLeft - x) < Math.abs(slides[best].offsetLeft - x) ? i : best), 0));
  };
  const timer = useRef(0);
  const onScroll = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(settle, 110);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || n < 2) return;
    e.preventDefault();
    go(index + step);
  };
  return { strip, index, go, onScroll, onKeyDown };
}

function Controls({ n, go, index }: { n: number; index: number; go: (i: number) => void }) {
  if (n < 2) return null;
  return (
    <>
      <button type="button" className="square gallery__nav gallery__nav--prev" onClick={() => go(index - 1)} aria-label="Foto anterior">
        <IconChevron dir="left" />
      </button>
      <button type="button" className="square gallery__nav gallery__nav--next" onClick={() => go(index + 1)} aria-label="Próxima foto">
        <IconChevron />
      </button>
    </>
  );
}

function Thumbs({ images, index, go }: { images: string[]; index: number; go: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const on = el?.children[index] as HTMLElement | undefined;
    if (el && on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2 });
  }, [index]);
  if (images.length < 2) return null;
  return (
    <div ref={box} className="gallery__thumbs" role="group" aria-label="Escolher foto">
      {images.map((src, i) => (
        <button key={src + i} type="button" aria-current={i === index} aria-label={`Ver foto ${i + 1} de ${images.length}`} onClick={() => go(i)}>
          <img src={cutSet(src)?.split(" ")[0] ?? src} alt="" loading="lazy" />
        </button>
      ))}
    </div>
  );
}

/** First the car on the studio floor, then the shop's own photos, whole and untouched. */
export function Gallery({ v, title }: { v: Vehicle; title: string }) {
  const slides = v.recorte ? [v.recorte, ...v.imagens] : v.imagens;
  const n = slides.length;
  const shift = n - v.imagens.length;
  const [open, setOpen] = useState(false);
  const { strip, index, go, onScroll, onKeyDown } = useStrip(n);
  const last = useRef(0);
  if (!n) return <div className="gallery strip pic--none">Sem fotos ainda</div>;
  const enlarge = (i: number) => {
    last.current = i;
    setOpen(true);
  };

  return (
    <div className="gallery">
      <div className="gallery__main" onKeyDown={onKeyDown}>
        <div ref={strip} className="strip" tabIndex={n > 1 ? 0 : undefined} role="group" aria-label={`Fotos: ${title}`} onScroll={onScroll}>
          {v.recorte && (
            <figure className="strip__slide strip__slide--cut">
              <CarPic v={v} eager alt={title} sizes={CAR_SIZES} />
            </figure>
          )}
          {v.imagens.map((src, i) => (
            <figure key={src + i} className="strip__slide print" onClick={() => enlarge(i)}>
              <img src={src} alt={`${title}, foto ${i + 1} de ${v.imagens.length}`} data-car={!shift && i === 0 ? v.id : undefined} width={900} height={1200} fetchPriority={!shift && i === 0 ? "high" : undefined} draggable={false} loading={i + shift > 0 ? "lazy" : "eager"} />
            </figure>
          ))}
        </div>
      </div>
      {/* Everything to press or to read stays off the car. */}
      <div className="gallery__row">
        <Controls n={n} index={index} go={go} />
        <Thumbs images={slides} index={index} go={go} />
        {v.imagens.length > 0 && (
          <button type="button" className="btn btn--small btn--soft gallery__open" onClick={() => enlarge(Math.max(0, index - shift))}>
            <IconExpand size={18} /> Ampliar
          </button>
        )}
      </div>
      <EditedNote v={v} className="gallery__note" />
      {open && (
        <Lightbox
          v={v}
          title={title}
          first={last.current}
          onClose={(i) => {
            setOpen(false);
            go(i + shift, true);
          }}
        />
      )}
    </div>
  );
}

function Lightbox({ v, title, first, onClose }: { v: Vehicle; title: string; first: number; onClose: (index: number) => void }) {
  const images = v.imagens;
  const n = images.length;
  const dialog = useRef<HTMLDialogElement>(null);
  const { strip, index, go, onScroll, onKeyDown } = useStrip(n, first);
  useLayoutEffect(() => {
    dialog.current?.showModal();
    const el = strip.current!;
    el.scrollTo({ left: first * el.clientWidth, behavior: "instant" });
  }, [first, strip]);
  return (
    <dialog ref={dialog} className="lightbox" aria-label={`Fotos: ${title}`} onClose={() => onClose(index)} onKeyDown={onKeyDown}>
      <div className="lightbox__bar">
        <span className="tnum" role="status">
          {index + 1} de {n}
        </span>
        <div className="lightbox__keys">
          <Controls n={n} index={index} go={go} />
          <button type="button" className="chip" onClick={() => dialog.current?.close()} autoFocus>
            <IconClose size={18} /> Fechar
          </button>
        </div>
      </div>
      <div className="lightbox__stage">
        <div ref={strip} className="strip strip--full" onScroll={onScroll}>
          {images.map((src, i) => (
            <figure key={src + i} className="strip__slide print">
              <img src={src} alt={`${title}, foto ${i + 1} de ${n}`} draggable={false} loading={Math.abs(i - first) > 1 ? "lazy" : "eager"} />
            </figure>
          ))}
        </div>
      </div>
      <EditedNote v={v} className="gallery__note" />
      <Thumbs images={images} index={index} go={go} />
    </dialog>
  );
}
