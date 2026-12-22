import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { isIllustrative } from "../lib/vehicle";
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
      <button type="button" className="gallery__nav gallery__nav--prev" onClick={() => go(index - 1)} aria-label="Foto anterior">
        <IconChevron dir="left" />
      </button>
      <button type="button" className="gallery__nav gallery__nav--next" onClick={() => go(index + 1)} aria-label="Próxima foto">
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
        <button key={src + i} type="button" aria-current={i === index} aria-label={`Ver foto ${i + 1}`} onClick={() => go(i)}>
          <img src={src} alt="" loading="lazy" />
        </button>
      ))}
    </div>
  );
}

export function Gallery({ images, title, carId }: { images: string[]; title: string; carId: string }) {
  const n = images.length;
  const [open, setOpen] = useState(false);
  const { strip, index, go, onScroll, onKeyDown } = useStrip(n);
  const last = useRef(0);
  if (!n) return <div className="gallery__main gallery__main--empty">Sem fotos ainda</div>;

  return (
    <div className="gallery">
      <div className="gallery__main" data-car={carId} onKeyDown={onKeyDown}>
        <div ref={strip} className={`strip ${n === 1 ? "strip--one" : ""}`} tabIndex={n > 1 ? 0 : undefined} role="group" aria-label={`Fotos: ${title}`} onScroll={onScroll}>
          {images.map((src, i) => (
            <figure key={src + i} className={`strip__slide ${isIllustrative(src) ? "is-illustrative" : ""}`} onClick={() => { last.current = i; setOpen(true); }}>
              <img src={src} alt={`${title}, foto ${i + 1} de ${n}`} width={960} height={1280} draggable={false} loading={i > 1 ? "lazy" : "eager"} fetchPriority={i === 0 ? "high" : "auto"} />
              {isIllustrative(src) && <figcaption className="illustrative">Imagem ilustrativa. Peça fotos do carro pelo WhatsApp.</figcaption>}
            </figure>
          ))}
        </div>
        <Controls n={n} index={index} go={go} />
        {n > 1 && (
          <span className="gallery__count tnum" aria-hidden="true">
            {index + 1}/{n}
          </span>
        )}
        <button type="button" className="btn btn--small gallery__open" onClick={() => { last.current = index; setOpen(true); }}>
          <IconExpand size={16} /> Ampliar
        </button>
      </div>
      <Thumbs images={images} index={index} go={go} />
      {open && (
        <Lightbox
          images={images}
          title={title}
          first={last.current}
          onClose={(i) => {
            setOpen(false);
            go(i, true);
          }}
        />
      )}
    </div>
  );
}

function Lightbox({ images, title, first, onClose }: { images: string[]; title: string; first: number; onClose: (index: number) => void }) {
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
        <button type="button" className="lightbox__close" onClick={() => dialog.current?.close()} autoFocus>
          <IconClose size={18} /> Fechar
        </button>
      </div>
      <div className="lightbox__stage">
        <div ref={strip} className="strip strip--full" onScroll={onScroll}>
          {images.map((src, i) => (
            <figure key={src + i} className="strip__slide">
              <img src={src} alt={`${title}, foto ${i + 1} de ${n}`} draggable={false} loading={Math.abs(i - first) > 1 ? "lazy" : "eager"} />
            </figure>
          ))}
        </div>
        <Controls n={n} index={index} go={go} />
      </div>
      <Thumbs images={images} index={index} go={go} />
    </dialog>
  );
}
