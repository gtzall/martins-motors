import { bleeds, cutSet, isIllustrative, type Vehicle } from "../lib/vehicle";

/** The car itself: its cutout standing on the page's floor, or the shop's plain photo when there is no cutout yet. */
export function CarPic({ v, sizes, alt = "", eager = false, ahead = false, still = false, onReady }: { v: Vehicle; sizes: string; alt?: string; /** The picture the visitor came for. */ eager?: boolean; /** Needed soon, never before the main picture. */ ahead?: boolean; /** The picture is on the page, or will never be. */ onReady?: () => void; /** Stays home when the page changes. */ still?: boolean }) {
  const src = v.recorte || v.imagens[0];
  if (!src) return <span className="pic pic--none">Sem foto</span>;
  return (
    <img
      key={src}
      className={v.recorte ? `pic pic--cut ${bleeds(src) ? "pic--bleed" : ""}` : `pic pic--photo ${isIllustrative(src) ? "is-whole" : ""}`}
      data-car={still ? undefined : v.id}
      src={src}
      srcSet={cutSet(src)}
      sizes={sizes}
      alt={alt}
      width={1200}
      height={900}
      draggable={false}
      loading={eager || ahead ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : ahead ? "low" : undefined}
      ref={onReady && ((img) => void (img?.complete && onReady()))}
      onLoad={onReady}
      onError={onReady}
      decoding="async"
    />
  );
}
