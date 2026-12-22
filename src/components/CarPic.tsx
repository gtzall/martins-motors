import { cutSet, isIllustrative, type Vehicle } from "../lib/vehicle";

/** The car itself: its cutout standing on the page's floor, or the shop's plain photo when there is no cutout yet. */
export function CarPic({ v, sizes, alt = "", eager = false, still = false }: { v: Vehicle; sizes: string; alt?: string; eager?: boolean; /** Stays home when the page changes. */ still?: boolean }) {
  const src = v.recorte || v.imagens[0];
  if (!src) return <span className="pic pic--none">Sem foto</span>;
  return (
    <img
      key={src}
      className={v.recorte ? "pic pic--cut" : `pic pic--photo ${isIllustrative(src) ? "is-whole" : ""}`}
      data-car={still ? undefined : v.id}
      src={src}
      srcSet={cutSet(src)}
      sizes={sizes}
      alt={alt}
      width={1200}
      height={900}
      draggable={false}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
    />
  );
}
