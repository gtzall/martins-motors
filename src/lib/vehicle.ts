export const COMBUSTIVEIS = ["Flex", "Gasolina", "Etanol", "Diesel", "Elétrico", "Híbrido"] as const;
export const CAMBIOS = ["Manual", "Automático", "CVT", "Automatizado"] as const;
export const STATUSES = ["rascunho", "disponivel", "reservado", "vendido"] as const;

export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  rascunho: "Rascunho",
  disponivel: "Disponível",
  reservado: "Reservado",
  vendido: "Vendido",
};

export type Vehicle = {
  id: string;
  marca: string;
  modelo: string;
  versao: string;
  ano: number;
  km: number | null;
  preco: number;
  combustivel: string;
  cambio: string;
  cor: string;
  portas: number;
  destaque: boolean;
  status: Status;
  descricao: string;
  opcionais: string[];
  imagens: string[];
  createdAt: string;
  updatedAt: string;
};

/** Photo references: static real photos in /images, or admin uploads served by /api/image. */
export const IMAGE_REF = /^(\/images\/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp)|\/api\/image\?p=images\/[a-f0-9]{24}\.(?:jpg|png|webp))$/;

export function vehicleTitle(v: Pick<Vehicle, "marca" | "modelo">) {
  return `${v.marca} ${v.modelo}`.trim();
}

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function vehiclePath(v: Pick<Vehicle, "id" | "marca" | "modelo" | "ano">) {
  return `/veiculo/${v.id}-${slugify(`${v.marca} ${v.modelo} ${v.ano}`)}`;
}

export function idFromParam(param: string | undefined) {
  return (param ?? "").split("-")[0];
}
