import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { isIllustrative } from "../lib/vehicle";
import { IconChevron, IconClose, IconExpand } from "./Icons";

/** Horizontal swipe on touch/pen/mouse drag. Returns pointer handlers. */
function useSwipe(onPrev: () => void, onNext: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: RPointerEvent) => (start.current = { x: e.clientX, y: e.clientY }),
    onPointerUp: (e: RPointerEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const dx = e.clientX - s.x;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) (dx > 0 ? onPrev : onNext)();
    },
    onPointerCancel: () => (start.current = null),
  };
}

export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const n = images.length;
  const prev = () => setIndex((i) => (i - 1 + n) % n);
  const next = () => setIndex((i) => (i + 1) % n);
  const swipe = useSwipe(prev, next);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + n) % n);
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, n]);

  if (!n) return <div className="gallery__main gallery__main--empty">Sem fotos ainda</div>;
  const alt = (i: number) => `${title}, foto ${i + 1} de ${n}`;

  return (
    <div className="gallery">
      <div className={`gallery__main ${isIllustrative(images[index]) ? "is-illustrative" : ""}`} {...swipe}>
        <img src={images[index]} alt={alt(index)} draggable={false} />
        {n > 1 && (
          <>
            <button type="button" className="gallery__nav gallery__nav--prev" onClick={prev} aria-label="Foto anterior">
              <IconChevron dir="left" />
            </button>
            <button type="button" className="gallery__nav gallery__nav--next" onClick={next} aria-label="Próxima foto">
              <IconChevron />
            </button>
          </>
        )}
        <span className="gallery__count tnum" aria-hidden="true">
          {index + 1}/{n}
        </span>
        {isIllustrative(images[index]) && <p className="illustrative">Imagem ilustrativa. Peça fotos do carro pelo WhatsApp.</p>}
        <button type="button" className="btn btn--small gallery__open" onClick={() => setOpen(true)}>
          <IconExpand size={16} /> Ampliar
        </button>
      </div>
      {n > 1 && (
        <div className="gallery__thumbs" role="group" aria-label="Escolher foto">
          {images.map((src, i) => (
            <button key={src + i} type="button" aria-current={i === index} aria-label={`Ver foto ${i + 1}`} onClick={() => setIndex(i)}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      <dialog ref={dialog} className="lightbox" aria-label={`Fotos: ${title}`} onClose={() => setOpen(false)}>
        {open && (
          <>
            <div className="lightbox__bar">
              <span className="tnum">
                {index + 1} de {n}
              </span>
              <button type="button" className="lightbox__close" onClick={() => setOpen(false)} autoFocus>
                <IconClose size={18} /> Fechar
              </button>
            </div>
            <div className="lightbox__stage" {...swipe}>
              <img src={images[index]} alt={alt(index)} draggable={false} />
              {n > 1 && (
                <>
                  <button type="button" className="gallery__nav gallery__nav--prev" onClick={prev} aria-label="Foto anterior">
                    <IconChevron dir="left" />
                  </button>
                  <button type="button" className="gallery__nav gallery__nav--next" onClick={next} aria-label="Próxima foto">
                    <IconChevron />
                  </button>
                </>
              )}
            </div>
            <div className="gallery__thumbs wrap">
              {images.map((src, i) => (
                <button key={src + i} type="button" aria-current={i === index} aria-label={`Ver foto ${i + 1}`} onClick={() => setIndex(i)}>
                  <img src={src} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
