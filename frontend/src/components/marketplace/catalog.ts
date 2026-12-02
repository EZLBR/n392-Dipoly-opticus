import { label, normalizeConfig, type EyewearConfig } from "../../eyewear/config";
import { calculateBasePrice } from "../../utils/pricing";
import { translate } from "../../contexts/LanguageContext";
import { resolveUrl } from "../../api/client";
import { isPublicId } from "../../utils/publicId";

export interface StudioModel {
  id: string;
  name: string;
  shape: "round" | "square";
  material: "metal" | "acetate" | "titanium";
  image: string;
  config: EyewearConfig;
  price: number;
}
function model(
  id: string,
  name: string,
  shape: StudioModel["shape"],
  material: StudioModel["material"],
  image: string,
  options: Partial<EyewearConfig> = {},
): StudioModel {
  const config = normalizeConfig({
    shape,
    material,
    color: material === "acetate" ? "#382016" : "#777a78",
    lensTreatments: [],
    ...options,
  });
  return {
    id,
    name,
    shape,
    material,
    image: `/eyewear/${image}.png`,
    config,
    price: calculateBasePrice(config),
  };
}
// Existing entry points and pricing, now carrying explicit appearance into the Studio.
export const studioModels: StudioModel[] = [
  model("base-round-metal", "Aero Round", "round", "metal", "aero-round"),
  model(
    "base-square-acetate",
    "Nova Square",
    "square",
    "acetate",
    "nova-square",
    { frameProfile: "bold", finish: "tortoise" },
  ),
  model("base-round-acetate", "Luna Frame", "round", "acetate", "luna-frame", {
    color: "#314838",
  }),
  model("base-square-metal", "Titan Edge", "square", "titanium", "titan-edge"),
];
export const baseColor = (model: StudioModel) =>
  model.config.finish === "tortoise" ? "tortoise" : model.material === "acetate" ? "green" : "silver";

export function selectStudioModel(model: StudioModel) {
  localStorage.setItem("opticus_active_product_config", JSON.stringify({ id: model.id, config: model.config }));
  localStorage.setItem("opticus_active_product", model.id);
  localStorage.removeItem("opticus_active_design");
  localStorage.removeItem("opticus_active_design_id");
}

export function priceValue(value: string | null) {
  if (value === null || !/^\d+(?:[.,]\d{1,2})?$/.test(value)) return undefined;
  const amount = Number(value.replace(",", "."));
  return amount <= 99_999_999.99 ? amount : undefined;
}
export const shapeLabel = (shape: string, pt: boolean) =>
  shape === "round" ? label("round", pt ? "pt" : "en") : translate("market-shape-square", pt ? "pt" : "en");
export const materialLabel = (material: string, pt: boolean) =>
  material === "acetate"
    ? label("acetate", pt ? "pt" : "en")
    : translate(material === "titanium" ? "market-material-titanium" : "market-material-metal", pt ? "pt" : "en");
export const foldText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .trim();
export function filterModels(
  query: string,
  shapes: string[],
  materials: string[],
  sort: string,
  favorites: string[],
) {
  const search = foldText(query);
  const result = studioModels.filter(
    (p) =>
      (!shapes.length || shapes.includes(p.shape)) &&
      (!materials.length || materials.includes(p.material)) &&
      foldText(
        [
          p.name,
          p.shape,
          p.material,
          shapeLabel(p.shape, true),
          materialLabel(p.material, true),
        ].join(" "),
      ).includes(search),
  );
  return result.sort((a, b) =>
    sort === "price-asc"
      ? a.price - b.price
      : sort === "price-desc"
        ? b.price - a.price
        : sort === "name-asc"
          ? a.name.localeCompare(b.name)
          : Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)),
  );
}
export interface StoreProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string | null;
  category: string;
  stock: number | null;
}
export interface StorePage {
  products: StoreProduct[];
  total: number;
  totalPages: number;
}
export const storeSorts = ["newest", "price-asc", "price-desc", "name-asc"] as const;
export type StoreSort = typeof storeSorts[number];
export interface StoreFilters {
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: StoreSort;
}

function toStoreProduct(value: unknown): StoreProduct {
  if (!value || typeof value !== "object") throw new Error("Invalid product");
  const p = value as Record<string, unknown>;
  const price = Number(p.preco);
  if (!isPublicId(p.publicId) || typeof p.nome !== "string" || p.preco == null ||
      !Number.isFinite(price) || price < 0) throw new Error("Invalid product");
  const stock = Number(p.estoque_quantidade);
  return {
    id: p.publicId,
    name: p.nome,
    price,
    description: typeof p.descricao === "string" ? p.descricao : "",
    image: typeof p.imagem_url === "string" && /^(https?:\/\/|\/(?!\/))/.test(p.imagem_url)
      ? p.imagem_url : null,
    category: typeof p.categoria_nome === "string" ? p.categoria_nome : "",
    stock: p.estoque_quantidade != null && Number.isFinite(stock) ? stock : null,
  };
}

export async function fetchStoreProduct(id: string, signal: AbortSignal): Promise<StoreProduct | null> {
  if (!isPublicId(id)) return null;
  const response = await fetch(resolveUrl(`/products/${encodeURIComponent(id)}`), { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Product unavailable");
  const data = await response.json();
  return data?.ativo === false ? null : toStoreProduct(data);
}

export async function fetchStoreCategories(signal: AbortSignal): Promise<Array<{ id: string; name: string }>> {
  const response = await fetch(resolveUrl("/categories"), { signal });
  if (!response.ok) throw new Error("Categories unavailable");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Invalid categories");
  return data.flatMap(item => isPublicId(item?.publicId) && typeof item.nome === "string"
    ? [{ id: item.publicId, name: item.nome }] : []);
}

export async function fetchStorePage(
  page: number,
  query: string,
  signal: AbortSignal,
  filters: StoreFilters = {},
): Promise<StorePage> {
  const params = new URLSearchParams({
    page: String(page),
    limit: "12",
    search: query,
  });
  if (filters.category) params.set("categoriaPublicId", filters.category);
  if (filters.minPrice !== undefined) params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set("maxPrice", String(filters.maxPrice));
  if (filters.sort) params.set("sort", filters.sort);
  const response = await fetch(resolveUrl(`/products?${params}`), { signal });
  if (!response.ok) throw new Error("Catalog unavailable");
  const data = await response.json();
  // API-04: as respostas de sucesso não trazem mais o envelope `success`.
  if (!Array.isArray(data.produtos))
    throw new Error("Invalid catalog response");
  const total = Number(data.total),
    totalPages = Number(data.totalPages);
  if (
    !Number.isInteger(total) ||
    total < 0 ||
    !Number.isInteger(totalPages) ||
    totalPages < 0
  )
    throw new Error("Invalid pagination");
  const products = data.produtos.map(toStoreProduct);
  return { products, total, totalPages };
}
