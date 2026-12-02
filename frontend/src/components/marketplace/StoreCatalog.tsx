import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, Glasses, Search } from "lucide-react";
import { useTranslation } from "../../contexts/LanguageContext";
import { isPublicId } from "../../utils/publicId";
import { formatMoney } from "../../utils/money";
import { fetchStoreCategories, fetchStorePage, priceValue, storeSorts, type StorePage, type StoreSort } from "./catalog";
import ProductImage from "./ProductImage";

export default function StoreCatalog() {
  const { t, language } = useTranslation();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const categoryParam = params.get("category");
  const category = isPublicId(categoryParam) ? categoryParam : "";
  const pageParam = Number(params.get("page"));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const minPrice = priceValue(params.get("from"));
  const maxPrice = priceValue(params.get("to"));
  const orderParam = params.get("sort") as StoreSort;
  const sort = storeSorts.includes(orderParam) ? orderParam : "newest";
  const [search, setSearch] = useState(query);
  const [min, setMin] = useState(params.get("from") ?? "");
  const [max, setMax] = useState(params.get("to") ?? "");
  const [attempt, retry] = useState(0);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [categoryError, setCategoryError] = useState(false);
  const [data, setData] = useState<StorePage>();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const activeFilters = Boolean(query || category || minPrice !== undefined || maxPrice !== undefined || sort !== "newest");
  const invalidRange = (Boolean(min) && priceValue(min) === undefined) || (Boolean(max) && priceValue(max) === undefined) ||
    (priceValue(min) ?? 0) > (priceValue(max) ?? Infinity);
  const fromParam = params.get("from") ?? "";
  const toParam = params.get("to") ?? "";

  useEffect(() => { setSearch(query); setMin(fromParam); setMax(toParam); }, [query, fromParam, toParam]);
  useEffect(() => {
    const controller = new AbortController();
    fetchStoreCategories(controller.signal).then(result => {
      if (!controller.signal.aborted) setCategories(result);
    }, () => { if (!controller.signal.aborted) setCategoryError(true); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    const timeout = setTimeout(() => controller.abort(), 12000);
    setStatus("loading");
    const validRange = (minPrice ?? 0) <= (maxPrice ?? Infinity);
    fetchStorePage(page, query, controller.signal, {
      category, minPrice: validRange ? minPrice : undefined, maxPrice: validRange ? maxPrice : undefined,
      sort: sort === "newest" ? undefined : sort,
    }).then(result => {
      if (current) { setData(result); setStatus("ready"); }
    }, () => { if (current) setStatus("error"); }).finally(() => clearTimeout(timeout));
    return () => { current = false; controller.abort(); clearTimeout(timeout); };
  }, [query, category, minPrice, maxPrice, sort, page, attempt]);

  function submitFilters(event: React.FormEvent) {
    event.preventDefault();
    if (invalidRange) return;
    const next = new URLSearchParams(params);
    for (const [key, value] of [["q", search.trim()], ["from", min], ["to", max]]) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    setParams(next, { preventScrollReset: true });
    if (next.toString() === params.toString()) retry(value => value + 1);
  }

  function edit(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (key !== "page") next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { preventScrollReset: true });
  }

  function clearFilters() {
    const next = new URLSearchParams(params);
    for (const key of ["q", "from", "to", "category", "sort", "page"]) next.delete(key);
    setParams(next, { preventScrollReset: true });
  }

  return <div className="marketplace-store">
    <form className="marketplace-store-form" onSubmit={submitFilters}>
      <div className="marketplace-toolbar">
        <label className="marketplace-search">
          <Search size={18} aria-hidden="true" />
          <span className="opticus-sr-only">{t("store-search-the-store-catalog")}</span>
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t("store-search-by-name-or-description")} />
        </label>
        <label className="marketplace-sort">
          <span>{t("market-sort-by")}</span>
          <select value={sort} onChange={event => edit("sort", event.target.value)}>
            <option value="newest">{t("catalog-newest")}</option>
            <option value="price-asc">{t("market-price-low-to-high")}</option>
            <option value="price-desc">{t("market-price-high-to-low")}</option>
            <option value="name-asc">{t("market-name-a-z")}</option>
          </select>
        </label>
      </div>
      <div className="marketplace-store-controls">
        {categories.length > 0 && <label>{t("catalog-category")}
          <select value={category} onChange={event => edit("category", event.target.value)}>
            <option value="">{t("catalog-all-categories")}</option>
            {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>}
        <label>{t("catalog-price-min")}<input type="text" inputMode="decimal" value={min} onChange={event => setMin(event.target.value)} /></label>
        <label>{t("catalog-price-max")}<input type="text" inputMode="decimal" value={max} onChange={event => setMax(event.target.value)} /></label>
        <button type="submit" className="opticus-button opticus-primary" disabled={invalidRange}>{t("store-search")}</button>
        {activeFilters && <button type="button" className="marketplace-clear" onClick={clearFilters}>{t("catalog-clear")}</button>}
      </div>
      {invalidRange && <p className="marketplace-error" role="alert">{t("catalog-price-invalid")}</p>}
      {categoryError && <p className="marketplace-note">{t("catalog-category-unavailable")}</p>}
    </form>
    {status === "loading" && <div role="status">
      <p className="marketplace-count">{t("store-loading-store-catalog")}</p>
      <div className="marketplace-grid" aria-hidden="true">{[0, 1, 2].map(item => <div className="marketplace-skeleton" key={item} />)}</div>
    </div>}
    {status === "error" && <div className="marketplace-state" role="alert">
      <Glasses size={31} aria-hidden="true" />
      <h2>{t("store-the-catalog-could-not-be-loaded")}</h2>
      <p>{t("store-please-try-again-studio-models-are")}</p>
      <button className="opticus-button opticus-secondary" type="button" onClick={() => retry(value => value + 1)}>{t("try-on-try-again")}</button>
    </div>}
    {status === "ready" && data && <>
      <p className="marketplace-count" role="status">{data.total} {t(data.total === 1 ? "catalog-product-singular" : "store-products-found")}</p>
      {data.products.length ? <div className="marketplace-grid">
        {data.products.map(product => <article className="marketplace-card" key={product.id}>
          <Link className="marketplace-store-card-link" to={`/marketplace/produtos/${product.id}?${params}`}
            aria-label={`${t("store-view-details")} ${product.name}`}>
            <div className="marketplace-card-media">
              <ProductImage key={product.image} product={product} />
            </div>
            <div className="marketplace-card-body">
              <p>{product.category || t("store-store-collection")}</p>
              <div className="marketplace-card-title"><h2>{product.name}</h2><strong>{formatMoney(product.price, language)}</strong></div>
              <span className="opticus-text-link marketplace-action">{t("store-view-details")}<ArrowUpRight size={15} /></span>
            </div>
          </Link>
        </article>)}
      </div> : <div className="marketplace-state">
        <Glasses size={31} aria-hidden="true" />
        <h2>{t(activeFilters ? "store-no-products-found" : "store-the-collection-is-on-its-way")}</h2>
        <p>{t(activeFilters ? "store-try-another-name-or-description" : "store-the-store-has-not-published-products")}</p>
        {activeFilters && <button type="button" className="opticus-button opticus-secondary" onClick={clearFilters}>{t("catalog-clear")}</button>}
      </div>}
      {(data.totalPages > 1 || page > 1) && <div className="marketplace-pagination">
        <button type="button" className="opticus-button opticus-secondary" disabled={page <= 1} onClick={() => edit("page", String(page - 1))}>
          <ArrowLeft size={16} />{t("store-previous")}
        </button>
        <span>{t("store-page")} {page} / {Math.max(data.totalPages, 1)}</span>
        <button type="button" className="opticus-button opticus-secondary" disabled={page >= data.totalPages} onClick={() => edit("page", String(page + 1))}>
          {t("store-next")}<ArrowRight size={16} />
        </button>
      </div>}
    </>}
  </div>;
}
