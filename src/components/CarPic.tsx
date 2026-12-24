import { isMorphing } from "../lib/morph";
import { cutSet, type Vehicle } from "../lib/vehicle";

type Props = {
  v: Vehicle;
  sizes: string;
  alt?: string;
  /** The picture the visitor came for. */
  eager?: boolean;
  /** Needed soon, never before the main picture. */
  ahead?: boolean;
  /** The picture is on the page, or will never be. */
  onReady?: () => void;
  /** Stays home when the page changes. */
  still?: boolean;
};

/** The car itself: its cutout standing on the page's floor. Without one, the shop's photo stands there as a print, whole, whatever its shape. */
export function CarPic({ v, sizes, alt = "", eager = false, ahead = false, still = false, onReady }: Props) {
  const src = v.recorte || v.imagens[0];
  if (!src) return <span className="pic pic--none">Sem foto</span>;
  const now = isMorphing(); // the page being photographed for the move must already hold its pictures
  const img = (
    <img
      key={src}
      className={v.recorte ? "pic pic--cut" : undefined}
      data-car={still ? undefined : v.id}
      src={src}
      srcSet={cutSet(src)}
      sizes={cutSet(src) && sizes}
      alt={alt}
      width={v.recorte ? 1200 : 900}
      height={v.recorte ? 900 : 1200}
      draggable={false}
      loading={eager || ahead || now ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : ahead ? "low" : undefined}
      ref={onReady && ((img) => void (img?.complete && onReady()))}
      onLoad={onReady}
      onError={onReady}
      decoding={now || eager ? "sync" : "async"}
    />
  );
  return v.recorte ? img : <span className="print">{img}</span>;
}
